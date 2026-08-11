import {
  RESOURCE_TYPES,
  type ResourceRecord,
  type ResourceType
} from "@/knowledge/domain/resource";

export const LIBRARY_SORTS = ["newest", "title", "verified"] as const;
export type LibrarySort = (typeof LIBRARY_SORTS)[number];

export type LibraryFacet = {
  slug: string;
  name: string;
};

export type LibraryResource = ResourceRecord & {
  category: LibraryFacet | null;
  tags: LibraryFacet[];
  privatePdfPageCount: number | null;
};

export type LibraryFilters = {
  query?: string;
  type?: ResourceType;
  category?: string;
  tag?: string;
  sort: LibrarySort;
};

export type LibraryFacets = {
  categories: LibraryFacet[];
  tags: LibraryFacet[];
};

export function isLibrarySort(value: string): value is LibrarySort {
  return (LIBRARY_SORTS as readonly string[]).includes(value);
}

export function normalizeLibraryFilters(input: {
  query?: string | string[];
  type?: string | string[];
  category?: string | string[];
  tag?: string | string[];
  sort?: string | string[];
}): LibraryFilters {
  const scalar = (value?: string | string[]) =>
    typeof value === "string" ? value.trim() : "";

  const type = scalar(input.type);
  const sort = scalar(input.sort);

  return {
    query: scalar(input.query) || undefined,
    type: (RESOURCE_TYPES as readonly string[]).includes(type)
      ? (type as ResourceType)
      : undefined,
    category: scalar(input.category) || undefined,
    tag: scalar(input.tag) || undefined,
    sort: isLibrarySort(sort) ? sort : "newest"
  };
}

export function getLibraryFacets(resources: readonly LibraryResource[]): LibraryFacets {
  const categories = new Map<string, LibraryFacet>();
  const tags = new Map<string, LibraryFacet>();

  for (const resource of resources) {
    if (resource.category) categories.set(resource.category.slug, resource.category);
    for (const tag of resource.tags) tags.set(tag.slug, tag);
  }

  const byName = (a: LibraryFacet, b: LibraryFacet) => a.name.localeCompare(b.name);
  return {
    categories: [...categories.values()].sort(byName),
    tags: [...tags.values()].sort(byName)
  };
}

export function filterAndSortLibrary(
  resources: readonly LibraryResource[],
  filters: LibraryFilters
): LibraryResource[] {
  const query = filters.query?.toLocaleLowerCase();

  const filtered = resources.filter((resource) => {
    if (filters.type && resource.type !== filters.type) return false;
    if (filters.category && resource.category?.slug !== filters.category) return false;
    if (filters.tag && !resource.tags.some((tag) => tag.slug === filters.tag)) return false;

    if (query) {
      const searchable = [
        resource.title,
        resource.description ?? "",
        resource.originalCreator ?? "",
        resource.category?.name ?? "",
        ...resource.tags.map((tag) => tag.name)
      ]
        .join(" ")
        .toLocaleLowerCase();
      if (!searchable.includes(query)) return false;
    }

    return true;
  });

  return [...filtered].sort((a, b) => {
    if (filters.sort === "title") return a.title.localeCompare(b.title);
    if (filters.sort === "verified") {
      return timestamp(b.lastVerifiedAt) - timestamp(a.lastVerifiedAt);
    }
    return timestamp(b.publishedAt ?? b.createdAt) - timestamp(a.publishedAt ?? a.createdAt);
  });
}

function timestamp(value: string | null): number {
  if (!value) return 0;
  const parsed = Date.parse(value);
  return Number.isNaN(parsed) ? 0 : parsed;
}
