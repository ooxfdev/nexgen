import type { Route } from "next";
import { createTranslator, type TranslationKey } from "@/core/i18n";
import { AppShell } from "@/core/ui/app-shell";
import { Badge } from "@/core/ui/badge";
import { ButtonLink } from "@/core/ui/button";
import { Card } from "@/core/ui/card";
import { EmptyState } from "@/core/ui/empty-state";
import { ErrorState } from "@/core/ui/error-state";
import { Icon } from "@/core/ui/icon";
import { CollectionEditor } from "@/knowledge/components/collection-editor";
import {
  COLLECTION_VISIBILITIES,
  type CollectionVisibility
} from "@/knowledge/domain/collection";
import { RecheckMembershipButton } from "@/app/access/_components/recheck-membership-button";
import { loadLibraryPageContext } from "../_context";
import { loadUserCollections } from "../_collections-data";

export const dynamic = "force-dynamic";

const visibilityKeys: Record<CollectionVisibility, TranslationKey> = {
  private: "collection.visibility.private",
  unlisted: "collection.visibility.unlisted",
  public: "collection.visibility.public"
};

export default async function CollectionsPage() {
  const context = await loadLibraryPageContext();
  const t = createTranslator(context.locale);
  const collections = await loadUserCollections(context.userId);

  return (
    <AppShell
      viewer={context.viewer}
      locale={context.locale}
      activeNav="library"
      accountActions={<RecheckMembershipButton compact locale={context.locale} />}
    >
      <div className="nexgen-grid mx-auto min-h-[calc(100vh-4rem)] max-w-[1180px] px-4 pb-28 pt-6 md:px-7 md:pt-8 lg:pb-10">
        <ButtonLink href="/library" variant="ghost" size="sm">
          <span aria-hidden="true">←</span>
          {t("collection.backLibrary")}
        </ButtonLink>

        <div className="mt-5 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div className="max-w-3xl">
            <Badge tone="info">{t("collection.eyebrow")}</Badge>
            <h1 className="mt-4 text-3xl font-semibold tracking-[-.045em] md:text-4xl">
              {t("collection.title")}
            </h1>
            <p className="mt-2 text-sm leading-6 text-[var(--text-muted)] md:text-base">
              {t("collection.description")}
            </p>
          </div>
          <Badge>{t("collection.count", { count: collections.data.length })}</Badge>
        </div>

        <div className="mt-7 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(20rem,.46fr)]">
          <div>
            {!collections.available ? (
              <ErrorState
                title={t("collection.errorTitle")}
                description={t("collection.errorDescription")}
                action={
                  <ButtonLink href="/library/collections" variant="secondary">
                    {t("collection.retry")}
                  </ButtonLink>
                }
              />
            ) : collections.data.length === 0 ? (
              <EmptyState
                icon={<Icon name="book" />}
                title={t("collection.emptyTitle")}
                description={t("collection.emptyDescription")}
              />
            ) : (
              <div className="grid gap-4 sm:grid-cols-2">
                {collections.data.map((collection) => (
                  <Card key={collection.id} className="flex min-h-48 flex-col p-5">
                    <div className="flex items-start justify-between gap-3">
                      <Badge tone={collection.visibility === "public" ? "positive" : "info"}>
                        {t(visibilityKeys[collection.visibility])}
                      </Badge>
                    </div>
                    <h2 className="mt-4 text-lg font-semibold tracking-[-.02em]">
                      {collection.title}
                    </h2>
                    <p className="mt-2 line-clamp-3 flex-1 text-sm leading-6 text-[var(--text-muted)]">
                      {collection.description ?? t("collection.noDescription")}
                    </p>
                    <ButtonLink
                      href={collectionHref(collection.id)}
                      variant="secondary"
                      size="sm"
                      className="mt-5 self-start"
                    >
                      {t("collection.open")}
                      <Icon name="arrow" size={14} />
                    </ButtonLink>
                  </Card>
                ))}
              </div>
            )}
          </div>

          <Card className="h-fit p-5 md:p-6">
            <Badge>{t("collection.createEyebrow")}</Badge>
            <h2 className="mt-4 text-lg font-semibold">{t("collection.createTitle")}</h2>
            <p className="mt-2 text-xs leading-5 text-[var(--text-muted)]">
              {t("collection.createDescription")}
            </p>
            <div className="mt-5">
              <CollectionEditor
                mode="create"
                labels={editorLabels(t)}
              />
            </div>
          </Card>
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

function collectionHref(collectionId: string): Route {
  return `/library/collections/${collectionId}` as Route;
}
