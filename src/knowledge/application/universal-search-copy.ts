import type { Locale } from "@/core/i18n/locales";

const en = {
  eyebrow: "Knowledge · R1.9",
  title: "Search Nexgen Knowledge",
  description: "Find curated books, PDFs, videos, articles, websites, and tools that you are allowed to access.",
  backLibrary: "Back to Library",
  searchPlaceholder: "Search title, creator, category, or tag",
  search: "Search",
  typeFilter: "Type",
  categoryFilter: "Category",
  tagFilter: "Tag",
  allTypes: "All types",
  allCategories: "All categories",
  allTags: "All tags",
  resultCount: "{count} results",
  noResultsTitle: "No matching resources",
  noResultsDescription: "Try a broader search or clear one of the filters.",
  clearFilters: "Clear filters",
  emptyTitle: "No searchable resources yet",
  emptyDescription: "Published Knowledge resources will appear here when they become available.",
  privacyNotice: "Search only returns published resources visible to members or the public. Review-only and deleted content is excluded before pagination.",
  unavailableTitle: "Search is temporarily unavailable",
  unavailableDescription: "Your Library data was not changed. Try the search again.",
  rateLimitedTitle: "Too many searches",
  rateLimitedDescription: "Search requests are temporarily limited to protect the service. Try again shortly.",
  previous: "Previous",
  next: "Next",
  paginationLabel: "Search results pages",
  pageLabel: "Page {page} of {totalPages}"
} as const;

export type UniversalSearchCopy = typeof en;

export function getUniversalSearchCopy(locale: Locale): UniversalSearchCopy {
  switch (locale) {
    case "en":
      return en;
  }
}

export function interpolateUniversalSearchCopy(
  value: string,
  params: Record<string, string | number>
): string {
  return value.replace(/\{(\w+)\}/g, (match, key: string) =>
    Object.prototype.hasOwnProperty.call(params, key) ? String(params[key]) : match
  );
}
