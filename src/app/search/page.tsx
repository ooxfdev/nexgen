import type { Route } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createTranslator, type TranslationKey } from "@/core/i18n";
import { log } from "@/core/observability/logger";
import { rateLimit } from "@/core/security/rate-limit";
import { AppShell } from "@/core/ui/app-shell";
import { Badge } from "@/core/ui/badge";
import { Button, ButtonLink } from "@/core/ui/button";
import { EmptyState } from "@/core/ui/empty-state";
import { ErrorState } from "@/core/ui/error-state";
import { Icon } from "@/core/ui/icon";
import { Input } from "@/core/ui/input";
import { Pagination } from "@/core/ui/pagination";
import {
  UNIVERSAL_SEARCH_TYPES,
  normalizeUniversalSearchFilters,
  type UniversalSearchFacets,
  type UniversalSearchFilters,
  type UniversalSearchPage,
  type UniversalSearchType
} from "@/knowledge/application/universal-search";
import {
  getUniversalSearchCopy,
  interpolateUniversalSearchCopy
} from "@/knowledge/application/universal-search-copy";
import { ResourceCard } from "@/knowledge/components/resource-card";
import { KnowledgeAnalyticsTracker } from "@/knowledge/components/knowledge-analytics-tracker";
import {
  listUniversalSearchFacets,
  searchPublishedResources
} from "@/infrastructure/supabase/universal-search";
import { RecheckMembershipButton } from "@/app/access/_components/recheck-membership-button";
import { loadKnowledgePageContext } from "@/app/_knowledge-context";

export const dynamic = "force-dynamic";

type SearchParams = Record<string, string | string[] | undefined>;

const resourceTypeKeys: Record<UniversalSearchType, TranslationKey> = {
  book: "resource.type.book",
  pdf: "resource.type.pdf",
  video: "resource.type.video",
  article: "resource.type.article",
  website: "resource.type.website",
  tool: "resource.type.tool"
};

