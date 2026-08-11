import type { Route } from "next";
import Link from "next/link";
import { createTranslator, type TranslationKey } from "@/core/i18n";
import { AppShell } from "@/core/ui/app-shell";
import { Badge } from "@/core/ui/badge";
import { Button, ButtonLink } from "@/core/ui/button";
import { EmptyState } from "@/core/ui/empty-state";
import { ErrorState } from "@/core/ui/error-state";
import { Icon } from "@/core/ui/icon";
import { Input } from "@/core/ui/input";
import {
  filterAndSortLibrary,
  getLibraryFacets,
  normalizeLibraryFilters,
  type LibraryFilters
} from "@/knowledge/application/library-query";
import {
  filterResourcesByReadLater,
  normalizeReadLaterLibraryFilters,
  readLaterStateMap,
  type ReadLaterLibraryFilters
} from "@/knowledge/application/read-later-query";
import {
  READ_LATER_STATUSES,
  type ReadLaterStatus
} from "@/knowledge/domain/read-later";
import {
  RESOURCE_TYPES,
  type ResourceType
} from "@/knowledge/domain/resource";
import { ResourceCard } from "@/knowledge/components/resource-card";
import { RecheckMembershipButton } from "@/app/access/_components/recheck-membership-button";
import { loadLibraryPageContext } from "./_context";
import { listPublishedLibraryResources } from "./_data";
import { loadUserReadLaterStates } from "./_read-later-data";

export const dynamic = "force-dynamic";

type SearchParams = Record<string, string | string[] | undefined>;

const resourceTypeKeys: Record<ResourceType, TranslationKey> = {
  book: "resource.type.book",
  pdf: "resource.type.pdf",
  article: "resource.type.article",
  video: "resource.type.video",
  website: "resource.type.website",
  research: "resource.type.research",
  guide: "resource.type.guide",
  tool: "resource.type.tool",
  template: "resource.type.template"
};

const readLaterStatusKeys: Record<ReadLaterStatus, TranslationKey> = {
  unread: "readLater.status.unread",
  reading: "readLater.status.reading",
  completed: "readLater.status.completed",
  archived: "readLater.status.archived"
};

