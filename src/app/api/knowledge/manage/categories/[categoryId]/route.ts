import { NextRequest, NextResponse } from "next/server";
import { attachRequestId, observeRequest } from "@/core/observability/request";
import { isAuthorizationError } from "@/identity/services/authorization";
import { isSubmissionUuid } from "@/knowledge/domain/resource-submission";
import {
  normalizeCategoryArchiveInput,
  normalizeResourceCategoryInput
} from "@/knowledge/domain/resource-management";
import {
  saveResourceCategory,
  setResourceCategoryArchived
} from "@/infrastructure/supabase/resource-management";
import {
  CatalogAdminRequestError,
  requireCatalogAdminMutation
} from "../../_authorization";

const responseHeaders = {
  "cache-control": "private, no-store, max-age=0",
  vary: "cookie"
};
const metadataFields = ["slug", "name", "description"] as const;
const archiveFields = ["archived"] as const;

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ categoryId: string }> }
) {
  const { categoryId } = await params;
  const observation = observeRequest({
    event: "knowledge.category_update",
    method: request.method,
    path: "/api/knowledge/manage/categories/[categoryId]",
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
    if (!isSubmissionUuid(categoryId)) {
      return respond(NextResponse.json({ error: "not_found" }, { status: 404, headers: responseHeaders }), 404, { outcome: "invalid_id" });
    }
    const authorized = await requireCatalogAdminMutation(request, "resource-category-update", 30);
    actorUserId = authorized.userId;
    const body = (await request.json()) as unknown;
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return respond(NextResponse.json({ error: "invalid_category" }, { status: 400, headers: responseHeaders }), 400, { actorUserId, categoryId, outcome: "invalid_body" });
    }
    const record = body as Record<string, unknown>;
    const keys = Object.keys(record);
    const isArchiveMutation = keys.length === 1 && archiveFields.includes(keys[0] as (typeof archiveFields)[number]);
    const isMetadataMutation = keys.length > 0 && keys.every((key) => metadataFields.includes(key as (typeof metadataFields)[number]));
    if (!isArchiveMutation && !isMetadataMutation) {
      return respond(NextResponse.json({ error: "invalid_category" }, { status: 400, headers: responseHeaders }), 400, { actorUserId, categoryId, outcome: "unexpected_field" });
    }

    if (isArchiveMutation) {
      let archived: boolean;
      try {
        archived = normalizeCategoryArchiveInput(record);
      } catch {
        return respond(NextResponse.json({ error: "invalid_category" }, { status: 400, headers: responseHeaders }), 400, { actorUserId, categoryId, outcome: "invalid_archive" });
      }
      await setResourceCategoryArchived(actorUserId, categoryId, archived);
      return respond(NextResponse.json({ category: { id: categoryId, archived } }, { headers: responseHeaders }), 200, { actorUserId, categoryId, archived, outcome: "archive_updated" });
    }

    let input;
    try {
      input = normalizeResourceCategoryInput(record);
    } catch {
      return respond(NextResponse.json({ error: "invalid_category" }, { status: 400, headers: responseHeaders }), 400, { actorUserId, categoryId, outcome: "invalid_category" });
    }
    await saveResourceCategory(actorUserId, categoryId, input);
    return respond(NextResponse.json({ category: { id: categoryId, updated: true } }, { headers: responseHeaders }), 200, { actorUserId, categoryId, outcome: "updated" });
  } catch (error) {
    if (isAuthorizationError(error)) {
      return respond(NextResponse.json({ error: error.code }, { status: error.status, headers: responseHeaders }), error.status, { actorUserId, categoryId, outcome: error.code });
    }
    if (error instanceof CatalogAdminRequestError) {
      const headers = error.retryAfterSeconds ? { ...responseHeaders, "retry-after": String(error.retryAfterSeconds) } : responseHeaders;
      return error.status >= 500
        ? fail(NextResponse.json({ error: error.code }, { status: error.status, headers }), error, error.status, { actorUserId, categoryId, outcome: error.code })
        : respond(NextResponse.json({ error: error.code }, { status: error.status, headers }), error.status, { actorUserId, categoryId, outcome: error.code });
    }
    if (error instanceof Error && error.message.includes("RESOURCE_CATEGORY") && error.message.includes("not_found")) {
      return respond(NextResponse.json({ error: "not_found" }, { status: 404, headers: responseHeaders }), 404, { actorUserId, categoryId, outcome: "not_found" });
    }
    if (error instanceof Error && error.message.includes("RESOURCE_CATEGORY_SAVE_FAILED") && error.message.includes("duplicate key")) {
      return respond(NextResponse.json({ error: "category_conflict" }, { status: 409, headers: responseHeaders }), 409, { actorUserId, categoryId, outcome: "conflict" });
    }
    return fail(NextResponse.json({ error: "category_update_failed" }, { status: 500, headers: responseHeaders }), error, 500, { actorUserId, categoryId });
  }
}
