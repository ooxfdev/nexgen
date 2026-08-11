import { createTranslator, type TranslationKey } from "@/core/i18n";
import { hasPermission } from "@/core/permissions/engine";
import { AppShell } from "@/core/ui/app-shell";
import { Badge } from "@/core/ui/badge";
import { ButtonLink } from "@/core/ui/button";
import { Card } from "@/core/ui/card";
import { EmptyState } from "@/core/ui/empty-state";
import { ErrorState } from "@/core/ui/error-state";
import { Icon } from "@/core/ui/icon";
import { log } from "@/core/observability/logger";
import { RecheckMembershipButton } from "@/app/access/_components/recheck-membership-button";
import { ResourceSubmissionForm } from "@/knowledge/components/resource-submission-form";
import {
  getResourceSubmissionCopy,
  type ResourceSubmissionCopy
} from "@/knowledge/application/resource-submission-copy";
import { RESOURCE_TYPES, type ResourceStatus, type ResourceType } from "@/knowledge/domain/resource";
import {
  listOwnedResourceSubmissions,
  listResourceSubmissionTaxonomy,
  type ResourceSubmissionTaxonomy
} from "@/infrastructure/supabase/resource-submissions";
import type { ResourceSubmissionRecord } from "@/knowledge/domain/resource-submission";
import { loadSubmissionPageContext } from "../_submission-context";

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

