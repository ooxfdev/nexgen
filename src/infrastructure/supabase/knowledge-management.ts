import { createAdminSupabaseClient } from "./admin";
import {
  type KnowledgeManagementInput,
  type ManagedCategory,
  type ManagedResource,
  type ManagedTag
} from "@/knowledge/domain/knowledge-management";
import {
  isResourceRightsStatus,
  isResourceType,
  isResourceVisibility
} from "@/knowledge/domain/resource";

type DbResourceRow = {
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
  visibility: string;
  status: string;
  last_verified_at: string | null;
  updated_at: string;
  resource_tag_links?: { tag_id?: string | null }[] | null;
};

export async function listManagedResources(): Promise<ManagedResource[]> {
  const supabase = createAdminSupabaseClient();
  const { data, error } = await supabase
    .from("resources")
    .select("id,type,title,description,source_url,original_creator,cover_url,category_id,language,rights_status,visibility,status,last_verified_at,updated_at,resource_tag_links(tag_id)")
    .in("status", ["published", "archived"])
    .is("deleted_at", null)
    .order("updated_at", { ascending: false })
    .limit(200);
  if (error) throw new Error(`KNOWLEDGE_MANAGEMENT_RESOURCE_LIST_FAILED:${error.message}`);
  return ((data ?? []) as unknown as DbResourceRow[]).map(mapResource);
}

export async function listManagedCategories(): Promise<ManagedCategory[]> {
  const supabase = createAdminSupabaseClient();
  const { data, error } = await supabase
    .from("resource_categories")
    .select("id,slug,name,description,updated_at")
    .order("name")
    .limit(200);
  if (error) throw new Error(`KNOWLEDGE_MANAGEMENT_CATEGORY_LIST_FAILED:${error.message}`);
  return (data ?? []).map((row) => ({
    id: row.id,
    slug: row.slug,
    name: row.name,
    description: row.description,
    updatedAt: row.updated_at
  }));
}

export async function listManagedTags(): Promise<ManagedTag[]> {
  const supabase = createAdminSupabaseClient();
  const { data, error } = await supabase.from("resource_tags").select("id,slug,name").order("name").limit(300);
  if (error) throw new Error(`KNOWLEDGE_MANAGEMENT_TAG_LIST_FAILED:${error.message}`);
  return (data ?? []) as ManagedTag[];
}

export async function updateManagedResource(
  resourceId: string,
  actorUserId: string,
  input: KnowledgeManagementInput
): Promise<string> {
  const supabase = createAdminSupabaseClient();
  const { data, error } = await supabase.rpc("manage_resource_metadata", {
    p_resource_id: resourceId,
    p_actor_user_id: actorUserId,
    p_type: input.type,
    p_title: input.title,
    p_description: input.description,
    p_source_url: input.sourceUrl,
    p_original_creator: input.originalCreator,
    p_cover_url: input.coverUrl,
    p_category_id: input.categoryId,
    p_language: input.language,
    p_rights_status: input.rightsStatus,
    p_visibility: input.visibility,
    p_status: input.status,
    p_last_verified_at: input.lastVerifiedAt,
    p_tag_ids: input.tagIds
  });
  if (error) throw new Error(`KNOWLEDGE_MANAGEMENT_RESOURCE_UPDATE_FAILED:${error.message}`);
  if (typeof data !== "string") throw new Error("KNOWLEDGE_MANAGEMENT_RESOURCE_UPDATE_INVALID");
  return data;
}

export async function createManagedCategory(
  actorUserId: string,
  input: { slug: string; name: string; description: string | null }
): Promise<string> {
  const supabase = createAdminSupabaseClient();
  const { data, error } = await supabase.rpc("create_resource_category", {
    p_actor_user_id: actorUserId,
    p_slug: input.slug,
    p_name: input.name,
    p_description: input.description
  });
  if (error) throw new Error(`KNOWLEDGE_MANAGEMENT_CATEGORY_CREATE_FAILED:${error.message}`);
  if (typeof data !== "string") throw new Error("KNOWLEDGE_MANAGEMENT_CATEGORY_CREATE_INVALID");
  return data;
}

export async function updateManagedCategory(
  categoryId: string,
  actorUserId: string,
  input: { slug: string; name: string; description: string | null }
): Promise<string> {
  const supabase = createAdminSupabaseClient();
  const { data, error } = await supabase.rpc("update_resource_category", {
    p_category_id: categoryId,
    p_actor_user_id: actorUserId,
    p_slug: input.slug,
    p_name: input.name,
    p_description: input.description
  });
  if (error) throw new Error(`KNOWLEDGE_MANAGEMENT_CATEGORY_UPDATE_FAILED:${error.message}`);
  if (typeof data !== "string") throw new Error("KNOWLEDGE_MANAGEMENT_CATEGORY_UPDATE_INVALID");
  return data;
}

function mapResource(row: DbResourceRow): ManagedResource {
  if (!isResourceType(row.type) || !isResourceRightsStatus(row.rights_status) ||
      !isResourceVisibility(row.visibility) || (row.status !== "published" && row.status !== "archived")) {
    throw new Error(`KNOWLEDGE_MANAGEMENT_INVALID_RESOURCE:${row.id}`);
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
    rightsStatus: row.rights_status,
    visibility: row.visibility,
    status: row.status,
    lastVerifiedAt: row.last_verified_at,
    tagIds: (row.resource_tag_links ?? []).map((link) => link.tag_id).filter((id): id is string => typeof id === "string"),
    updatedAt: row.updated_at
  };
}