export default async function SearchPage({
  searchParams
}: {
  searchParams: Promise<SearchParams>;
}) {
  const params = await searchParams;
  const context = await loadKnowledgePageContext();
  const filters = normalizeUniversalSearchFilters(params);
  const copy = getUniversalSearchCopy(context.locale);
  const t = createTranslator(context.locale);
  const limit = rateLimit({
    key: `knowledge-search:${context.userId}`,
    limit: 60,
    windowSeconds: 60
  });

  if (!limit.allowed) {
    log("warn", "knowledge.search_rate_limited", {
      userId: context.userId,
      page: filters.page,
      type: filters.type ?? null,
      queryPresent: Boolean(filters.query)
    });
    return (
      <AppShell
        viewer={context.viewer}
        locale={context.locale}
        activeNav="library"
        accountActions={<RecheckMembershipButton compact locale={context.locale} />}
      >
        <div className="mx-auto min-h-[calc(100vh-4rem)] max-w-[900px] px-4 pb-28 pt-10 md:px-7 lg:pb-10">
          <ErrorState title={copy.rateLimitedTitle} description={copy.rateLimitedDescription} />
        </div>
      </AppShell>
    );
  }

  let result: UniversalSearchPage;
  let facets: UniversalSearchFacets;
  try {
    [result, facets] = await Promise.all([
      searchPublishedResources(filters),
      listUniversalSearchFacets()
    ]);
  } catch (error) {
    log("error", "knowledge.search_failed", {
      userId: context.userId,
      page: filters.page,
      type: filters.type ?? null,
      queryPresent: Boolean(filters.query),
      error
    });
    throw error;
  }

  if (result.totalPages > 0 && filters.page > result.totalPages) {
    redirect(searchHref(filters, { page: result.totalPages }));
  }

  const pristine = !filters.query && !filters.type && !filters.category && !filters.tag;

  return (
    <AppShell
      viewer={context.viewer}
      locale={context.locale}
      activeNav="library"
      accountActions={<RecheckMembershipButton compact locale={context.locale} />}
    >
      {!pristine ? (
        <KnowledgeAnalyticsTracker
          event={{
            event: "search",
            queryPresent: Boolean(filters.query),
            page: filters.page,
            type: filters.type ?? null,
            category: filters.category ?? null,
            tag: filters.tag ?? null
          }}
        />
      ) : null}
      <div className="nexgen-grid mx-auto min-h-[calc(100vh-4rem)] max-w-[1440px] px-4 pb-28 pt-6 md:px-7 md:pt-8 lg:pb-10">
        <div className="flex flex-col gap-5 xl:flex-row xl:items-end xl:justify-between">
          <div className="max-w-3xl">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="info">{copy.eyebrow}</Badge>
              <ButtonLink href="/library" variant="ghost" size="sm">
                <span aria-hidden="true">←</span>
                {copy.backLibrary}
              </ButtonLink>
            </div>
            <h1 className="mt-4 text-3xl font-semibold tracking-[-.045em] md:text-4xl">
              {copy.title}
            </h1>
            <p className="mt-2 text-sm leading-6 text-[var(--text-muted)] md:text-base">
              {copy.description}
            </p>
          </div>

          <form action="/search" method="get" className="flex w-full gap-2 xl:max-w-xl">
            {filters.type ? <Input type="hidden" name="type" value={filters.type} className="hidden" /> : null}
            {filters.category ? <Input type="hidden" name="category" value={filters.category} className="hidden" /> : null}
            {filters.tag ? <Input type="hidden" name="tag" value={filters.tag} className="hidden" /> : null}
            <div className="relative min-w-0 flex-1">
              <span className="pointer-events-none absolute left-3.5 top-1/2 z-10 -translate-y-1/2 text-[var(--text-subtle)]">
                <Icon name="search" size={17} />
              </span>
              <Input
                name="q"
                defaultValue={filters.query ?? ""}
                aria-label={copy.search}
                placeholder={copy.searchPlaceholder}
                className="pl-10"
              />
            </div>
            <Button type="submit" variant="secondary">
              {copy.search}
            </Button>
          </form>
        </div>

        <div className="mt-7 space-y-5 border-y border-[var(--border)] py-5">
          <FilterRow label={copy.typeFilter}>
            <FilterLink href={searchHref(filters, { type: undefined, page: 1 })} active={!filters.type} label={copy.allTypes} />
            {UNIVERSAL_SEARCH_TYPES.map((type) => (
              <FilterLink
                key={type}
                href={searchHref(filters, { type, page: 1 })}
                active={filters.type === type}
                label={t(resourceTypeKeys[type])}
              />
            ))}
          </FilterRow>

          {facets.categories.length > 0 ? (
            <FilterRow label={copy.categoryFilter}>
              <FilterLink href={searchHref(filters, { category: undefined, page: 1 })} active={!filters.category} label={copy.allCategories} />
              {facets.categories.map((category) => (
                <FilterLink
                  key={category.slug}
                  href={searchHref(filters, { category: category.slug, page: 1 })}
                  active={filters.category === category.slug}
                  label={category.name}
                />
              ))}
            </FilterRow>
          ) : null}

          {facets.tags.length > 0 ? (
            <FilterRow label={copy.tagFilter}>
              <FilterLink href={searchHref(filters, { tag: undefined, page: 1 })} active={!filters.tag} label={copy.allTags} />
              {facets.tags.map((tag) => (
                <FilterLink
                  key={tag.slug}
                  href={searchHref(filters, { tag: tag.slug, page: 1 })}
                  active={filters.tag === tag.slug}
                  label={tag.name}
                />
              ))}
            </FilterRow>
          ) : null}
        </div>

        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-[var(--text-muted)]">
            {interpolateUniversalSearchCopy(copy.resultCount, { count: result.total })}
          </p>
          <p className="max-w-2xl text-xs leading-5 text-[var(--text-subtle)] sm:text-right">
            {copy.privacyNotice}
          </p>
        </div>

        {result.total === 0 && pristine ? (
          <div className="mt-6">
            <EmptyState icon={<Icon name="book" />} title={copy.emptyTitle} description={copy.emptyDescription} />
          </div>
        ) : result.total === 0 ? (
          <div className="mt-6">
            <EmptyState
              icon={<Icon name="search" />}
              title={copy.noResultsTitle}
              description={copy.noResultsDescription}
              action={
                <ButtonLink href="/search" variant="secondary">
                  {copy.clearFilters}
                </ButtonLink>
              }
            />
          </div>
        ) : (
          <>
            <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
              {result.items.map((resource) => (
                <ResourceCard
                  key={resource.id}
                  resource={resource}
                  typeLabel={t(resourceTypeKeys[resource.type])}
                  openLabel={t("library.openResource")}
                />
              ))}
            </div>
            <div className="mt-8 border-t border-[var(--border)] pt-5">
              <Pagination
                page={result.page}
                totalPages={result.totalPages}
                previousHref={result.page > 1 ? searchHref(filters, { page: result.page - 1 }) : undefined}
                nextHref={result.page < result.totalPages ? searchHref(filters, { page: result.page + 1 }) : undefined}
                labels={{
                  nav: copy.paginationLabel,
                  previous: copy.previous,
                  next: copy.next,
                  page: interpolateUniversalSearchCopy(copy.pageLabel, {
                    page: result.page,
                    totalPages: result.totalPages
                  })
                }}
              />
            </div>
          </>
        )}
      </div>
    </AppShell>
  );
}

function FilterRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-2 md:grid-cols-[7rem_1fr] md:items-start">
      <span className="pt-1.5 text-[11px] font-bold uppercase tracking-[.11em] text-[var(--text-subtle)]">
        {label}
      </span>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  );
}

function FilterLink({ href, active, label }: { href: Route; active: boolean; label: string }) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] ${
        active
          ? "border-[color-mix(in_srgb,var(--accent)_36%,transparent)] bg-[color-mix(in_srgb,var(--accent)_10%,transparent)] text-[var(--accent)]"
          : "border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] hover:border-[var(--border-strong)] hover:text-[var(--text)]"
      }`}
    >
      {label}
    </Link>
  );
}

function searchHref(
  filters: UniversalSearchFilters,
  patch: Partial<UniversalSearchFilters>
): Route {
  const next = { ...filters, ...patch };
  const query = new URLSearchParams();
  if (next.query) query.set("q", next.query);
  if (next.type) query.set("type", next.type);
  if (next.category) query.set("category", next.category);
  if (next.tag) query.set("tag", next.tag);
  if (next.page > 1) query.set("page", String(next.page));
  const value = query.toString();
  return (value ? `/search?${value}` : "/search") as Route;
}