export default async function SubmitResourcePage() {
  const context = await loadSubmissionPageContext("knowledge.submit");
  const t = createTranslator(context.locale);
  const copy = getResourceSubmissionCopy(context.locale);
  const [taxonomyResult, submissionsResult] = await Promise.all([
    safeTaxonomy(context.userId),
    safeSubmissions(context.userId)
  ]);
  const typeLabels = Object.fromEntries(
    RESOURCE_TYPES.map((type) => [type, t(resourceTypeKeys[type])])
  ) as Record<ResourceType, string>;

  return (
    <AppShell
      viewer={context.viewer}
      locale={context.locale}
      activeNav="library"
      accountActions={<RecheckMembershipButton compact locale={context.locale} />}
    >
      <div className="nexgen-grid mx-auto min-h-[calc(100vh-4rem)] max-w-[1180px] px-4 pb-28 pt-6 md:px-7 md:pt-8 lg:pb-10">
        <div className="flex flex-wrap items-center gap-2">
          <ButtonLink href="/library" variant="ghost" size="sm">
            <span aria-hidden="true">←</span>
            {copy.backLibrary}
          </ButtonLink>
          {hasPermission(context.permissions, "knowledge.review") ? (
            <ButtonLink href="/library/review" variant="secondary" size="sm">
              {copy.reviewQueue}
            </ButtonLink>
          ) : null}
        </div>

        <div className="mt-5 max-w-3xl">
          <Badge tone="info">{copy.eyebrow}</Badge>
          <h1 className="mt-4 text-3xl font-semibold tracking-[-.045em] md:text-4xl">{copy.submitTitle}</h1>
          <p className="mt-2 text-sm leading-6 text-[var(--text-muted)] md:text-base">{copy.submitDescription}</p>
        </div>

        <div className="mt-7 grid gap-6 lg:grid-cols-[minmax(0,.85fr)_minmax(22rem,.55fr)]">
          <Card className="p-5 md:p-6">
            <Badge>{copy.formTitle}</Badge>
            <p className="mt-3 text-xs leading-5 text-[var(--text-subtle)]">{copy.rightsNotice}</p>
            <div className="mt-5">
              {taxonomyResult.available ? (
                <ResourceSubmissionForm
                  mode="create"
                  taxonomy={taxonomyResult.data}
                  typeLabels={typeLabels}
                  labels={formLabels(copy)}
                />
              ) : (
                <ErrorState title={copy.unavailableTitle} description={copy.unavailableDescription} />
              )}
            </div>
          </Card>

          <div>
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-lg font-semibold">{copy.mySubmissions}</h2>
              <Badge>{submissionsResult.data.length}</Badge>
            </div>
            <p className="mt-2 text-xs leading-5 text-[var(--text-subtle)]">{copy.privacyNotice}</p>

            {!submissionsResult.available ? (
              <div className="mt-4">
                <ErrorState title={copy.unavailableTitle} description={copy.unavailableDescription} />
              </div>
            ) : submissionsResult.data.length === 0 ? (
              <div className="mt-4">
                <EmptyState icon={<Icon name="book" />} title={copy.emptyTitle} description={copy.emptyDescription} />
              </div>
            ) : (
              <div className="mt-4 space-y-4">
                {submissionsResult.data.map((submission) => (
                  <Card key={submission.id} className="p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Badge tone={statusTone(submission.status)}>{statusLabel(copy, submission.status)}</Badge>
                      <Badge>{typeLabels[submission.type]}</Badge>
                    </div>
                    <h3 className="mt-3 font-semibold">{submission.title}</h3>
                    <a href={submission.sourceUrl} target="_blank" rel="noreferrer" className="mt-2 block break-all text-xs text-[var(--accent)] underline-offset-4 hover:underline">
                      {submission.sourceUrl}
                    </a>
                    {submission.reviewNote ? (
                      <div className="mt-4 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-3">
                        <p className="text-xs font-semibold text-[var(--text-muted)]">{copy.reviewNote}</p>
                        <p className="mt-1 text-sm leading-6">{submission.reviewNote}</p>
                      </div>
                    ) : null}
                    {submission.status === "needs_changes" && taxonomyResult.available ? (
                      <div className="mt-5 border-t border-[var(--border)] pt-5">
                        <h4 className="text-sm font-semibold">{copy.reviseTitle}</h4>
                        <p className="mt-1 text-xs leading-5 text-[var(--text-subtle)]">{copy.reviseDescription}</p>
                        <div className="mt-4">
                          <ResourceSubmissionForm
                            mode="revise"
                            submissionId={submission.id}
                            taxonomy={taxonomyResult.data}
                            typeLabels={typeLabels}
                            labels={formLabels(copy)}
                            initial={submissionInput(submission)}
                          />
                        </div>
                      </div>
                    ) : null}
                  </Card>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
}

async function safeTaxonomy(userId: string): Promise<{ data: ResourceSubmissionTaxonomy; available: boolean }> {
  try {
    return { data: await listResourceSubmissionTaxonomy(), available: true };
  } catch (error) {
    log("warn", "knowledge.resource_submission_taxonomy_failed", { userId, error });
    return { data: { categories: [], tags: [] }, available: false };
  }
}

async function safeSubmissions(userId: string): Promise<{ data: ResourceSubmissionRecord[]; available: boolean }> {
  try {
    return { data: await listOwnedResourceSubmissions(userId), available: true };
  } catch (error) {
    log("warn", "knowledge.resource_submission_list_failed", { userId, error });
    return { data: [], available: false };
  }
}

function submissionInput(submission: ResourceSubmissionRecord) {
  const { type, title, description, sourceUrl, originalCreator, coverUrl, categoryId, language, tagIds } = submission;
  return { type, title, description, sourceUrl, originalCreator, coverUrl, categoryId, language, tagIds };
}

function formLabels(copy: ResourceSubmissionCopy) {
  return {
    formTitle: copy.formTitle,
    type: copy.type,
    title: copy.title,
    titlePlaceholder: copy.titlePlaceholder,
    sourceUrl: copy.sourceUrl,
    sourceUrlPlaceholder: copy.sourceUrlPlaceholder,
    creator: copy.creator,
    creatorPlaceholder: copy.creatorPlaceholder,
    description: copy.description,
    descriptionPlaceholder: copy.descriptionPlaceholder,
    coverUrl: copy.coverUrl,
    coverUrlPlaceholder: copy.coverUrlPlaceholder,
    language: copy.language,
    category: copy.category,
    noCategory: copy.noCategory,
    tags: copy.tags,
    tagsHelp: copy.tagsHelp,
    submit: copy.submit,
    submitting: copy.submitting,
    resubmit: copy.resubmit,
    resubmitting: copy.resubmitting,
    submitted: copy.submitted,
    invalid: copy.invalid,
    mutationFailed: copy.mutationFailed,
    retry: copy.retry
  };
}

function statusLabel(copy: ResourceSubmissionCopy, status: ResourceStatus) {
  if (status === "pending_review") return copy.statusPending;
  if (status === "needs_changes") return copy.statusNeedsChanges;
  if (status === "rejected") return copy.statusRejected;
  if (status === "published") return copy.statusPublished;
  return status;
}

function statusTone(status: ResourceStatus): "neutral" | "info" | "positive" | "warning" | "danger" {
  if (status === "published") return "positive";
  if (status === "needs_changes") return "warning";
  if (status === "rejected") return "danger";
  if (status === "pending_review") return "info";
  return "neutral";
}
