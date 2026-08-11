import { NextRequest, NextResponse } from "next/server";
import {
  attachRequestId,
  observeRequest
} from "@/core/observability/request";
import { rateLimit, requestFingerprint } from "@/core/security/rate-limit";
import { createSignedStorageUrl } from "@/infrastructure/supabase/storage";
import {
  PRIVATE_PDF_ACCESS_TTL_SECONDS,
  PRIVATE_PDF_BUCKET
} from "@/knowledge/domain/private-pdf";
import { resolveMembershipAccess } from "@/identity/services/access";
import {
  isAuthorizationError,
  requireRequestPermission
} from "@/identity/services/authorization";
import { getReadablePrivatePdf } from "@/app/library/_private-pdf-data";

const responseHeaders = {
  "cache-control": "private, no-store, max-age=0",
  vary: "cookie"
};

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ resourceId: string }> }
) {
  const observation = observeRequest({
    event: "knowledge.pdf_access",
    method: request.method,
    path: "/api/knowledge/resources/:resourceId/pdf-access",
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
    const { resourceId } = await context.params;
    const authorized = await requireRequestPermission(request, "knowledge.read");
    userId = authorized.session.userId;

    const limit = rateLimit({
      key: `${requestFingerprint(request.headers, "private-pdf-access")}:${userId}`,
      limit: 24,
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

    // Private-file signing is stricter than ordinary page access: force a
    // fresh Telegram entitlement check so cached membership cannot extend
    // access to a newly issued bearer URL after a member leaves the group.
    const access = await resolveMembershipAccess(authorized.session, {
      force: true
    });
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

    const signedUrl = await createSignedStorageUrl({
      bucket: PRIVATE_PDF_BUCKET,
      path: pdf.objectPath,
      expiresInSeconds: PRIVATE_PDF_ACCESS_TTL_SECONDS
    });

    return respond(
      NextResponse.json(
        {
          signedUrl,
          expiresInSeconds: PRIVATE_PDF_ACCESS_TTL_SECONDS,
          pageCount: pdf.pageCount
        },
        { headers: responseHeaders }
      ),
      200,
      { userId, resourceId: pdf.resourceId, outcome: "signed" }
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

    const storageFailure =
      error instanceof Error && error.message.startsWith("STORAGE_SIGNED_URL_FAILED:");
    return fail(
      NextResponse.json(
        { error: storageFailure ? "pdf_access_unavailable" : "pdf_access_failed" },
        { status: storageFailure ? 502 : 500, headers: responseHeaders }
      ),
      error,
      storageFailure ? 502 : 500,
      { userId }
    );
  }
}
