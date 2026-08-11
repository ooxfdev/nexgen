import { createTranslator, type TranslationKey } from "@/core/i18n";
import { AppShell } from "@/core/ui/app-shell";
import { Badge } from "@/core/ui/badge";
import { ButtonLink } from "@/core/ui/button";
import { Card } from "@/core/ui/card";
import { EmptyState } from "@/core/ui/empty-state";
import { ErrorState } from "@/core/ui/error-state";
import { Icon } from "@/core/ui/icon";
import { log } from "@/core/observability/logger";
import { RecheckMembershipButton } from "@/app/access/_components/recheck-membership-button";
import { getResourceManagementCopy } from "@/knowledge/application/resource-management-copy";
import {
  CategoryCreateControl,
  CategoryManagementEditor,
  ResourceManagementEditor
} from "@/knowledge/components/resource-management-controls";
import {
  RESOURCE_RIGHTS_STATUSES,
  RESOURCE_TYPES,
  type ResourceRightsStatus,
  type ResourceType
} from "@/knowledge/domain/resource";
import {
  listManagedCategories,
  listManagedPublishedResources,
  listManagedTags
} from "@/infrastructure/supabase/resource-management";
import { loadSubmissionPageContext } from "../_submission-context";

export const dynamic = "force-dynamic";

const typeKeys: Record<ResourceType, TranslationKey> = {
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

export default async function LibraryManagePage() {
  const context = await loadSubmissionPageContext("admin.system");
  const copy = getResourceManagementCopy(context.locale);
  const t = createTranslator(context.locale);
  const result = await safeCatalog(context.userId);
  const typeLabels = Object.fromEntries(
    RESOURCE_TYPES.map((type) => [type, t(typeKeys[type])])
  ) as Record<ResourceType, string>;
  const rightsLabels = Object.fromEntries(
    RESOURCE_RIGHTS_STATUSES.map((status) => [
      status,
      t(`resource.rights.${status}` as TranslationKey)
    ])
  ) as Record<ResourceRightsStatus, string>;

  return (
    <AppShell
      viewer={context.viewer}
      locale={context.locale}
      activeNav="library"
      accountActions={<RecheckMembershipButton compact locale={context.locale} />}
    >
      <div className="nexgen-grid mx-auto min-h-[calc(100vh-4rem)] max-w-[1180px] px-4 pb-28 pt-6 md:px-7 md:pt-8 lg:pb-10">
        <div className="flex flex-wrap items-center gap-2">
          <ButtonLink href="/library/review" variant="ghost" size="sm">
            <span aria-hidden="true">←</span>
            {copy.backReview}
          </ButtonLink>
          <ButtonLink href="/library" variant="secondary" size="sm">{copy.backLibrary}</ButtonLink>
        </div>

        <div className="mt-5 max-w-3xl">
          <Badge tone="info">{copy.eyebrow}</Badge>
          <h1 className="mt-4 text-3xl font-semibold tracking-[-.045em] md:text-4xl">{copy.title}</h1>
          <p className="mt-2 text-sm leading-6 text-[var(--text-muted)] md:text-base">{copy.description}</p>
          <p className="mt-3 text-xs leading-5 text-[var(--text-subtle)]">{copy.privacyNotice}</p>
        </div>

        {!result.available ? (
          <div className="mt-7">
            <ErrorState title={copy.loadingUnavailableTitle} description={copy.loadingUnavailableDescription} />
          </div>
        ) : (
          <>
            <section className="mt-8" aria-labelledby="catalog-categories">
              <div className="max-w-3xl">
                <h2 id="catalog-categories" className="text-2xl font-semibold tracking-[-.03em]">{copy.categoriesTitle}</h2>
                <p className="mt-1 text-sm leading-6 text-[var(--text-muted)]">{copy.categoriesDescription}</p>
              </div>
              <div className="mt-5 grid gap-4 lg:grid-cols-2">
                <CategoryCreateControl copy={copy} />
                {result.categories.map((category) => (
                  <CategoryManagementEditor key={category.id} category={category} copy={copy} />
                ))}
              </div>
            </section>

            <section className="mt-10" aria-labelledby="catalog-resources">
              <div className="max-w-3xl">
                <h2 id="catalog-resources" className="text-2xl font-semibold tracking-[-.03em]">{copy.resourcesTitle}</h2>
                <p className="mt-1 text-sm leading-6 text-[var(--text-muted)]">{copy.resourcesDescription}</p>
              </div>
              {result.resources.length === 0 ? (
                <div className="mt-5">
                  <EmptyState
                    icon={<Icon name="book" />}
                    title={copy.resourcesEmpty}
                    description={copy.resourcesEmptyDescription}
                  />
                </div>
              ) : (
                <div className="mt-5 space-y-5">
                  {result.resources.map((resource) => (
                    <Card key={resource.id} className="p-5 md:p-6">
                      <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
                        <strong className="text-lg">{resource.title}</strong>
                        <Badge>{typeLabels[resource.type]}</Badge>
                      </div>
                      <ResourceManagementEditor
                        resource={resource}
                        categories={result.categories}
                        tags={result.tags}
                        copy={copy}
                        typeLabels={typeLabels}
                        rightsLabels={rightsLabels}
                      />
                    </Card>
                  ))}
                </div>
              )}
            </section>
          </>
        )}
      </div>
    </AppShell>
  );
}

async function safeCatalog(adminUserId: string) {
  try {
    const [resources, categories, tags] = await Promise.all([
      listManagedPublishedResources(),
      listManagedCategories(),
      listManagedTags()
    ]);
    return { available: true as const, resources, categories, tags };
  } catch (error) {
    log("warn", "knowledge.catalog_management_load_failed", { adminUserId, error });
    return { available: false as const, resources: [], categories: [], tags: [] };
  }
}
