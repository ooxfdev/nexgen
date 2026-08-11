import { createAdminSupabaseClient } from "./admin";
import {
  isResourceReviewDecision,
  type ResourceReviewDecision,
  type ResourceSubmissionInput,
  type ResourceSubmissionRecord,
  type ResourceSubmissionTaxonomy,
  type ResourceTaxonomyOption
} from "@/knowledge/domain/resource-submission";
import {
  isResourceRightsStatus,
  isResourceStatus,
  isResourceType,
  type ResourceStatus
} from "@/knowledge/domain/resource";
import type { ResourceRightsReviewInput } from "@/knowledge/domain/resource-rights";

type DbSubmissionRow = {
  id: string;
  type: string;
  title: string;
  description: string | null;
  source_url: string | null;
  original_creator: string | null;
  cover_url: string | null;
  category_id: string | null;
  language: string;
  rights_status: string;
  last_verified_at: string | null;
  status: string;
  created_by_user_id: string | null;
  submitted_at: string | null;
  reviewed_at: string | null;
  reviewed_by_user_id: string | null;
  review_note: string | null;
  published_at: string | null;
  created_at: string;
  updated_at: string;
  resource_tag_links?: { tag_id?: string | null }[] | null;
};

const submissionSelect = [
  "id",
  "type",
  "title",
  "description",
  "source_url",
  "original_creator",
  "cover_url",
  "category_id",
  "language",
  "rights_status",
  "last_verified_at",
  "status",
  "created_by_user_id",
  "submitted_at",
  "reviewed_at",
  "reviewed_by_user_id",
  "review_note",
  "published_at",
  "created_at",
  "updated_at",
  "resource_tag_links(tag_id)"
].join(",");

export async function listResourceSubmissionTaxonomy(): Promise<ResourceSubmissionTaxonomy> {
  const supabase = createAdminSupabaseClient();
  const [categoriesResult, tagsResult] = await Promise.all([
    supabase
      .from("resource_categories")
      .select("id,slug,name")
      .is("archived_at", null)
      .order("name")
      .limit(100),
    supabase.from("resource_tags").select("id,slug,name").order("name").limit(200)
  ]);
  if (categoriesResult.error) {
    throw new Error(`RESOURCE_SUBMISSION_CATEGORY_LIST_FAILED:${categoriesResult.error.message}`);
  }
  if (tagsResult.error) {
    throw new Error(`RESOURCE_SUBMISSION_TAG_LIST_FAILED:${tagsResult.error.message}`);
  }
  return {
    categories: (categoriesResult.data ?? []) as ResourceTaxonomyOption[],
    tags: (tagsResult.data ?? []) as ResourceTaxonomyOption[]
  };
}

export async function listOwnedResourceSubmissions(
  userId: string
): Promise<ResourceSubmissionRecord[]> {
  const supabase = createAdminSupabaseClient();
  const { data, error } = await supabase
    .from("resources")
    .select(submissionSelect)
    .eq("created_by_user_id", userId)
    .in("status", ["pending_review", "needs_changes", "rejected", "published"])
    .is("deleted_at", null)
    .order("created_at", { ascending: false })
    .limit(100);
  if (error) throw new Error(`RESOURCE_SUBMISSION_OWNER_LIST_FAILED:${error.message}`);
  return ((data ?? []) as unknown as DbSubmissionRow[]).map(mapSubmission);
}

export async function listPendingResourceSubmissions(): Promise<ResourceSubmissionRecord[]> {
  const supabase = createAdminSupabaseClient();
  const { data, error } = await supabase
    .from("resources")
    .select(submissionSelect)
    .eq("status", "pending_review")
    .eq("visibility", "reviewers")
    .is("deleted_at", null)
    .order("submitted_at", { ascending: true })
    .limit(100);
  if (error) throw new Error(`RESOURCE_REVIEW_QUEUE_FAILED:${error.message}`);
  return ((data ?? []) as unknown as DbSubmissionRow[]).map(mapSubmission);
}

