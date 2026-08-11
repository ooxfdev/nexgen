import type { Route } from "next";
import { notFound } from "next/navigation";
import { createTranslator, type TranslationKey } from "@/core/i18n";
import { AppShell } from "@/core/ui/app-shell";
import { Badge } from "@/core/ui/badge";
import { ButtonLink, buttonClassName } from "@/core/ui/button";
import { Card } from "@/core/ui/card";
import { Icon } from "@/core/ui/icon";
import { CollectionControl } from "@/knowledge/components/collection-control";
import { FavoriteControl } from "@/knowledge/components/favorite-control";
import { ReadLaterControl } from "@/knowledge/components/read-later-control";
import { BrokenLinkReportControl } from "@/knowledge/components/broken-link-report-control";
import { KnowledgeAnalyticsTracker } from "@/knowledge/components/knowledge-analytics-tracker";
import { getResourceRightsCopy } from "@/knowledge/application/resource-rights-copy";
import { getKnowledgeAnalyticsCopy } from "@/knowledge/application/knowledge-analytics-copy";
import type { ResourceType } from "@/knowledge/domain/resource";
import { RecheckMembershipButton } from "@/app/access/_components/recheck-membership-button";
import { loadLibraryPageContext } from "../_context";
import { getPublishedLibraryResource } from "../_data";
import { loadUserCollectionOptions } from "../_collections-data";
import { loadUserFavoriteState } from "../_favorites-data";
import { loadUserReadLaterState } from "../_read-later-data";
import { getUserReadingProgress } from "../_reading-progress-data";

export const dynamic = "force-dynamic";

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

