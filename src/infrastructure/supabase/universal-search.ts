import { createAdminSupabaseClient } from "@/infrastructure/supabase/admin";
import {
  UNIVERSAL_SEARCH_PAGE_SIZE,
  isUniversalSearchType,
  type UniversalSearchFacet,
  type UniversalSearchFacets,
  type UniversalSearchFilters,
  type UniversalSearchPage,
  type UniversalSearchResource
} from "@/knowledge/application/universal-search";

export async function searchPublishedResources(
  filters: UniversalSearchFilters
): Promise<UniversalSearchPage> {
  const supabase = createAdminSupabaseClient();
  const { data, error } = await supabase.rpc("search_published_resources_v1", {
    p_query: filters.query ?? null,
    p_type: filters.type ?? null,
    p_category_slug: filters.category ?? null,
    p_tag_slug: filters.tag ?? null,
    p_page: filters.page,
    p_page_size: UNIVERSAL_SEARCH_PAGE_SIZE
  });

  if (error) throw new Error(`UNIVERSAL_SEARCH_FAILED:${error.message}`);
  return mapSearchPage(data);
}

export async function listUniversalSearchFacets(): Promise<UniversalSearchFacets> {
  const supabase = createAdminSupabaseClient();
  const { data, error } = await supabase.rpc("list_universal_search_facets_v1");
  if (error) throw new Error(`UNIVERSAL_SEARCH_FACETS_FAILED:${error.message}`);

  const record = asRecord(data);
  return {
    categories: mapFacets(record.categories),
    tags: mapFacets(record.tags)
  };
}

function mapSearchPage(value: unknown): UniversalSearchPage {
  const record = asRecord(value);
  const page = integer(record.page);
  const pageSize = integer(record.page_size);
  const total = integer(record.total);
  if (page < 1 || pageSize < 1 || total < 0 || !Array.isArray(record.items)) {
    throw new Error("UNIVERSAL_SEARCH_INVALID_RESPONSE");
  }

  return {
    items: record.items.map(mapResource),
    total,
    page,
    pageSize,
    totalPages: total === 0 ? 0 : Math.ceil(total / pageSize)
  };
}

function mapResource(value: unknown): UniversalSearchResource {
  const record = asRecord(value);
  const type = text(record.type);
  const id = text(record.id);
  const title = text(record.title);
  if (!id || !title || !isUniversalSearchType(type)) {
    throw new Error("UNIVERSAL_SEARCH_INVALID_RESOURCE");
  }

  return {
    id,
    type,
    title,
    description: nullableText(record.description),
    originalCreator: nullableText(record.originalCreator),
    coverUrl: nullableText(record.coverUrl),
    category: record.category === null ? null : mapFacet(record.category),
    tags: mapFacets(record.tags)
  };
}

function mapFacets(value: unknown): UniversalSearchFacet[] {
  if (!Array.isArray(value)) throw new Error("UNIVERSAL_SEARCH_INVALID_FACETS");
  return value.map(mapFacet);
}

function mapFacet(value: unknown): UniversalSearchFacet {
  const record = asRecord(value);
  const slug = text(record.slug);
  const name = text(record.name);
  if (!slug || !name) throw new Error("UNIVERSAL_SEARCH_INVALID_FACET");
  return { slug, name };
}

function asRecord(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("UNIVERSAL_SEARCH_INVALID_RESPONSE");
  }
  return value as Record<string, unknown>;
}

function text(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function nullableText(value: unknown): string | null {
  return value === null || value === undefined ? null : text(value) || null;
}

function integer(value: unknown): number {
  return typeof value === "number" && Number.isInteger(value) ? value : -1;
}
