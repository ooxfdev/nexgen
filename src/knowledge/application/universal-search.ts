import type { ResourceType } from "@/knowledge/domain/resource";

export const UNIVERSAL_SEARCH_TYPES = [
  "book",
  "pdf",
  "video",
  "article",
  "website",
  "tool"
] as const satisfies readonly ResourceType[];

export type UniversalSearchType = (typeof UNIVERSAL_SEARCH_TYPES)[number];

export const UNIVERSAL_SEARCH_PAGE_SIZE = 18;
export const UNIVERSAL_SEARCH_MAX_PAGE = 10_000;
export const UNIVERSAL_SEARCH_MAX_QUERY_LENGTH = 120;

export type UniversalSearchFacet = {
  slug: string;
  name: string;
};

export type UniversalSearchResource = {
  id: string;
  type: UniversalSearchType;
  title: string;
  description: string | null;
  originalCreator: string | null;
  coverUrl: string | null;
  category: UniversalSearchFacet | null;
  tags: UniversalSearchFacet[];
};

export type UniversalSearchFilters = {
  query?: string;
  type?: UniversalSearchType;
  category?: string;
  tag?: string;
  page: number;
};

export type UniversalSearchPage = {
  items: UniversalSearchResource[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
};

export type UniversalSearchFacets = {
  categories: UniversalSearchFacet[];
  tags: UniversalSearchFacet[];
};

const typeSet = new Set<string>(UNIVERSAL_SEARCH_TYPES);
const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function isUniversalSearchType(value: string): value is UniversalSearchType {
  return typeSet.has(value);
}

export function normalizeUniversalSearchFilters(input: {
  q?: string | string[];
  type?: string | string[];
  category?: string | string[];
  tag?: string | string[];
  page?: string | string[];
}): UniversalSearchFilters {
  const query = scalar(input.q).slice(0, UNIVERSAL_SEARCH_MAX_QUERY_LENGTH).trim();
  const type = scalar(input.type).toLowerCase();
  const category = normalizeSlug(scalar(input.category));
  const tag = normalizeSlug(scalar(input.tag));
  const page = normalizePage(scalar(input.page));

  return {
    query: query || undefined,
    type: isUniversalSearchType(type) ? type : undefined,
    category,
    tag,
    page
  };
}

function scalar(value?: string | string[]): string {
  return typeof value === "string" ? value.trim() : "";
}

function normalizeSlug(value: string): string | undefined {
  const normalized = value.toLowerCase();
  return normalized.length > 0 && normalized.length <= 80 && slugPattern.test(normalized)
    ? normalized
    : undefined;
}

function normalizePage(value: string): number {
  if (!/^[1-9]\d*$/.test(value)) return 1;
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed)) return 1;
  return Math.min(UNIVERSAL_SEARCH_MAX_PAGE, parsed);
}