export default async function LibraryPage({
  searchParams
}: {
  searchParams: Promise<SearchParams>;
}) {
  const params = await searchParams;
  const context = await loadLibraryPageContext();
  const t = createTranslator(context.locale);
  const [resources, readLater] = await Promise.all([
    listPublishedLibraryResources(),
    loadUserReadLaterStates(context.userId)
  ]);
  const filters = normalizeLibraryFilters(params);
  const readLaterFilters = normalizeReadLaterLibraryFilters(params);
  const resourceFiltered = filterAndSortLibrary(resources, filters);
  const filtered = filterResourcesByReadLater(
    resourceFiltered,
    readLater.data,
    readLaterFilters
  );
  const facets = getLibraryFacets(resources);
  const readLaterByResource = readLaterStateMap(readLater.data);
  const pristineMetadataFilters =
    !filters.query && !filters.type && !filters.category && !filters.tag;

  return (
    <AppShell
      viewer={context.viewer}
      locale={context.locale}
      activeNav="library"
      accountActions={<RecheckMembershipButton compact locale={context.locale} />}
    >
      <div className="nexgen-grid mx-auto min-h-[calc(100vh-4rem)] max-w-[1440px] px-4 pb-28 pt-6 md:px-7 md:pt-8 lg:pb-10">
        <div className="flex flex-col gap-5 xl:flex-row xl:items-end xl:justify-between">
          <div className="max-w-3xl">
            <Badge tone="info">{t("library.eyebrow")}</Badge>
            <h1 className="mt-4 text-3xl font-semibold tracking-[-.045em] md:text-4xl">
              {t("library.title")}
            </h1>
            <p className="mt-2 text-sm leading-6 text-[var(--text-muted)] md:text-base">
              {t("library.description")}
            </p>
          </div>

          <form action="/library" method="get" className="flex w-full gap-2 xl:max-w-lg">
            {readLaterFilters.view === "saved" ? (
              <Input type="hidden" name="view" value="saved" className="hidden" />
            ) : null}
            {readLaterFilters.status ? (
              <Input
                type="hidden"
                name="readStatus"
                value={readLaterFilters.status}
                className="hidden"
              />
            ) : null}
            <div className="relative min-w-0 flex-1">
              <span className="pointer-events-none absolute left-3.5 top-1/2 z-10 -translate-y-1/2 text-[var(--text-subtle)]">
                <Icon name="search" size={17} />
              </span>
              <Input
                name="q"
                defaultValue={filters.query ?? ""}
                aria-label={t("common.search")}
                placeholder={t("library.searchPlaceholder")}
                className="pl-10"
              />
            </div>
            <Button type="submit" variant="secondary">
              {t("common.search")}
            </Button>
          </form>
        </div>

        <div className="mt-7 space-y-5 border-y border-[var(--border)] py-5">
          <FilterRow label={t("library.viewFilter")}>
            <FilterLink
              href={libraryHref(filters, {}, readLaterFilters, { view: "all", status: undefined })}
              active={readLaterFilters.view === "all"}
              label={t("library.viewAll")}
            />
            <FilterLink
              href={libraryHref(filters, {}, readLaterFilters, { view: "saved", status: undefined })}
              active={readLaterFilters.view === "saved" && !readLaterFilters.status}
              label={t("readLater.label")}
            />
          </FilterRow>

          {readLaterFilters.view === "saved" ? (
            <FilterRow label={t("readLater.statusFilter")}>
              <FilterLink
                href={libraryHref(filters, {}, readLaterFilters, { status: undefined })}
                active={!readLaterFilters.status}
                label={t("readLater.active")}
              />
              {READ_LATER_STATUSES.map((status) => (
                <FilterLink
                  key={status}
                  href={libraryHref(filters, {}, readLaterFilters, { status })}
                  active={readLaterFilters.status === status}
                  label={t(readLaterStatusKeys[status])}
                />
              ))}
            </FilterRow>
          ) : null}

          <FilterRow label={t("library.typeFilter")}>
            <FilterLink
              href={libraryHref(filters, { type: undefined }, readLaterFilters)}
              active={!filters.type}
              label={t("library.allTypes")}
            />
            {RESOURCE_TYPES.map((type) => (
              <FilterLink
                key={type}
                href={libraryHref(filters, { type }, readLaterFilters)}
                active={filters.type === type}
                label={t(resourceTypeKeys[type])}
              />
            ))}
          </FilterRow>

          {facets.categories.length > 0 ? (
            <FilterRow label={t("library.categoryFilter")}>
              <FilterLink
                href={libraryHref(filters, { category: undefined }, readLaterFilters)}
                active={!filters.category}
                label={t("library.allCategories")}
              />
              {facets.categories.map((category) => (
                <FilterLink
                  key={category.slug}
                  href={libraryHref(filters, { category: category.slug }, readLaterFilters)}
                  active={filters.category === category.slug}
                  label={category.name}
                />
              ))}
            </FilterRow>
          ) : null}

          {facets.tags.length > 0 ? (
            <FilterRow label={t("library.tagFilter")}>
              <FilterLink
                href={libraryHref(filters, { tag: undefined }, readLaterFilters)}
                active={!filters.tag}
                label={t("library.allTags")}
              />
              {facets.tags.slice(0, 12).map((tag) => (
                <FilterLink
                  key={tag.slug}
                  href={libraryHref(filters, { tag: tag.slug }, readLaterFilters)}
                  active={filters.tag === tag.slug}
                  label={tag.name}
                />
              ))}
            </FilterRow>
          ) : null}
        </div>

        <div className="mt-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-[var(--text-muted)]">
            {t("library.resultCount", { count: filtered.length })}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <span className="mr-1 text-xs font-semibold text-[var(--text-subtle)]">
              {t("library.sortLabel")}
            </span>
            {(["newest", "title", "verified"] as const).map((sort) => (
              <FilterLink
                key={sort}
                href={libraryHref(filters, { sort }, readLaterFilters)}
                active={filters.sort === sort}
                label={t(`library.sort.${sort}` as TranslationKey)}
              />
            ))}
          </div>
        </div>

        {resources.length === 0 ? (
          <div className="mt-6">
            <EmptyState
              icon={<Icon name="book" />}
              title={t("library.emptyTitle")}
              description={t("library.emptyDescription")}
            />
          </div>
        ) : readLaterFilters.view === "saved" && !readLater.available ? (
          <div className="mt-6">
            <ErrorState
              title={t("readLater.errorTitle")}
              description={t("readLater.errorDescription")}
              action={
                <ButtonLink href="/library" variant="secondary">
                  {t("library.viewAll")}
                </ButtonLink>
              }
            />
          </div>
        ) : filtered.length === 0 &&
          readLaterFilters.view === "saved" &&
          pristineMetadataFilters &&
          !readLaterFilters.status ? (
          <div className="mt-6">
            <EmptyState
              icon={<Icon name="book" />}
              title={t("readLater.emptyTitle")}
              description={t("readLater.emptyDescription")}
              action={
                <ButtonLink href="/library" variant="secondary">
                  {t("readLater.browse")}
                </ButtonLink>
              }
            />
          </div>
        ) : filtered.length === 0 ? (
          <div className="mt-6">
            <EmptyState
              icon={<Icon name="search" />}
              title={t("library.noResultsTitle")}
              description={t("library.noResultsDescription")}
              action={
                <ButtonLink
                  href={libraryHref(
                    { sort: filters.sort },
                    {},
                    readLaterFilters,
                    { status: undefined }
                  )}
                  variant="secondary"
                >
                  {t("library.clearFilters")}
                </ButtonLink>
              }
            />
          </div>
        ) : (
          <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
            {filtered.map((resource) => {
              const readLaterState = readLaterByResource.get(resource.id);
              return (
                <ResourceCard
                  key={resource.id}
                  resource={resource}
                  typeLabel={t(resourceTypeKeys[resource.type])}
                  openLabel={t("library.openResource")}
                  readLaterLabel={
                    readLaterState
                      ? t("readLater.cardStatus", {
                          status: t(readLaterStatusKeys[readLaterState.status])
                        })
                      : undefined
                  }
                />
              );
            })}
          </div>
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

function FilterLink({
  href,
  active,
  label
}: {
  href: Route;
  active: boolean;
  label: string;
}) {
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

function libraryHref(
  filters: LibraryFilters,
  patch: Partial<LibraryFilters>,
  readLaterFilters: ReadLaterLibraryFilters,
  readLaterPatch: Partial<ReadLaterLibraryFilters> = {}
): Route {
  const next = { ...filters, ...patch };
  const nextReadLater = { ...readLaterFilters, ...readLaterPatch };
  const query = new URLSearchParams();
  if (next.query) query.set("q", next.query);
  if (next.type) query.set("type", next.type);
  if (next.category) query.set("category", next.category);
  if (next.tag) query.set("tag", next.tag);
  if (next.sort !== "newest") query.set("sort", next.sort);
  if (nextReadLater.view === "saved") query.set("view", "saved");
  if (nextReadLater.view === "saved" && nextReadLater.status) {
    query.set("readStatus", nextReadLater.status);
  }
  const value = query.toString();
  return (value ? `/library?${value}` : "/library") as Route;
}
