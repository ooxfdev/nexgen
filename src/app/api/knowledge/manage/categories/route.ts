import { NextRequest, NextResponse } from "next/server";
import { attachRequestId, observeRequest } from "@/core/observability/request";
import { isAuthorizationError } from "@/identity/services/authorization";
import { normalizeResourceCategoryInput } from "@/knowledge/domain/resource-management";
import { saveResourceCategory } from "@/infrastructure/supabase/resource-management";
import {
  CatalogAdminRequestError,
  requireCatalogAdminMutation
} from "../_authorization";

const responseHeaders = {
  "cache-control": "private, no-store, max-age=0",
  vary: "cookie"
};
const allowedFields = ["slug", "name", "description"] as const;

export async function POST(request: NextRequest) {
  const observation = observeRequest({
    event: "knowledge.category_create",
    method: request.method,
    path: "/api/knowledge/manage/categories",
    headers: request.headers,
    slowThresholdMs: 1_500
  });
  let actorUserId: string | undefined;

  const respond = (response: NextResponse, status: number, metadata: Record<string, unknown> = {}) => {
    observation.complete(status, metadata);
    attachRequestId(response.headers, observation.requestId);
    return response;
  };
  const fail = (response: NextResponse, error: unknown, status: number, metadata: Record<string, unknown> = {}) => {
    observation.fail(error, status, metadata);
    attachRequestId(response.headers, observation.requestId);
    return response;
  };

  try {
    const authorized = await requireCatalogAdminMutation(request, "resource-category-create", 20);
    actorUserId = authorized.userId;
    const body = (await request.json()) as unknown;
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return respond(NextResponse.json({ error: "invalid_category" }, { status: 400, headers: responseHeaders }), 400, { actorUserId, outcome: "invalid_body" });
    }
    const record = body as Record<string, unknown>;
    if (Object.keys(record).some((key) => !allowedFields.includes(key as (typeof allowedFields)[number]))) {
      return respond(NextResponse.json({ error: "invalid_category" }, { status: 400, headers: responseHeaders }), 400, { actorUserId, outcome: "unexpected_field" });
    }
    let input;
    try {
      input = normalizeResourceCategoryInput(record);
    } catch {
      return respond(NextResponse.json({ error: "invalid_category" }, { status: 400, headers: responseHeaders }), 400, { actorUserId, outcome: "invalid_category" });
    }
    const id = await saveResourceCategory(actorUserId, null, input);
    return respond(NextResponse.json({ category: { id } }, { status: 201, headers: responseHeaders }), 201, { actorUserId, categoryId: id, outcome: "created" });
  } catch (error) {
    if (isAuthorizationError(error)) {
      return respond(NextResponse.json({ error: error.code }, { status: error.status, headers: responseHeaders }), error.status, { actorUserId, outcome: error.code });
    }
    if (error instanceof CatalogAdminRequestError) {
      const headers = error.retryAfterSeconds ? { ...responseHeaders, "retry-after": String(error.retryAfterSeconds) } : responseHeaders;
      return error.status >= 500
        ? fail(NextResponse.json({ error: error.code }, { status: error.status, headers }), error, error.status, { actorUserId, outcome: error.code })
        : respond(NextResponse.json({ error: error.code }, { status: error.status, headers }), error.status, { actorUserId, outcome: error.code });
    }
    if (error instanceof Error && error.message.includes("RESOURCE_CATEGORY_SAVE_FAILED") && error.message.includes("duplicate key")) {
      return respond(NextResponse.json({ error: "category_conflict" }, { status: 409, headers: responseHeaders }), 409, { actorUserId, outcome: "conflict" });
    }
    return fail(NextResponse.json({ error: "category_save_failed" }, { status: 500, headers: responseHeaders }), error, 500, { actorUserId });
  }
}
