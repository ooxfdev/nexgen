import { NextRequest, NextResponse } from "next/server";
import {
  attachRequestId,
  observeRequest
} from "@/core/observability/request";
import { rateLimit, requestFingerprint } from "@/core/security/rate-limit";
import { isTrustedMutationOrigin } from "@/core/security/request-origin";
import { resolveMembershipAccess } from "@/identity/services/access";
import {
  isAuthorizationError,
  requireRequestPermission
} from "@/identity/services/authorization";
import { getPublishedLibraryResource } from "@/app/library/_data";
import {
  favoriteUserResource,
  unfavoriteUserResource
} from "@/app/library/_favorites-data";

const responseHeaders = {
  "cache-control": "private, no-store, max-age=0",
  vary: "cookie"
};

type FavoriteAction = "favorite" | "unfavorite";
type RouteContext = { params: Promise<{ resourceId: string }> };

export async function POST(request: NextRequest, context: RouteContext) {
  return handleFavoriteMutation(request, context, "favorite");
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  return handleFavoriteMutation(request, context, "unfavorite");
}

async function handleFavoriteMutation(
  request: NextRequest,
  context: RouteContext,
  action: FavoriteAction
) {
  const observation = observeRequest({
    event: "knowledge.favorite",
    method: request.method,
    path: "/api/knowledge/resources/:resourceId/favorite",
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
      key: `${requestFingerprint(request.headers, "favorite")}:${userId}`,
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

    if (action === "unfavorite") {
      await unfavoriteUserResource(userId, resourceId);
      return respond(
        NextResponse.json(
          { favorited: false, resourceId },
          { headers: responseHeaders }
        ),
        200,
        { userId, resourceId, action, outcome: "unfavorited" }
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

    const state = await favoriteUserResource({
      userId,
      resourceId: resource.id
    });
    return respond(
      NextResponse.json(
        {
          favorited: true,
          resourceId: state.resourceId,
          favoritedAt: state.favoritedAt
        },
        { headers: responseHeaders }
      ),
      200,
      { userId, resourceId: state.resourceId, action, outcome: "favorited" }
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

    return fail(
      NextResponse.json(
        { error: "favorite_failed" },
        { status: 500, headers: responseHeaders }
      ),
      error,
      500,
      { userId, action }
    );
  }
}