export async function createResourceSubmission(
  userId: string,
  input: ResourceSubmissionInput
): Promise<string> {
  const supabase = createAdminSupabaseClient();
  const { data, error } = await supabase.rpc("create_resource_submission", {
    p_user_id: userId,
    p_type: input.type,
    p_title: input.title,
    p_description: input.description,
    p_source_url: input.sourceUrl,
    p_original_creator: input.originalCreator,
    p_cover_url: input.coverUrl,
    p_category_id: input.categoryId,
    p_language: input.language,
    p_tag_ids: input.tagIds
  });
  if (error) throw new Error(`RESOURCE_SUBMISSION_CREATE_FAILED:${error.message}`);
  if (typeof data !== "string") throw new Error("RESOURCE_SUBMISSION_CREATE_INVALID_RESPONSE");
  return data;
}

export async function reviseResourceSubmission(
  resourceId: string,
  userId: string,
  input: ResourceSubmissionInput
): Promise<string> {
  const supabase = createAdminSupabaseClient();
  const { data, error } = await supabase.rpc("revise_resource_submission", {
    p_resource_id: resourceId,
    p_user_id: userId,
    p_type: input.type,
    p_title: input.title,
    p_description: input.description,
    p_source_url: input.sourceUrl,
    p_original_creator: input.originalCreator,
    p_cover_url: input.coverUrl,
    p_category_id: input.categoryId,
    p_language: input.language,
    p_tag_ids: input.tagIds
  });
  if (error) throw new Error(`RESOURCE_SUBMISSION_REVISE_FAILED:${error.message}`);
  if (typeof data !== "string") throw new Error("RESOURCE_SUBMISSION_REVISE_INVALID_RESPONSE");
  return data;
}

export async function reviewResourceSubmission(
  resourceId: string,
  reviewerUserId: string,
  decision: ResourceReviewDecision,
  note: string | null,
  rights: ResourceRightsReviewInput | null
): Promise<ResourceStatus> {
  if (!isResourceReviewDecision(decision)) throw new Error("RESOURCE_REVIEW_DECISION_INVALID");
  if (decision === "approve" && !rights) throw new Error("RESOURCE_REVIEW_RIGHTS_REQUIRED");
  const supabase = createAdminSupabaseClient();
  const { data, error } = await supabase.rpc("review_resource_submission_with_rights", {
    p_resource_id: resourceId,
    p_reviewer_user_id: reviewerUserId,
    p_decision: decision,
    p_note: note,
    p_rights_status: rights?.rightsStatus ?? null,
    p_source_url: rights?.sourceUrl ?? null,
    p_original_creator: rights?.originalCreator ?? null,
    p_rights_verified: rights?.rightsVerified ?? false
  });
  if (error) throw new Error(`RESOURCE_REVIEW_FAILED:${error.message}`);
  if (typeof data !== "string" || !isResourceStatus(data)) {
    throw new Error("RESOURCE_REVIEW_INVALID_RESPONSE");
  }
  return data;
}

function mapSubmission(row: DbSubmissionRow): ResourceSubmissionRecord {
  if (!isResourceType(row.type)) throw new Error(`RESOURCE_SUBMISSION_INVALID_TYPE:${row.type}`);
  if (!isResourceStatus(row.status)) {
    throw new Error(`RESOURCE_SUBMISSION_INVALID_STATUS:${row.status}`);
  }
  if (!isResourceRightsStatus(row.rights_status)) {
    throw new Error(`RESOURCE_SUBMISSION_INVALID_RIGHTS_STATUS:${row.rights_status}`);
  }
  if (!row.created_by_user_id || !row.source_url) {
    throw new Error(`RESOURCE_SUBMISSION_INVALID_ROW:${row.id}`);
  }
  return {
    id: row.id,
    type: row.type,
    title: row.title,
    description: row.description,
    sourceUrl: row.source_url,
    originalCreator: row.original_creator,
    coverUrl: row.cover_url,
    categoryId: row.category_id,
    language: row.language,
    tagIds: (row.resource_tag_links ?? [])
      .map((link) => link.tag_id)
      .filter((id): id is string => typeof id === "string"),
    rightsStatus: row.rights_status,
    lastVerifiedAt: row.last_verified_at,
    status: row.status,
    createdByUserId: row.created_by_user_id,
    submittedAt: row.submitted_at,
    reviewedAt: row.reviewed_at,
    reviewedByUserId: row.reviewed_by_user_id,
    reviewNote: row.review_note,
    publishedAt: row.published_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}
