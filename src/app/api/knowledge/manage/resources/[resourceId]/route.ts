import { NextRequest, NextResponse } from "next/server";
import { attachRequestId, observeRequest } from "@/core/observability/request";
import { isAuthorizationError } from "@/identity/services/authorization";
import { isSubmissionUuid } from "@/knowledge/domain/resource-submission";
import { normalizeResourceManagementInput } from "@/knowledge/domain/resource-management";
import { updatePublishedResourceMetadata } from "@/infrastructure/supabase/resource-management";
import {
  CatalogAdminRequestError,
  requireCatalogAdminMutation
} from "../../_authorization";

const responseHeaders = {
  "cache-control": "private, no-store, max-age=0",
  vary: "cookie"
};

const allowedFields = [
  "type",
  "title",
  "description",
  "sourceUrl",
  "originalCreator",
  "coverUrl",
  "categoryId",
  "language",
  "rightsStatus",
  "visibility",
  "tagIds",
  "rightsVerified"
] as const;

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ resourceId: string }> }
) {
  const { resourceId } = await params;
  const observation = observeRequest({
    event: "knowledge.resource_metadata_update",
    method: request.method,
    path: "/api/knowledge/manage/resources/[resourceId]",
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
    if (!isSubmissionUuid(resourceId)) {
      return respond(
        NextResponse.json({ error: "not_found" }, { status: 404, headers: responseHeaders }),
        404,
        { outcome: "invalid_id" }
      );
    }

    const authorized = await requireCatalogAdminMutation(request, "resource-metadata-update", 30);
    actorUserId = authorized.userId;

    const body = (await request.json()) as unknown;
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return respond(
        NextResponse.json({ error: "invalid_resource" }, { status: 400, headers: responseHeaders }),
        400,
        { actorUserId, resourceId, outcome: "invalid_body" }
      );
    }
    const record = body as Record<string, unknown>;
    if (Object.keys(record).some((key) => !allowedFields.includes(key as (typeof allowedFields)[number]))) {
      return respond(
        NextResponse.json({ error: "invalid_resource" }, { status: 400, headers: responseHeaders }),
        400,
        { actorUserId, resourceId, outcome: "unexpected_field" }
      );
    }

    let input;
    try {
      input = normalizeResourceManagementInput(record);
    } catch {
      return respond(
        NextResponse.json({ error: "invalid_resource" }, { status: 400, headers: responseHeaders }),
        400,
        { actorUserId, resourceId, outcome: "invalid_resource" }
      );
    }

    await updatePublishedResourceMetadata(resourceId, actorUserId, input);
    return respond(
      NextResponse.json({ resource: { id: resourceId, updated: true } }, { headers: responseHeaders }),
      200,
      { actorUserId, resourceId, outcome: "updated" }
    );
  } catch (error) {
    if (isAuthorizationError(error)) {
      return respond(
        NextResponse.json({ error: error.code }, { status: error.status, headers: responseHeaders }),
        error.status,
        { actorUserId, resourceId, outcome: error.code }
      );
    }
    if (error instanceof CatalogAdminRequestError) {
      const headers = error.retryAfterSeconds
        ? { ...responseHeaders, "retry-after": String(error.retryAfterSeconds) }
        : responseHeaders;
      return error.status >= 500
        ? fail(
            NextResponse.json({ error: error.code }, { status: error.status, headers }),
            error,
            error.status,
            { actorUserId, resourceId, outcome: error.code }
          )
        : respond(
            NextResponse.json({ error: error.code }, { status: error.status, headers }),
            error.status,
            { actorUserId, resourceId, outcome: error.code }
          );
    }
    if (error instanceof Error && error.message.includes("RESOURCE_MANAGEMENT_UPDATE_FAILED")) {
      if (error.message.includes("resource_management_not_published")) {
        return respond(
          NextResponse.json({ error: "not_found" }, { status: 404, headers: responseHeaders }),
          404,
          { actorUserId, resourceId, outcome: "not_published" }
        );
      }
      const validationErrors = [
        "resource_management_category_invalid",
        "resource_category_not_active",
        "resource_management_private_pdf_conflict",
        "resource_management_rights_verification_required",
        "resource_management_source_url_required",
        "resource_management_source_url_invalid",
        "resource_management_cover_url_invalid",
        "resource_management_tag_invalid",
        "resource_management_visibility_invalid",
        "resource_management_title_invalid",
        "resource_management_description_invalid",
        "resource_management_language_invalid"
      ];
      if (validationErrors.some((code) => error.message.includes(code))) {
        return respond(
          NextResponse.json({ error: "invalid_resource" }, { status: 400, headers: responseHeaders }),
          400,
          { actorUserId, resourceId, outcome: "catalog_invariant_rejected" }
        );
      }
    }
    return fail(
      NextResponse.json({ error: "resource_update_failed" }, { status: 500, headers: responseHeaders }),
      error,
      500,
      { actorUserId, resourceId }
    );
  }
}
