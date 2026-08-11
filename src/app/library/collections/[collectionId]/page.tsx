import { notFound } from "next/navigation";
import { createTranslator, type TranslationKey } from "@/core/i18n";
import { AppShell } from "@/core/ui/app-shell";
import { Badge } from "@/core/ui/badge";
import { ButtonLink } from "@/core/ui/button";
import { Card } from "@/core/ui/card";
import { EmptyState } from "@/core/ui/empty-state";
import { ErrorState } from "@/core/ui/error-state";
import { Icon } from "@/core/ui/icon";
import { CollectionEditor } from "@/knowledge/components/collection-editor";
import { ResourceCard } from "@/knowledge/components/resource-card";
import {
  COLLECTION_VISIBILITIES,
  type CollectionVisibility
} from "@/knowledge/domain/collection";
import type { ResourceType } from "@/knowledge/domain/resource";
import { RecheckMembershipButton } from "@/app/access/_components/recheck-membership-button";
import { loadLibraryPageContext } from "../../_context";
import { loadCollectionForViewer } from "../../_collections-data";

export const dynamic = "force-dynamic";

const visibilityKeys: Record<CollectionVisibility, TranslationKey> = {
  private: "collection.visibility.private",
  unlisted: "collection.visibility.unlisted",
  public: "collection.visibility.public"
};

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

export default async function CollectionDetailPage({
  params
}: {
  params: Promise<{ collectionId: string }>;
}) {
  const { collectionId } = await params;
  const context = await loadLibraryPageContext();
  const t = createTranslator(context.locale);
  const result = await loadCollectionForViewer(context.userId, collectionId);

  if (!result.available) {
    return (
      <AppShell
        viewer={context.viewer}
        locale={context.locale}
        activeNav="library"
        accountActions={<RecheckMembershipButton compact locale={context.locale} />}
      >
        <div className="mx-auto max-w-[900px] px-4 py-10 md:px-7">
          <ErrorState
            title={t("collection.detailErrorTitle")}
            description={t("collection.detailErrorDescription")}
            action={
              <ButtonLink href="/library/collections" variant="secondary">
                {t("collection.backCollections")}
              </ButtonLink>
            }
          />
        </div>
      </AppShell>
    );
  }

  if (!result.data) notFound();
  const { collection, resources, owner } = result.data;

  return (
    <AppShell
      viewer={context.viewer}
      locale={context.locale}
      activeNav="library"
      accountActions={<RecheckMembershipButton compact locale={context.locale} />}
    >
      <div className="nexgen-grid mx-auto min-h-[calc(100vh-4rem)] max-w-[1180px] px-4 pb-28 pt-6 md:px-7 md:pt-8 lg:pb-10">
        <div className="flex flex-wrap gap-2">
          <ButtonLink href={owner ? "/library/collections" : "/library"} variant="ghost" size="sm">
            <span aria-hidden="true">←</span>
            {owner ? t("collection.backCollections") : t("collection.backLibrary")}
          </ButtonLink>
        </div>

        <div className="mt-5 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(19rem,.42fr)]">
          <div>
            <Card className="p-5 md:p-7">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone={collection.visibility === "public" ? "positive" : "info"}>
                  {t(visibilityKeys[collection.visibility])}
                </Badge>
                {owner ? <Badge>{t("collection.ownerLabel")}</Badge> : null}
              </div>
              <h1 className="mt-4 text-3xl font-semibold tracking-[-.045em] md:text-4xl">
                {collection.title}
              </h1>
              <p className="mt-3 max-w-3xl text-sm leading-6 text-[var(--text-muted)] md:text-base">
                {collection.description ?? t("collection.noDescription")}
              </p>
              <p className="mt-4 text-xs leading-5 text-[var(--text-subtle)]">
                {t(`collection.visibilityHelp.${collection.visibility}` as TranslationKey)}
              </p>
            </Card>

            <div className="mt-6 flex items-end justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[.12em] text-[var(--text-subtle)]">
                  {t("collection.resourcesEyebrow")}
                </p>
                <h2 className="mt-2 text-xl font-semibold">{t("collection.resourcesTitle")}</h2>
              </div>
              <Badge>{t("library.resultCount", { count: resources.length })}</Badge>
            </div>

            {resources.length === 0 ? (
              <div className="mt-4">
                <EmptyState
                  icon={<Icon name="book" />}
                  title={t("collection.resourcesEmptyTitle")}
                  description={
                    owner
                      ? t("collection.resourcesEmptyOwnerDescription")
                      : t("collection.resourcesEmptyViewerDescription")
                  }
                  action={
                    owner ? (
                      <ButtonLink href="/library" variant="secondary">
                        {t("collection.browseResources")}
                      </ButtonLink>
                    ) : undefined
                  }
                />
              </div>
            ) : (
              <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {resources.map((resource) => (
                  <ResourceCard
                    key={resource.id}
                    resource={resource}
                    typeLabel={t(resourceTypeKeys[resource.type])}
                    openLabel={t("library.openResource")}
                  />
                ))}
              </div>
            )}
          </div>

          <div className="space-y-4">
            <Card className="p-5 md:p-6">
              <p className="text-xs font-semibold uppercase tracking-[.12em] text-[var(--text-subtle)]">
                {t("collection.visibilityLabel")}
              </p>
              <p className="mt-3 text-sm font-semibold">{t(visibilityKeys[collection.visibility])}</p>
              <p className="mt-2 text-xs leading-5 text-[var(--text-muted)]">
                {t(`collection.visibilityHelp.${collection.visibility}` as TranslationKey)}
              </p>
            </Card>

            {owner ? (
              <Card className="p-5 md:p-6">
                <Badge tone="info">{t("collection.settingsEyebrow")}</Badge>
                <h2 className="mt-4 text-lg font-semibold">{t("collection.settingsTitle")}</h2>
                <p className="mt-2 text-xs leading-5 text-[var(--text-muted)]">
                  {t("collection.settingsDescription")}
                </p>
                <div className="mt-5">
                  <CollectionEditor
                    mode="edit"
                    collectionId={collection.id}
                    initialTitle={collection.title}
                    initialDescription={collection.description ?? ""}
                    initialVisibility={collection.visibility}
                    labels={editorLabels(t)}
                  />
                </div>
              </Card>
            ) : null}
          </div>
        </div>
      </div>
    </AppShell>
  );
}

function editorLabels(t: ReturnType<typeof createTranslator>) {
  return {
    titleLabel: t("collection.form.title"),
    titlePlaceholder: t("collection.form.titlePlaceholder"),
    descriptionLabel: t("collection.form.description"),
    descriptionPlaceholder: t("collection.form.descriptionPlaceholder"),
    visibilityLabel: t("collection.form.visibility"),
    visibility: Object.fromEntries(
      COLLECTION_VISIBILITIES.map((visibility) => [visibility, t(visibilityKeys[visibility])])
    ) as Record<CollectionVisibility, string>,
    visibilityHelp: {
      private: t("collection.visibilityHelp.private"),
      unlisted: t("collection.visibilityHelp.unlisted"),
      public: t("collection.visibilityHelp.public")
    },
    create: t("collection.create"),
    creating: t("collection.creating"),
    save: t("collection.save"),
    saving: t("collection.saving"),
    saved: t("collection.saved"),
    delete: t("collection.delete"),
    confirmDelete: t("collection.confirmDelete"),
    deleting: t("collection.deleting"),
    cancelDelete: t("collection.cancelDelete"),
    invalid: t("collection.invalid"),
    mutationFailed: t("collection.mutationFailed"),
    retry: t("collection.retry")
  };
}
