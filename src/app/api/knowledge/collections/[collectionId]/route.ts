import { NextRequest, NextResponse } from "next/server";
import { attachRequestId, observeRequest } from "@/core/observability/request";
import { rateLimit, requestFingerprint } from "@/core/security/rate-limit";
import { isTrustedMutationOrigin } from "@/core/security/request-origin";
import { resolveMembershipAccess } from "@/identity/services/access";
import {
  isAuthorizationError,
  requireRequestPermission
} from "@/identity/services/authorization";
import {
  isCanonicalUuid,
  normalizeCollectionInput
} from "@/knowledge/domain/collection";
import {
  removeUserCollection,
  updateUserCollection
} from "@/app/library/_collections-data";

type RouteContext = { params: Promise<{ collectionId: string }> };
type CollectionMutation = "update" | "delete";

const responseHeaders = {
  "cache-control": "private, no-store, max-age=0",
  vary: "cookie"
};

export async function PUT(request: NextRequest, context: RouteContext) {
  return handleCollectionMutation(request, context, "update");
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  return handleCollectionMutation(request, context, "delete");
}

async function handleCollectionMutation(
  request: NextRequest,
  context: RouteContext,
  action: CollectionMutation
) {
  const observation = observeRequest({
    event: "knowledge.collection_mutation",
    method: request.method,
    path: "/api/knowledge/collections/:collectionId",
    headers: request.headers,
    slowThresholdMs: 1_500
  });
  let userId: string | undefined;
  let collectionId: string | undefined;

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
      key: `${requestFingerprint(request.headers, "collection-mutation")}:${userId}`,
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

    collectionId = (await context.params).collectionId;
    if (!isCanonicalUuid(collectionId)) {
      return respond(
        NextResponse.json(
          { error: "collection_not_found" },
          { status: 404, headers: responseHeaders }
        ),
        404,
        { userId, action, outcome: "not_found" }
      );
    }

    if (action === "delete") {
      const removed = await removeUserCollection(userId, collectionId);
      if (!removed) {
        return respond(
          NextResponse.json(
            { error: "collection_not_found" },
            { status: 404, headers: responseHeaders }
          ),
          404,
          { userId, collectionId, action, outcome: "not_found" }
        );
      }

      return respond(
        NextResponse.json(
          { deleted: true, collectionId },
          { headers: responseHeaders }
        ),
        200,
        { userId, collectionId, action, outcome: "deleted" }
      );
    }

    const body = (await request.json()) as unknown;
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return respond(
        NextResponse.json(
          { error: "invalid_collection" },
          { status: 400, headers: responseHeaders }
        ),
        400,
        { userId, collectionId, action, outcome: "invalid_body" }
      );
    }

    const record = body as Record<string, unknown>;
    if (Object.keys(record).some((key) => !["title", "description", "visibility"].includes(key))) {
      return respond(
        NextResponse.json(
          { error: "invalid_collection" },
          { status: 400, headers: responseHeaders }
        ),
        400,
        { userId, collectionId, action, outcome: "unexpected_field" }
      );
    }

    let input;
    try {
      input = normalizeCollectionInput(record);
    } catch {
      return respond(
        NextResponse.json(
          { error: "invalid_collection" },
          { status: 400, headers: responseHeaders }
        ),
        400,
        { userId, collectionId, action, outcome: "invalid_collection" }
      );
    }

    const collection = await updateUserCollection(userId, collectionId, input);
    if (!collection) {
      return respond(
        NextResponse.json(
          { error: "collection_not_found" },
          { status: 404, headers: responseHeaders }
        ),
        404,
        { userId, collectionId, action, outcome: "not_found" }
      );
    }

    return respond(
      NextResponse.json(
        {
          collection: {
            id: collection.id,
            title: collection.title,
            description: collection.description,
            visibility: collection.visibility
          }
        },
        { headers: responseHeaders }
      ),
      200,
      {
        userId,
        collectionId,
        visibility: collection.visibility,
        action,
        outcome: "updated"
      }
    );
  } catch (error) {
    if (isAuthorizationError(error)) {
      return respond(
        NextResponse.json(
          { error: error.code },
          { status: error.status, headers: responseHeaders }
        ),
        error.status,
        { userId, collectionId, action, outcome: error.code }
      );
    }

    return fail(
      NextResponse.json(
        { error: "collection_mutation_failed" },
        { status: 500, headers: responseHeaders }
      ),
      error,
      500,
      { userId, collectionId, action }
    );
  }
}
