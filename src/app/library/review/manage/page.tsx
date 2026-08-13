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
import { loadSubmissionPageContext } from "../../_submission-context";
import { getKnowledgeManagementCopy } from "@/knowledge/application/knowledge-management-copy";
import {
  CategoryCreateControl,
  CategoryEditControl,
  ResourceEditControl
} from "@/knowledge/components/knowledge-management-controls";
import {
  listManagedCategories,
  listManagedResources,
  listManagedTags
} from "@/infrastructure/supabase/knowledge-management";
import {
  RESOURCE_RIGHTS_STATUSES,
  RESOURCE_TYPES,
  RESOURCE_VISIBILITIES,
  type ResourceRightsStatus,
  type ResourceType,
  type ResourceVisibility
} from "@/knowledge/domain/resource";
import type { ManagedCategory, ManagedResource, ManagedTag } from "@/knowledge/domain/knowledge-management";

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
const rightsKeys: Record<ResourceRightsStatus, TranslationKey> = {
  external: "resource.rights.external",
  owned: "resource.rights.owned",
  licensed: "resource.rights.licensed",
  public_domain: "resource.rights.public_domain",
  open_license: "resource.rights.open_license",
  permission_received: "resource.rights.permission_received"
};
const visibilityKeys: Record<ResourceVisibility, TranslationKey> = {
  public: "resource.visibility.public",
  members: "resource.visibility.members",
  reviewers: "resource.visibility.reviewers"
};

export default async function KnowledgeManagementPage() {
  const context = await loadSubmissionPageContext("knowledge.review");
  const t = createTranslator(context.locale);
  const copy = getKnowledgeManagementCopy(context.locale);
  const result = await safeManagementData(context.userId);
  const typeLabels = Object.fromEntries(RESOURCE_TYPES.map((value) => [value, t(resourceTypeKeys[value])])) as Record<ResourceType, string>;
  const rightsLabels = Object.fromEntries(RESOURCE_RIGHTS_STATUSES.map((value) => [value, t(rightsKeys[value])])) as Record<ResourceRightsStatus, string>;
  const visibilityLabels = Object.fromEntries(RESOURCE_VISIBILITIES.map((value) => [value, t(visibilityKeys[value])])) as Record<ResourceVisibility, string>;

  return (
    <AppShell
      viewer={context.viewer}
      locale={context.locale}
      activeNav="library"
      accountActions={<RecheckMembershipButton compact locale={context.locale} />}
    >
      <div className="nexgen-grid mx-auto min-h-[calc(100vh-4rem)] max-w-[1120px] px-4 pb-28 pt-6 md:px-7 md:pt-8 lg:pb-10">
        <div className="flex flex-wrap gap-2">
          <ButtonLink href="/library/review" variant="ghost" size="sm"><span aria-hidden="true">←</span>{copy.backReview}</ButtonLink>
          <ButtonLink href="/library" variant="secondary" size="sm">{t("library.back")}</ButtonLink>
        </div>
        <div className="mt-5 max-w-3xl">
          <Badge tone="warning">{copy.eyebrow}</Badge>
          <h1 className="mt-4 text-3xl font-semibold tracking-[-.045em] md:text-4xl">{copy.title}</h1>
          <p className="mt-2 text-sm leading-6 text-[var(--text-muted)] md:text-base">{copy.description}</p>
        </div>

        {!result.available ? (
          <div className="mt-6"><ErrorState title={copy.unavailableTitle} description={copy.unavailableDescription} /></div>
        ) : (
          <>
            <section className="mt-8">
              <h2 className="text-xl font-semibold">{copy.categoriesTitle}</h2>
              <p className="mt-1 text-sm text-[var(--text-muted)]">{copy.categoriesDescription}</p>
              <Card className="mt-4 p-5"><CategoryCreateControl copy={copy} /></Card>
              {result.categories.length === 0 ? (
                <div className="mt-4"><EmptyState icon={<Icon name="book" />} title={copy.noCategories} description={copy.categoriesDescription} /></div>
              ) : (
                <div className="mt-4 space-y-3">{result.categories.map((category) => <Card key={category.id} className="p-5"><CategoryEditControl category={category} copy={copy} /></Card>)}</div>
              )}
            </section>

            <section className="mt-10">
              <h2 className="text-xl font-semibold">{copy.resourcesTitle}</h2>
              <p className="mt-1 text-sm text-[var(--text-muted)]">{copy.resourcesDescription}</p>
              {result.resources.length === 0 ? (
                <div className="mt-4"><EmptyState icon={<Icon name="book" />} title={copy.noResources} description={copy.resourcesDescription} /></div>
              ) : (
                <div className="mt-4 space-y-5">
                  {result.resources.map((resource) => (
                    <Card key={resource.id} className="p-5 md:p-6">
                      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                        <h3 className="text-lg font-semibold">{resource.title}</h3>
                        <Badge tone={resource.status === "published" ? "positive" : "neutral"}>{resource.status === "published" ? copy.statusPublished : copy.statusArchived}</Badge>
                      </div>
                      <ResourceEditControl
                        resource={resource}
                        categories={result.categories}
                        tags={result.tags}
                        copy={copy}
                        typeLabels={typeLabels}
                        rightsLabels={rightsLabels}
                        visibilityLabels={visibilityLabels}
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

async function safeManagementData(actorUserId: string): Promise<{
  resources: ManagedResource[];
  categories: ManagedCategory[];
  tags: ManagedTag[];
  available: boolean;
}> {
  try {
    const [resources, categories, tags] = await Promise.all([
      listManagedResources(),
      listManagedCategories(),
      listManagedTags()
    ]);
    return { resources, categories, tags, available: true };
  } catch (error) {
    log("warn", "knowledge.management_load_failed", { actorUserId, error });
    return { resources: [], categories: [], tags: [], available: false };
  }
}
