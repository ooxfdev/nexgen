import { createAdminSupabaseClient } from "./admin";
import {
  isManageableVisibility,
  type ManagedCategory,
  type ManagedResource,
  type ManagedTag,
  type ResourceCategoryInput,
  type ResourceManagementInput
} from "@/knowledge/domain/resource-management";
import {
  isResourceRightsStatus,
  isResourceType
} from "@/knowledge/domain/resource";

type DbManagedResource = {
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
  last_verified_at: string | null;
  published_at: string | null;
  resource_tag_links?: { tag_id?: string | null }[] | null;
};

type DbCategory = {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  archived_at: string | null;
};

type DbTag = {
  id: string;
  slug: string;
  name: string;
};

const managedResourceSelect = [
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
  "visibility",
  "last_verified_at",
  "published_at",
  "resource_tag_links(tag_id)"
].join(",");

export async function listManagedPublishedResources(): Promise<ManagedResource[]> {
  const supabase = createAdminSupabaseClient();
  const { data, error } = await supabase
    .from("resources")
    .select(managedResourceSelect)
    .eq("status", "published")
    .is("deleted_at", null)
    .order("updated_at", { ascending: false })
    .limit(200);
  if (error) throw new Error(`RESOURCE_MANAGEMENT_LIST_FAILED:${error.message}`);
  return ((data ?? []) as unknown as DbManagedResource[]).map(mapManagedResource);
}

export async function listManagedCategories(): Promise<ManagedCategory[]> {
  const supabase = createAdminSupabaseClient();
  const { data, error } = await supabase
    .from("resource_categories")
    .select("id,slug,name,description,archived_at")
    .order("archived_at", { ascending: true, nullsFirst: true })
    .order("name", { ascending: true })
    .limit(200);
  if (error) throw new Error(`RESOURCE_CATEGORY_LIST_FAILED:${error.message}`);
  return ((data ?? []) as unknown as DbCategory[]).map((row) => ({
    id: row.id,
    slug: row.slug,
    name: row.name,
    description: row.description,
    archivedAt: row.archived_at
  }));
}

export async function listManagedTags(): Promise<ManagedTag[]> {
  const supabase = createAdminSupabaseClient();
  const { data, error } = await supabase
    .from("resource_tags")
    .select("id,slug,name")
    .order("name", { ascending: true })
    .limit(300);
  if (error) throw new Error(`RESOURCE_MANAGEMENT_TAG_LIST_FAILED:${error.message}`);
  return (data ?? []) as ManagedTag[];
}

export async function updatePublishedResourceMetadata(
  resourceId: string,
  actorUserId: string,
  input: ResourceManagementInput
): Promise<string> {
  const supabase = createAdminSupabaseClient();
  const { data, error } = await supabase.rpc("update_published_resource_metadata", {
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
    p_tag_ids: input.tagIds,
    p_rights_verified: input.rightsVerified
  });
  if (error) throw new Error(`RESOURCE_MANAGEMENT_UPDATE_FAILED:${error.message}`);
  if (typeof data !== "string") throw new Error("RESOURCE_MANAGEMENT_UPDATE_INVALID_RESPONSE");
  return data;
}

export async function saveResourceCategory(
  actorUserId: string,
  categoryId: string | null,
  input: ResourceCategoryInput
): Promise<string> {
  const supabase = createAdminSupabaseClient();
  const { data, error } = await supabase.rpc("save_resource_category", {
    p_actor_user_id: actorUserId,
    p_category_id: categoryId,
    p_slug: input.slug,
    p_name: input.name,
    p_description: input.description
  });
  if (error) throw new Error(`RESOURCE_CATEGORY_SAVE_FAILED:${error.message}`);
  if (typeof data !== "string") throw new Error("RESOURCE_CATEGORY_SAVE_INVALID_RESPONSE");
  return data;
}

export async function setResourceCategoryArchived(
  actorUserId: string,
  categoryId: string,
  archived: boolean
): Promise<string> {
  const supabase = createAdminSupabaseClient();
  const { data, error } = await supabase.rpc("set_resource_category_archived", {
    p_actor_user_id: actorUserId,
    p_category_id: categoryId,
    p_archived: archived
  });
  if (error) throw new Error(`RESOURCE_CATEGORY_ARCHIVE_FAILED:${error.message}`);
  if (typeof data !== "string") throw new Error("RESOURCE_CATEGORY_ARCHIVE_INVALID_RESPONSE");
  return data;
}

function mapManagedResource(row: DbManagedResource): ManagedResource {
  if (!isResourceType(row.type)) throw new Error(`RESOURCE_MANAGEMENT_INVALID_TYPE:${row.type}`);
  if (!isResourceRightsStatus(row.rights_status)) {
    throw new Error(`RESOURCE_MANAGEMENT_INVALID_RIGHTS:${row.rights_status}`);
  }
  if (!isManageableVisibility(row.visibility)) {
    throw new Error(`RESOURCE_MANAGEMENT_INVALID_VISIBILITY:${row.visibility}`);
  }
  if (!row.last_verified_at || !row.published_at) {
    throw new Error(`RESOURCE_MANAGEMENT_INVALID_PUBLISHED_ROW:${row.id}`);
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
    lastVerifiedAt: row.last_verified_at,
    publishedAt: row.published_at,
    tagIds: (row.resource_tag_links ?? [])
      .map((link) => link.tag_id)
      .filter((id): id is string => typeof id === "string")
  };
}
