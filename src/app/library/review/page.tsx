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
import { ResourceReviewControl } from "@/knowledge/components/resource-review-control";
import {
  getResourceSubmissionCopy,
  interpolateSubmissionCopy
} from "@/knowledge/application/resource-submission-copy";
import { getKnowledgeAnalyticsCopy } from "@/knowledge/application/knowledge-analytics-copy";
import { getResourceManagementCopy } from "@/knowledge/application/resource-management-copy";
import {
  RESOURCE_RIGHTS_STATUSES,
  type ResourceRightsStatus,
  type ResourceType
} from "@/knowledge/domain/resource";
import {
  listPendingResourceSubmissions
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

export default async function ResourceReviewPage() {
  const context = await loadSubmissionPageContext("knowledge.review");
  const t = createTranslator(context.locale);
  const copy = getResourceSubmissionCopy(context.locale);
  const analyticsCopy = getKnowledgeAnalyticsCopy(context.locale);
  const managementCopy = getResourceManagementCopy(context.locale);
  const result = await safeQueue(context.userId);
  const rightsStatuses = Object.fromEntries(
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
      <div className="nexgen-grid mx-auto min-h-[calc(100vh-4rem)] max-w-[1120px] px-4 pb-28 pt-6 md:px-7 md:pt-8 lg:pb-10">
        <div className="flex flex-wrap items-center gap-2">
          <ButtonLink href="/library/submit" variant="ghost" size="sm">
            <span aria-hidden="true">←</span>
            {copy.mySubmissions}
          </ButtonLink>
          <ButtonLink href="/library" variant="secondary" size="sm">{copy.backLibrary}</ButtonLink>
          <ButtonLink href="/library/review/analytics" variant="secondary" size="sm">
            {analyticsCopy.nav}
          </ButtonLink>
          {hasPermission(context.permissions, "admin.system") ? (
            <ButtonLink href="/library/manage" variant="secondary" size="sm">
              {managementCopy.title}
            </ButtonLink>
          ) : null}
        </div>

        <div className="mt-5 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-3xl">
            <Badge tone="warning">{copy.reviewEyebrow}</Badge>
            <h1 className="mt-4 text-3xl font-semibold tracking-[-.045em] md:text-4xl">{copy.reviewTitle}</h1>
            <p className="mt-2 text-sm leading-6 text-[var(--text-muted)] md:text-base">{copy.reviewDescription}</p>
          </div>
          <Badge>{interpolateSubmissionCopy(copy.pendingCount, { count: result.data.length })}</Badge>
        </div>

        <p className="mt-5 text-xs leading-5 text-[var(--text-subtle)]">{copy.rightsNotice}</p>
        <p className="mt-2 text-xs leading-5 text-[var(--text-subtle)]">{copy.privacyNotice}</p>

        {!result.available ? (
          <div className="mt-6">
            <ErrorState title={copy.reviewUnavailableTitle} description={copy.reviewUnavailableDescription} />
          </div>
        ) : result.data.length === 0 ? (
          <div className="mt-6">
            <EmptyState icon={<Icon name="book" />} title={copy.reviewEmptyTitle} description={copy.reviewEmptyDescription} />
          </div>
        ) : (
          <div className="mt-6 space-y-5">
            {result.data.map((submission) => (
              <Card key={submission.id} className="p-5 md:p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Badge tone="info">{copy.statusPending}</Badge>
                  <Badge>{t(resourceTypeKeys[submission.type])}</Badge>
                </div>
                <h2 className="mt-4 text-xl font-semibold tracking-[-.02em]">{submission.title}</h2>
                {submission.originalCreator ? (
                  <p className="mt-1 text-sm text-[var(--text-muted)]">{submission.originalCreator}</p>
                ) : null}
                {submission.description ? (
                  <p className="mt-3 text-sm leading-6 text-[var(--text-muted)]">{submission.description}</p>
                ) : null}
                <div className="mt-4 flex flex-wrap items-center gap-3 text-xs text-[var(--text-subtle)]">
                  <span>{copy.submittedBy}</span>
                  <a href={submission.sourceUrl} target="_blank" rel="noreferrer" className="text-[var(--accent)] underline-offset-4 hover:underline">{copy.openSource}</a>
                </div>
                <div className="mt-5 border-t border-[var(--border)] pt-5">
                  <ResourceReviewControl
                    submissionId={submission.id}
                    initialRightsStatus={submission.rightsStatus}
                    initialSourceUrl={submission.sourceUrl}
                    initialOriginalCreator={submission.originalCreator}
                    labels={{
                      decisionNote: copy.decisionNote,
                      decisionNotePlaceholder: copy.decisionNotePlaceholder,
                      approve: copy.approve,
                      approving: copy.approving,
                      needsChanges: copy.needsChanges,
                      requestingChanges: copy.requestingChanges,
                      reject: copy.reject,
                      rejecting: copy.rejecting,
                      reviewSaved: copy.reviewSaved,
                      reviewInvalid: copy.reviewInvalid,
                      reviewFailed: copy.reviewFailed,
                      retry: copy.retry,
                      rightsTitle: copy.rightsTitle,
                      rightsDescription: copy.rightsDescription,
                      rightsStatus: copy.rightsStatus,
                      sourceUrl: copy.rightsSource,
                      originalCreator: copy.rightsCreator,
                      originalCreatorHelp: copy.rightsCreatorHelp,
                      verificationRequired: copy.rightsVerify,
                      verificationConfirmed: copy.rightsVerified,
                      rightsInvalid: copy.rightsInvalid,
                      rightsStatuses
                    }}
                  />
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}

async function safeQueue(reviewerUserId: string): Promise<{
  data: ResourceSubmissionRecord[];
  available: boolean;
}> {
  try {
    return { data: await listPendingResourceSubmissions(), available: true };
  } catch (error) {
    log("warn", "knowledge.resource_review_queue_failed", { reviewerUserId, error });
    return { data: [], available: false };
  }
}
