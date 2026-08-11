import { NextRequest, NextResponse } from "next/server";
import { attachRequestId, observeRequest } from "@/core/observability/request";
import { rateLimit, requestFingerprint } from "@/core/security/rate-limit";
import { isTrustedMutationOrigin } from "@/core/security/request-origin";
import { resolveMembershipAccess } from "@/identity/services/access";
import { isAuthorizationError, requireRequestPermission } from "@/identity/services/authorization";
import { isUuid, normalizeCategoryInput } from "@/knowledge/domain/knowledge-management";
import { updateManagedCategory } from "@/infrastructure/supabase/knowledge-management";

const headers = { "cache-control": "private, no-store, max-age=0", vary: "cookie" };

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ categoryId: string }> }
) {
  const { categoryId } = await params;
  const observation = observeRequest({
    event: "knowledge.category_update",
    method: request.method,
    path: "/api/knowledge/categories/[categoryId]",
    headers: request.headers,
    slowThresholdMs: 1_500
  });
  let actorUserId: string | undefined;
  const respond = (response: NextResponse, status: number) => {
    observation.complete(status, { actorUserId, categoryId });
    attachRequestId(response.headers, observation.requestId);
    return response;
  };
  const fail = (response: NextResponse, error: unknown, status: number) => {
    observation.fail(error, status, { actorUserId, categoryId });
    attachRequestId(response.headers, observation.requestId);
    return response;
  };

  try {
    if (!isUuid(categoryId)) {
      return respond(NextResponse.json({ error: "not_found" }, { status: 404, headers }), 404);
    }
    if (!isTrustedMutationOrigin(request.headers, request.nextUrl.origin)) {
      return fail(
        NextResponse.json({ error: "invalid_origin" }, { status: 403, headers }),
        new Error("MUTATION_ORIGIN_REJECTED"),
        403
      );
    }
    const authorized = await requireRequestPermission(request, "knowledge.review");
    actorUserId = authorized.session.userId;
    const access = await resolveMembershipAccess(authorized.session);
    if (access.state === "locked") {
      return respond(NextResponse.json({ error: "membership_required" }, { status: 403, headers }), 403);
    }
    if (access.state === "unknown") {
      return fail(
        NextResponse.json({ error: "membership_unavailable" }, { status: 503, headers }),
        new Error("TELEGRAM_MEMBERSHIP_STATE_UNKNOWN"),
        503
      );
    }
    const limit = rateLimit({
      key: `${requestFingerprint(request.headers, "category-manage")}:${actorUserId}`,
      limit: 20,
      windowSeconds: 60
    });
    if (!limit.allowed) {
      return respond(
        NextResponse.json(
          { error: "rate_limited" },
          { status: 429, headers: { ...headers, "retry-after": String(limit.retryAfterSeconds) } }
        ),
        429
      );
    }

    let input;
    try {
      input = normalizeCategoryInput(await request.json());
    } catch {
      return respond(NextResponse.json({ error: "invalid_category" }, { status: 400, headers }), 400);
    }
    await updateManagedCategory(categoryId, actorUserId, input);
    return respond(NextResponse.json({ category: { id: categoryId } }, { headers }), 200);
  } catch (error) {
    if (isAuthorizationError(error)) {
      return respond(
        NextResponse.json({ error: error.code }, { status: error.status, headers }),
        error.status
      );
    }
    const notFound = error instanceof Error && error.message.includes("category_not_found");
    if (notFound) {
      return respond(NextResponse.json({ error: "not_found" }, { status: 404, headers }), 404);
    }
    const conflict = error instanceof Error && error.message.includes("duplicate key");
    if (conflict) {
      return respond(NextResponse.json({ error: "category_conflict" }, { status: 409, headers }), 409);
    }
    return fail(
      NextResponse.json({ error: "category_update_failed" }, { status: 500, headers }),
      error,
      500
    );
  }
}