export default async function ResourceDetailPage({
  params
}: {
  params: Promise<{ resourceId: string }>;
}) {
  const { resourceId } = await params;
  const context = await loadLibraryPageContext();
  const t = createTranslator(context.locale);
  const rightsCopy = getResourceRightsCopy(context.locale);
  const analyticsCopy = getKnowledgeAnalyticsCopy(context.locale);
  const resource = await getPublishedLibraryResource(resourceId);

  if (!resource) notFound();

  const [progress, readLater, favorite, collections] = await Promise.all([
    resource.privatePdfPageCount
      ? getUserReadingProgress(
          context.userId,
          resource.id,
          resource.privatePdfPageCount
        )
      : Promise.resolve(null),
    loadUserReadLaterState(context.userId, resource.id),
    loadUserFavoriteState(context.userId, resource.id),
    loadUserCollectionOptions(context.userId, resource.id)
  ]);

  return (
    <AppShell
      viewer={context.viewer}
      locale={context.locale}
      activeNav="library"
      accountActions={<RecheckMembershipButton compact locale={context.locale} />}
    >
      <KnowledgeAnalyticsTracker event={{ event: "resource_open", resourceId: resource.id }} />
      <div className="nexgen-grid mx-auto min-h-[calc(100vh-4rem)] max-w-[1180px] px-4 pb-28 pt-6 md:px-7 md:pt-8 lg:pb-10">
        <ButtonLink href="/library" variant="ghost" size="sm">
          <span aria-hidden="true">←</span>
          {t("library.back")}
        </ButtonLink>

        <div className="mt-5 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(18rem,.42fr)]">
          <Card className="overflow-hidden">
            <div className="relative aspect-[16/8] overflow-hidden border-b border-[var(--border)] bg-[var(--surface-raised)] md:aspect-[16/7]">
              {resource.coverUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={resource.coverUrl}
                  alt=""
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="grid h-full place-items-center bg-[radial-gradient(circle_at_30%_20%,color-mix(in_srgb,var(--accent)_18%,transparent),transparent_42%),linear-gradient(145deg,var(--surface-raised),var(--surface))]">
                  <div className="grid h-20 w-20 place-items-center rounded-[var(--radius-lg)] border border-[color-mix(in_srgb,var(--accent)_18%,transparent)] bg-[color-mix(in_srgb,var(--accent)_8%,transparent)] text-[var(--accent)]">
                    <Icon name="book" size={32} />
                  </div>
                </div>
              )}
            </div>

            <div className="p-5 md:p-7 lg:p-8">
              <div className="flex flex-wrap gap-2">
                <Badge>{t(resourceTypeKeys[resource.type])}</Badge>
                {resource.category ? <Badge tone="info">{resource.category.name}</Badge> : null}
              </div>
              <h1 className="mt-5 text-3xl font-semibold tracking-[-.045em] md:text-4xl">
                {resource.title}
              </h1>
              {resource.originalCreator ? (
                <p className="mt-2 text-sm text-[var(--text-muted)]">
                  {t("library.byCreator", { creator: resource.originalCreator })}
                </p>
              ) : null}
              {resource.description ? (
                <p className="mt-6 max-w-3xl text-base leading-7 text-[var(--text-muted)]">
                  {resource.description}
                </p>
              ) : null}

              {resource.tags.length > 0 ? (
                <div className="mt-7 flex flex-wrap gap-2">
                  {resource.tags.map((tag) => (
                    <span
                      key={tag.slug}
                      className="rounded-full border border-[var(--border)] bg-[var(--surface-raised)] px-3 py-1.5 text-xs font-medium text-[var(--text-muted)]"
                    >
                      {tag.name}
                    </span>
                  ))}
                </div>
              ) : null}
            </div>
          </Card>

          <div className="space-y-4">
            <Card className="p-5 md:p-6">
              <p className="text-xs font-semibold uppercase tracking-[.12em] text-[var(--text-subtle)]">
                {t("library.details")}
              </p>
              <dl className="mt-4 divide-y divide-[var(--border)] text-sm">
                <DetailRow label={t("library.detail.type")} value={t(resourceTypeKeys[resource.type])} />
                <DetailRow label={t("library.detail.language")} value={resource.language.toUpperCase()} />
                <DetailRow label={t("library.detail.rights")} value={t(`resource.rights.${resource.rightsStatus}` as TranslationKey)} />
                <DetailRow label={t("library.detail.visibility")} value={t(`resource.visibility.${resource.visibility}` as TranslationKey)} />
                {resource.category ? (
                  <DetailRow label={t("library.detail.category")} value={resource.category.name} />
                ) : null}
              </dl>
            </Card>

            <Card className="p-5 md:p-6">
              <Badge tone="info">{rightsCopy.attributionTitle}</Badge>
              <p className="mt-4 text-xs leading-5 text-[var(--text-muted)]">
                {rightsCopy.attributionDescription}
              </p>
              <dl className="mt-4 divide-y divide-[var(--border)] text-sm">
                <DetailRow
                  label={rightsCopy.creator}
                  value={resource.originalCreator ?? rightsCopy.creatorUnknown}
                />
                <DetailRow
                  label={rightsCopy.rights}
                  value={t(`resource.rights.${resource.rightsStatus}` as TranslationKey)}
                />
                <DetailRow
                  label={rightsCopy.lastChecked}
                  value={formatVerifiedAt(resource.lastVerifiedAt, context.locale)}
                />
                <DetailRow
                  label={rightsCopy.source}
                  value={resource.sourceUrl ? resource.sourceUrl : rightsCopy.sourceOwned}
                />
              </dl>
              {resource.sourceUrl ? (
                <>
                  <a
                    href={resource.sourceUrl}
                    target="_blank"
                    rel="noreferrer"
                    className={buttonClassName({ variant: "secondary", className: "mt-5 w-full" })}
                  >
                    {rightsCopy.openSource}
                    <Icon name="arrow" size={15} />
                  </a>
                  <div className="mt-5 border-t border-[var(--border)] pt-5">
                    <p className="text-sm font-semibold">{analyticsCopy.reportLinkTitle}</p>
                    <p className="mt-2 text-xs leading-5 text-[var(--text-muted)]">
                      {analyticsCopy.reportLinkDescription}
                    </p>
                    <div className="mt-3">
                      <BrokenLinkReportControl
                        resourceId={resource.id}
                        labels={{
                          report: analyticsCopy.reportLink,
                          reporting: analyticsCopy.reportingLink,
                          reported: analyticsCopy.reportedLink,
                          alreadyReported: analyticsCopy.alreadyReportedLink,
                          failed: analyticsCopy.reportLinkFailed,
                          retry: analyticsCopy.retry
                        }}
                      />
                    </div>
                  </div>
                </>
              ) : null}
            </Card>

            <Card className="p-5 md:p-6">
              <Badge tone="info">{t("collection.label")}</Badge>
              <p className="mt-4 text-sm font-semibold">{t("collection.resourceTitle")}</p>
              <p className="mt-2 text-xs leading-5 text-[var(--text-muted)]">
                {t("collection.resourceDescription")}
              </p>
              <div className="mt-5">
                <CollectionControl
                  resourceId={resource.id}
                  initialCollections={collections.data}
                  initialAvailable={collections.available}
                  labels={{
                    empty: t("collection.resourceEmpty"),
                    create: t("collection.createFirst"),
                    add: t("collection.addResource"),
                    adding: t("collection.addingResource"),
                    remove: t("collection.removeResource"),
                    removing: t("collection.removingResource"),
                    manage: t("collection.manage"),
                    unavailable: t("collection.unavailable"),
                    mutationFailed: t("collection.resourceMutationFailed"),
                    retry: t("collection.retry"),
                    visibility: {
                      private: t("collection.visibility.private"),
                      unlisted: t("collection.visibility.unlisted"),
                      public: t("collection.visibility.public")
                    }
                  }}
                />
              </div>
            </Card>

            <Card className="p-5 md:p-6">
              <Badge tone="info">{t("favorite.label")}</Badge>
              <p className="mt-4 text-sm font-semibold">{t("favorite.title")}</p>
              <p className="mt-2 text-xs leading-5 text-[var(--text-muted)]">
                {t("favorite.description")}
              </p>
              <div className="mt-5">
                <FavoriteControl
                  resourceId={resource.id}
                  initialFavorited={favorite.data !== null}
                  initialAvailable={favorite.available}
                  labels={{
                    add: t("favorite.add"),
                    adding: t("favorite.adding"),
                    remove: t("favorite.remove"),
                    removing: t("favorite.removing"),
                    saved: t("favorite.saved"),
                    unavailable: t("favorite.unavailable"),
                    mutationFailed: t("favorite.mutationFailed"),
                    retry: t("favorite.retry")
                  }}
                />
              </div>
            </Card>

            <Card className="p-5 md:p-6">
              <Badge>{t("readLater.label")}</Badge>
              <p className="mt-4 text-sm font-semibold">{t("readLater.title")}</p>
              <p className="mt-2 text-xs leading-5 text-[var(--text-muted)]">
                {t("readLater.description")}
              </p>
              <div className="mt-5">
                <ReadLaterControl
                  resourceId={resource.id}
                  initialStatus={readLater.data?.status ?? null}
                  initialAvailable={readLater.available}
                  labels={{
                    save: t("readLater.save"),
                    saving: t("readLater.saving"),
                    savedTitle: t("readLater.savedTitle"),
                    statusLabel: t("readLater.statusLabel"),
                    remove: t("readLater.remove"),
                    unavailable: t("readLater.unavailable"),
                    mutationFailed: t("readLater.mutationFailed"),
                    retry: t("readLater.retry"),
                    statuses: {
                      unread: t("readLater.status.unread"),
                      reading: t("readLater.status.reading"),
                      completed: t("readLater.status.completed"),
                      archived: t("readLater.status.archived")
                    }
                  }}
                />
              </div>
            </Card>

            {resource.privatePdfPageCount ? (
              <Card className="border-[color-mix(in_srgb,var(--accent)_22%,transparent)] p-5 md:p-6">
                <Badge tone="info">{t("reader.privateAccess")}</Badge>
                <p className="mt-4 text-sm font-semibold">
                  {progress ? t("reader.continueTitle") : t("reader.availableTitle")}
                </p>
                <p className="mt-2 text-xs leading-5 text-[var(--text-muted)]">
                  {progress
                    ? t("reader.continueDescription", {
                        page: progress.currentPage,
                        total: progress.totalPages,
                        percent: progress.progressPercent
                      })
                    : t("reader.availableDescription", {
                        pages: resource.privatePdfPageCount
                      })}
                </p>
                <ButtonLink
                  href={readerHref(resource.id)}
                  variant="primary"
                  className="mt-5 w-full"
                >
                  {progress
                    ? t("reader.continue", { page: progress.currentPage })
                    : t("reader.open")}
                  <Icon name="arrow" size={15} />
                </ButtonLink>
              </Card>
            ) : null}
          </div>
        </div>
      </div>
    </AppShell>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="grid grid-cols-[7rem_1fr] gap-3 py-3 first:pt-0 last:pb-0">
      <dt className="text-[var(--text-subtle)]">{label}</dt>
      <dd className="break-words text-right font-medium text-[var(--text)]">{value}</dd>
    </div>
  );
}

function readerHref(resourceId: string): Route {
  return `/library/${resourceId}/read` as Route;
}

function formatVerifiedAt(value: string | null, locale: string): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat(locale, {
    year: "numeric",
    month: "short",
    day: "numeric"
  }).format(date);
}
