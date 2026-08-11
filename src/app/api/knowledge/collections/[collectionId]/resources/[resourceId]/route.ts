import { NextRequest, NextResponse } from "next/server";
import { attachRequestId, observeRequest } from "@/core/observability/request";
import { rateLimit, requestFingerprint } from "@/core/security/rate-limit";
import { isTrustedMutationOrigin } from "@/core/security/request-origin";
import { resolveMembershipAccess } from "@/identity/services/access";
import {
  isAuthorizationError,
  requireRequestPermission
} from "@/identity/services/authorization";
import { isCanonicalUuid } from "@/knowledge/domain/collection";
import { getPublishedLibraryResource } from "@/app/library/_data";
import {
  addUserCollectionResource,
  removeUserCollectionResource
} from "@/app/library/_collections-data";

type RouteContext = {
  params: Promise<{ collectionId: string; resourceId: string }>;
};
type ResourceMutation = "add" | "remove";

const responseHeaders = {
  "cache-control": "private, no-store, max-age=0",
  vary: "cookie"
};

export async function POST(request: NextRequest, context: RouteContext) {
  return handleResourceMutation(request, context, "add");
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  return handleResourceMutation(request, context, "remove");
}

async function handleResourceMutation(
  request: NextRequest,
  context: RouteContext,
  action: ResourceMutation
) {
  const observation = observeRequest({
    event: "knowledge.collection_resource",
    method: request.method,
    path: "/api/knowledge/collections/:collectionId/resources/:resourceId",
    headers: request.headers,
    slowThresholdMs: 1_500
  });
  let userId: string | undefined;
  let collectionId: string | undefined;
  let resourceId: string | undefined;

  function respond(response: NextResponse, status: number, metadata: Record<string, unknown> = {}) {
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

    const authorized = await requireRequestPermission(request, "knowledge.read");
    userId = authorized.session.userId;

    const limit = rateLimit({
      key: `${requestFingerprint(request.headers, "collection-resource")}:${userId}`,
      limit: 40,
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

    ({ collectionId, resourceId } = await context.params);
    if (!isCanonicalUuid(collectionId) || !isCanonicalUuid(resourceId)) {
      return respond(
        NextResponse.json(
          { error: "collection_not_found" },
          { status: 404, headers: responseHeaders }
        ),
        404,
        { userId, action, outcome: "not_found" }
      );
    }

    if (action === "remove") {
      const removed = await removeUserCollectionResource(userId, collectionId, resourceId);
      if (!removed) {
        return respond(
          NextResponse.json(
            { error: "collection_not_found" },
            { status: 404, headers: responseHeaders }
          ),
          404,
          { userId, collectionId, resourceId, action, outcome: "not_found" }
        );
      }

      return respond(
        NextResponse.json(
          { included: false, collectionId, resourceId },
          { headers: responseHeaders }
        ),
        200,
        { userId, collectionId, resourceId, action, outcome: "removed" }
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
        { userId, collectionId, action, outcome: "resource_not_found" }
      );
    }

    const added = await addUserCollectionResource(userId, collectionId, resource.id);
    if (!added) {
      return respond(
        NextResponse.json(
          { error: "collection_not_found" },
          { status: 404, headers: responseHeaders }
        ),
        404,
        { userId, collectionId, resourceId, action, outcome: "not_found" }
      );
    }

    return respond(
      NextResponse.json(
        { included: true, collectionId, resourceId: resource.id },
        { headers: responseHeaders }
      ),
      200,
      { userId, collectionId, resourceId: resource.id, action, outcome: "added" }
    );
  } catch (error) {
    if (isAuthorizationError(error)) {
      return respond(
        NextResponse.json(
          { error: error.code },
          { status: error.status, headers: responseHeaders }
        ),
        error.status,
        { userId, collectionId, resourceId, action, outcome: error.code }
      );
    }

    return fail(
      NextResponse.json(
        { error: "collection_resource_failed" },
        { status: 500, headers: responseHeaders }
      ),
      error,
      500,
      { userId, collectionId, resourceId, action }
    );
  }
}
