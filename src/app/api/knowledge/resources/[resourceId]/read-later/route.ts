import { NextRequest, NextResponse } from "next/server";
import {
  attachRequestId,
  observeRequest
} from "@/core/observability/request";
import { rateLimit, requestFingerprint } from "@/core/security/rate-limit";
import { isTrustedMutationOrigin } from "@/core/security/request-origin";
import { isReadLaterStatus } from "@/knowledge/domain/read-later";
import { resolveMembershipAccess } from "@/identity/services/access";
import {
  isAuthorizationError,
  requireRequestPermission
} from "@/identity/services/authorization";
import { getPublishedLibraryResource } from "@/app/library/_data";
import { getUserReadingProgress } from "@/app/library/_reading-progress-data";
import {
  removeUserReadLater,
  saveUserReadLater,
  setUserReadLaterStatus
} from "@/app/library/_read-later-data";

const responseHeaders = {
  "cache-control": "private, no-store, max-age=0",
  vary: "cookie"
};

type ReadLaterAction = "save" | "status" | "remove";
type RouteContext = { params: Promise<{ resourceId: string }> };

export async function POST(request: NextRequest, context: RouteContext) {
  return handleReadLaterMutation(request, context, "save");
}

export async function PUT(request: NextRequest, context: RouteContext) {
  return handleReadLaterMutation(request, context, "status");
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  return handleReadLaterMutation(request, context, "remove");
}

async function handleReadLaterMutation(
  request: NextRequest,
  context: RouteContext,
  action: ReadLaterAction
) {
  const observation = observeRequest({
    event: "knowledge.read_later",
    method: request.method,
    path: "/api/knowledge/resources/:resourceId/read-later",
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
        { action, outcome: "invalid_origin" }
      );
    }

    const { resourceId } = await context.params;
    const authorized = await requireRequestPermission(request, "knowledge.read");
    userId = authorized.session.userId;

    const limit = rateLimit({
      key: `${requestFingerprint(request.headers, "read-later")}:${userId}`,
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
        { userId, action, outcome: "rate_limited" }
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
        { userId, action, outcome: "membership_locked" }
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
        { userId, action, outcome: "membership_unknown" }
      );
    }

    const resource = await getPublishedLibraryResource(resourceId);
    if (!resource) {
      return respond(
        NextResponse.json(
          { error: "resource_not_found" },
          { status: 404, headers: responseHeaders }
        ),
        404,
        { userId, action, outcome: "not_found" }
      );
    }

    if (action === "save") {
      const progress = resource.privatePdfPageCount
        ? await getUserReadingProgress(
            userId,
            resource.id,
            resource.privatePdfPageCount
          )
        : null;
      const state = await saveUserReadLater({
        userId,
        resourceId: resource.id,
        progressPercent: progress?.progressPercent
      });
      return respond(
        NextResponse.json(state, { headers: responseHeaders }),
        200,
        { userId, resourceId: resource.id, action, status: state.status }
      );
    }

    if (action === "status") {
      const status = await parseStatus(request);
      if (!status) {
        return respond(
          NextResponse.json(
            { error: "invalid_status" },
            { status: 400, headers: responseHeaders }
          ),
          400,
          { userId, resourceId: resource.id, action, outcome: "invalid_status" }
        );
      }

      const state = await setUserReadLaterStatus({
        userId,
        resourceId: resource.id,
        status
      });
      return respond(
        NextResponse.json(state, { headers: responseHeaders }),
        200,
        { userId, resourceId: resource.id, action, status: state.status }
      );
    }

    await removeUserReadLater(userId, resource.id);
    return respond(
      NextResponse.json(
        { removed: true, resourceId: resource.id },
        { headers: responseHeaders }
      ),
      200,
      { userId, resourceId: resource.id, action, outcome: "removed" }
    );
  } catch (error) {
    if (isAuthorizationError(error)) {
      return respond(
        NextResponse.json(
          { error: error.code },
          { status: error.status, headers: responseHeaders }
        ),
        error.status,
        { userId, action, outcome: error.code }
      );
    }

    if (error instanceof Error && error.message === "READ_LATER_NOT_FOUND") {
      return respond(
        NextResponse.json(
          { error: "read_later_not_found" },
          { status: 404, headers: responseHeaders }
        ),
        404,
        { userId, action, outcome: "read_later_not_found" }
      );
    }

    return fail(
      NextResponse.json(
        { error: "read_later_failed" },
        { status: 500, headers: responseHeaders }
      ),
      error,
      500,
      { userId, action }
    );
  }
}

async function parseStatus(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return null;
  }

  if (!body || typeof body !== "object" || Array.isArray(body)) return null;
  const record = body as Record<string, unknown>;
  if (Object.keys(record).some((key) => key !== "status")) return null;
  return isReadLaterStatus(record.status) ? record.status : null;
}
