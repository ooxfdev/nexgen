import { NextRequest, NextResponse } from "next/server";
import { attachRequestId, observeRequest } from "@/core/observability/request";
import { rateLimit, requestFingerprint } from "@/core/security/rate-limit";
import { isTrustedMutationOrigin } from "@/core/security/request-origin";
import { resolveMembershipAccess } from "@/identity/services/access";
import { isAuthorizationError, requireRequestPermission } from "@/identity/services/authorization";
import { normalizeCategoryInput } from "@/knowledge/domain/knowledge-management";
import { createManagedCategory } from "@/infrastructure/supabase/knowledge-management";

const headers = { "cache-control": "private, no-store, max-age=0", vary: "cookie" };

export async function POST(request: NextRequest) {
  const observation = observeRequest({ event: "knowledge.category_create", method: request.method, path: "/api/knowledge/categories", headers: request.headers, slowThresholdMs: 1_500 });
  let actorUserId: string | undefined;
  const respond = (response: NextResponse, status: number) => { observation.complete(status, { actorUserId }); attachRequestId(response.headers, observation.requestId); return response; };
  const fail = (response: NextResponse, error: unknown, status: number) => { observation.fail(error, status, { actorUserId }); attachRequestId(response.headers, observation.requestId); return response; };
  try {
    if (!isTrustedMutationOrigin(request.headers, request.nextUrl.origin)) return fail(NextResponse.json({ error: "invalid_origin" }, { status: 403, headers }), new Error("MUTATION_ORIGIN_REJECTED"), 403);
    const authorized = await requireRequestPermission(request, "knowledge.review");
    actorUserId = authorized.session.userId;
    const access = await resolveMembershipAccess(authorized.session);
    if (access.state === "locked") return respond(NextResponse.json({ error: "membership_required" }, { status: 403, headers }), 403);
    if (access.state === "unknown") return fail(NextResponse.json({ error: "membership_unavailable" }, { status: 503, headers }), new Error("TELEGRAM_MEMBERSHIP_STATE_UNKNOWN"), 503);
    const limit = rateLimit({ key: `${requestFingerprint(request.headers, "category-manage")}:${actorUserId}`, limit: 20, windowSeconds: 60 });
    if (!limit.allowed) return respond(NextResponse.json({ error: "rate_limited" }, { status: 429, headers: { ...headers, "retry-after": String(limit.retryAfterSeconds) } }), 429);
    let input;
    try { input = normalizeCategoryInput(await request.json()); }
    catch { return respond(NextResponse.json({ error: "invalid_category" }, { status: 400, headers }), 400); }
    const id = await createManagedCategory(actorUserId, input);
    return respond(NextResponse.json({ category: { id } }, { status: 201, headers }), 201);
  } catch (error) {
    if (isAuthorizationError(error)) return respond(NextResponse.json({ error: error.code }, { status: error.status, headers }), error.status);
    const conflict = error instanceof Error && error.message.includes("duplicate key");
    if (conflict) return respond(NextResponse.json({ error: "category_conflict" }, { status: 409, headers }), 409);
    return fail(NextResponse.json({ error: "category_create_failed" }, { status: 500, headers }), error, 500);
  }
}
