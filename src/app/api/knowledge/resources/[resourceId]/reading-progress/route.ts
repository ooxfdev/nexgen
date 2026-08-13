import { NextRequest, NextResponse } from "next/server";
import {
  attachRequestId,
  observeRequest
} from "@/core/observability/request";
import { rateLimit, requestFingerprint } from "@/core/security/rate-limit";
import { isTrustedMutationOrigin } from "@/core/security/request-origin";
import { isValidReadingPage } from "@/knowledge/domain/reading-progress";
import { resolveMembershipAccess } from "@/identity/services/access";
import {
  isAuthorizationError,
  requireRequestPermission
} from "@/identity/services/authorization";
import { getReadablePrivatePdf } from "@/app/library/_private-pdf-data";
import { saveUserReadingProgress } from "@/app/library/_reading-progress-data";
import { synchronizeReadLaterFromProgress } from "@/app/library/_read-later-data";

const responseHeaders = {
  "cache-control": "private, no-store, max-age=0",
  vary: "cookie"
};

export async function PUT(
  request: NextRequest,
  context: { params: Promise<{ resourceId: string }> }
) {
  const observation = observeRequest({
    event: "knowledge.reading_progress",
    method: request.method,
    path: "/api/knowledge/resources/:resourceId/reading-progress",
    headers: request.headers,
    slowThresholdMs: 1_500
  });
  let userId: string | undefined;

  function respond(
    response: NextResponse,
    status: number,
    metadata: Record<string, unknown> = {}
  ) {
    observation.complete(status, metadata);
    attachRequestId(response.headers, observation.requestId);
    return response;
  }

  function fail(
    response: NextResponse,
    error: unknown,
    status: number,
    metadata: Record<string, unknown> = {}
  ) {
    observation.fail(error, status, metadata);
    attachRequestId(response.headers, observation.requestId);
    return response;
  }

  try {
    if (!isTrustedMutationOrigin(request.headers, request.nextUrl.origin)) {
      return fail(
        NextResponse.json(
          { error: "invalid_origin" },
          { status: 403, headers: responseHeaders }
        ),
        new Error("MUTATION_ORIGIN_REJECTED"),
        403,
        { outcome: "invalid_origin" }
      );
    }

    const { resourceId } = await context.params;
    const authorized = await requireRequestPermission(request, "knowledge.read");
    userId = authorized.session.userId;

    const limit = rateLimit({
      key: `${requestFingerprint(request.headers, "reading-progress")}:${userId}`,
      limit: 30,
      windowSeconds: 60
    });
    if (!limit.allowed) {
      return respond(
        NextResponse.json(
          { error: "rate_limited" },
          {
            status: 429,
            headers: {
              ...responseHeaders,
              "retry-after": String(limit.retryAfterSeconds)
            }
          }
        ),
        429,
        { userId, outcome: "rate_limited" }
      );
    }

    const access = await resolveMembershipAccess(authorized.session);
    if (access.state === "locked") {
      return respond(
        NextResponse.json(
          { error: "membership_required" },
          { status: 403, headers: responseHeaders }
        ),
        403,
        { userId, outcome: "membership_locked" }
      );
    }
    if (access.state === "unknown") {
      return fail(
        NextResponse.json(
          { error: "membership_unavailable" },
          { status: 503, headers: responseHeaders }
        ),
        new Error("TELEGRAM_MEMBERSHIP_STATE_UNKNOWN"),
        503,
        { userId, outcome: "membership_unknown" }
      );
    }

    const pdf = await getReadablePrivatePdf(resourceId);
    if (!pdf) {
      return respond(
        NextResponse.json(
          { error: "pdf_not_found" },
          { status: 404, headers: responseHeaders }
        ),
        404,
        { userId, outcome: "not_found" }
      );
    }

    const currentPage = await parseCurrentPage(request);
    if (
      currentPage === null ||
      !isValidReadingPage(currentPage, pdf.pageCount)
    ) {
      return respond(
        NextResponse.json(
          { error: "invalid_progress" },
          { status: 400, headers: responseHeaders }
        ),
        400,
        { userId, outcome: "invalid_progress" }
      );
    }

    const progress = await saveUserReadingProgress({
      userId,
      resourceId: pdf.resourceId,
      currentPage,
      totalPages: pdf.pageCount
    });

    await synchronizeReadLaterFromProgress({
      userId,
      resourceId: pdf.resourceId,
      progressPercent: progress.progressPercent
    });

    return respond(
      NextResponse.json(progress, { headers: responseHeaders }),
      200,
      { userId, resourceId: pdf.resourceId, outcome: "saved" }
    );
  } catch (error) {
    if (isAuthorizationError(error)) {
      return respond(
        NextResponse.json(
          { error: error.code },
          { status: error.status, headers: responseHeaders }
        ),
        error.status,
        { userId, outcome: error.code }
      );
    }

    return fail(
      NextResponse.json(
        { error: "reading_progress_failed" },
        { status: 500, headers: responseHeaders }
      ),
      error,
      500,
      { userId }
    );
  }
}

async function parseCurrentPage(request: NextRequest): Promise<number | null> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return null;
  }

  if (!body || typeof body !== "object" || Array.isArray(body)) return null;
  const record = body as Record<string, unknown>;
  if (Object.keys(record).some((key) => key !== "currentPage")) return null;
  return typeof record.currentPage === "number" ? record.currentPage : null;
}
