import { createAdminSupabaseClient } from "@/infrastructure/supabase/admin";
import {
  isResourceRightsStatus,
  isResourceType,
  isResourceVisibility,
  type ResourceRecord
} from "@/knowledge/domain/resource";
import type { LibraryFacet, LibraryResource } from "@/knowledge/application/library-query";

type DbFacet = {
  slug?: string | null;
  name?: string | null;
};

type DbTagLink = {
  resource_tags?: DbFacet | null;
};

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
  status: "published";
  visibility: string;
  last_verified_at: string | null;
  created_by_user_id: string | null;
  published_at: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: null;
  private_pdf_available: boolean;
  pdf_page_count: number | null;
  resource_categories?: DbFacet | null;
  resource_tag_links?: DbTagLink[] | null;
};

const librarySelect = [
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
  "status",
  "visibility",
  "last_verified_at",
  "created_by_user_id",
  "published_at",
  "created_at",
  "updated_at",
  "deleted_at",
  "private_pdf_available",
  "pdf_page_count",
  "resource_categories(slug,name)",
  "resource_tag_links(resource_tags(slug,name))"
].join(",");

export async function listPublishedLibraryResources(): Promise<LibraryResource[]> {
  const supabase = createAdminSupabaseClient();
  const { data, error } = await supabase
    .from("resources")
    .select(librarySelect)
    .eq("status", "published")
    .in("visibility", ["public", "members"])
    .is("deleted_at", null)
    .limit(200);

  if (error) {
    throw new Error(`LIBRARY_READ_FAILED:${error.message}`);
  }

  return ((data ?? []) as unknown as DbResourceRow[]).map(mapResource);
}

export async function listPublishedLibraryResourcesByIds(
  resourceIds: string[]
): Promise<LibraryResource[]> {
  if (resourceIds.length === 0) return [];

  const uniqueIds = [...new Set(resourceIds)].slice(0, 500);
  const supabase = createAdminSupabaseClient();
  const { data, error } = await supabase
    .from("resources")
    .select(librarySelect)
    .in("id", uniqueIds)
    .eq("status", "published")
    .in("visibility", ["public", "members"])
    .is("deleted_at", null)
    .limit(uniqueIds.length);

  if (error) {
    throw new Error(`LIBRARY_RESOURCE_BATCH_READ_FAILED:${error.message}`);
  }

  return ((data ?? []) as unknown as DbResourceRow[]).map(mapResource);
}

export async function getPublishedLibraryResource(
  resourceId: string
): Promise<LibraryResource | null> {
  const supabase = createAdminSupabaseClient();
  const { data, error } = await supabase
    .from("resources")
    .select(librarySelect)
    .eq("id", resourceId)
    .eq("status", "published")
    .in("visibility", ["public", "members"])
    .is("deleted_at", null)
    .maybeSingle();

  if (error) {
    throw new Error(`LIBRARY_RESOURCE_READ_FAILED:${error.message}`);
  }

  return data ? mapResource(data as unknown as DbResourceRow) : null;
}

function mapFacet(value?: DbFacet | null): LibraryFacet | null {
  const slug = value?.slug?.trim();
  const name = value?.name?.trim();
  return slug && name ? { slug, name } : null;
}

function mapResource(row: DbResourceRow): LibraryResource {
  if (!isResourceType(row.type)) {
    throw new Error(`LIBRARY_INVALID_RESOURCE_TYPE:${row.type}`);
  }
  if (!isResourceRightsStatus(row.rights_status)) {
    throw new Error(`LIBRARY_INVALID_RIGHTS_STATUS:${row.rights_status}`);
  }
  if (!isResourceVisibility(row.visibility)) {
    throw new Error(`LIBRARY_INVALID_VISIBILITY:${row.visibility}`);
  }

  const category = mapFacet(row.resource_categories);
  const tags = (row.resource_tag_links ?? [])
    .map((link) => mapFacet(link.resource_tags))
    .filter((tag): tag is LibraryFacet => tag !== null);

  const record: ResourceRecord = {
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
    status: "published",
    visibility: row.visibility,
    lastVerifiedAt: row.last_verified_at,
    createdByUserId: row.created_by_user_id,
    publishedAt: row.published_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    deletedAt: null
  };

  const privatePdfPageCount =
    row.type === "pdf" &&
    row.rights_status !== "external" &&
    row.private_pdf_available &&
    Number.isInteger(row.pdf_page_count) &&
    (row.pdf_page_count ?? 0) > 0
      ? row.pdf_page_count
      : null;

  return { ...record, category, tags, privatePdfPageCount };
}
