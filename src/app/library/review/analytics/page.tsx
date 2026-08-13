import { createTranslator } from "@/core/i18n";
import { AppShell } from "@/core/ui/app-shell";
import { Badge } from "@/core/ui/badge";
import { ButtonLink } from "@/core/ui/button";
import { Card } from "@/core/ui/card";
import { EmptyState } from "@/core/ui/empty-state";
import { ErrorState } from "@/core/ui/error-state";
import { Icon } from "@/core/ui/icon";
import { log } from "@/core/observability/logger";
import { RecheckMembershipButton } from "@/app/access/_components/recheck-membership-button";
import { loadSubmissionPageContext } from "@/app/library/_submission-context";
import {
  getKnowledgeAnalyticsCopy,
  interpolateKnowledgeAnalyticsCopy
} from "@/knowledge/application/knowledge-analytics-copy";
import { BrokenLinkReviewControl } from "@/knowledge/components/broken-link-review-control";
import {
  getKnowledgeAnalyticsSummary,
  listOpenResourceBrokenLinkReports,
  type KnowledgeAnalyticsSummary,
  type OpenBrokenLinkReport
} from "@/infrastructure/supabase/knowledge-analytics";

export const dynamic = "force-dynamic";

export default async function KnowledgeAnalyticsPage() {
  const context = await loadSubmissionPageContext("knowledge.review");
  const copy = getKnowledgeAnalyticsCopy(context.locale);
  const t = createTranslator(context.locale);
  const result = await safeAnalytics(context.userId);

  return (
    <AppShell
      viewer={context.viewer}
      locale={context.locale}
      activeNav="library"
      accountActions={<RecheckMembershipButton compact locale={context.locale} />}
    >
      <div className="nexgen-grid mx-auto min-h-[calc(100vh-4rem)] max-w-[1120px] px-4 pb-28 pt-6 md:px-7 md:pt-8 lg:pb-10">
        <div className="flex flex-wrap items-center gap-2">
          <ButtonLink href="/library/review" variant="ghost" size="sm">
            <span aria-hidden="true">←</span>
            {copy.backReview}
          </ButtonLink>
          <ButtonLink href="/library" variant="secondary" size="sm">
            {t("library.title")}
          </ButtonLink>
        </div>

        <div className="mt-5 max-w-3xl">
          <Badge tone="info">{copy.eyebrow}</Badge>
          <h1 className="mt-4 text-3xl font-semibold tracking-[-.045em] md:text-4xl">{copy.title}</h1>
          <p className="mt-2 text-sm leading-6 text-[var(--text-muted)] md:text-base">{copy.description}</p>
          <p className="mt-3 text-xs leading-5 text-[var(--text-subtle)]">{copy.privacyNotice}</p>
        </div>

        {!result.available || !result.summary ? (
          <div className="mt-6">
            <ErrorState title={copy.unavailableTitle} description={copy.unavailableDescription} />
          </div>
        ) : (
          <>
            <div className="mt-7 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <MetricCard label={copy.searches} value={result.summary.searches} locale={context.locale} />
              <MetricCard label={copy.resourceOpens} value={result.summary.resourceOpens} locale={context.locale} />
              <MetricCard label={copy.saves} value={result.summary.saves} locale={context.locale} />
              <MetricCard label={copy.completions} value={result.summary.completions} locale={context.locale} />
              <MetricCard label={copy.brokenReports} value={result.summary.brokenLinkReports} locale={context.locale} />
              <MetricCard label={copy.openBrokenReports} value={result.summary.openBrokenLinkReports} locale={context.locale} />
            </div>

            <Card className="mt-6 p-5 md:p-6">
              <h2 className="text-lg font-semibold">{copy.popularCategories}</h2>
              <p className="mt-1 text-xs leading-5 text-[var(--text-muted)]">
                {copy.popularCategoriesDescription}
              </p>
              {result.summary.popularCategories.length === 0 ? (
                <p className="mt-5 text-sm text-[var(--text-subtle)]">{copy.noCategoryActivity}</p>
              ) : (
                <div className="mt-5 space-y-3">
                  {result.summary.popularCategories.map((category, index) => (
                    <div
                      key={category.slug}
                      className="flex items-center justify-between gap-4 border-b border-[var(--border)] pb-3 last:border-0 last:pb-0"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold">
                          {index + 1}. {category.name}
                        </p>
                        <p className="text-xs text-[var(--text-subtle)]">{category.slug}</p>
                      </div>
                      <Badge>{new Intl.NumberFormat(context.locale).format(category.interactions)}</Badge>
                    </div>
                  ))}
                </div>
              )}
            </Card>

            <div className="mt-6 flex items-end justify-between gap-4">
              <div>
                <h2 className="text-lg font-semibold">{copy.brokenQueue}</h2>
                <p className="mt-1 text-xs leading-5 text-[var(--text-muted)]">{copy.brokenQueueDescription}</p>
              </div>
              <Badge tone={result.reports.length > 0 ? "warning" : "neutral"}>
                {new Intl.NumberFormat(context.locale).format(result.summary.openBrokenLinkReports)}
              </Badge>
            </div>

            {result.reports.length === 0 ? (
              <div className="mt-4">
                <EmptyState
                  icon={<Icon name="book" />}
                  title={copy.brokenQueueEmpty}
                  description={copy.brokenQueueDescription}
                />
              </div>
            ) : (
              <div className="mt-4 space-y-4">
                {result.reports.map((report) => (
                  <Card key={report.resourceId} className="p-5 md:p-6">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge tone="warning">
                            {interpolateKnowledgeAnalyticsCopy(copy.reportCount, { count: report.reportCount })}
                          </Badge>
                        </div>
                        <h3 className="mt-3 text-lg font-semibold">{report.title}</h3>
                        <a
                          href={report.sourceUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="mt-2 block break-all text-xs text-[var(--accent)] underline-offset-4 hover:underline"
                        >
                          {copy.openSource}
                        </a>
                      </div>
                      <dl className="shrink-0 text-xs text-[var(--text-subtle)] sm:text-right">
                        <div>
                          <dt>{copy.firstReported}</dt>
                          <dd className="font-medium text-[var(--text-muted)]">{formatDate(report.firstReportedAt, context.locale)}</dd>
                        </div>
                        <div className="mt-2">
                          <dt>{copy.lastReported}</dt>
                          <dd className="font-medium text-[var(--text-muted)]">{formatDate(report.lastReportedAt, context.locale)}</dd>
                        </div>
                      </dl>
                    </div>
                    <div className="mt-5 border-t border-[var(--border)] pt-5">
                      <BrokenLinkReviewControl
                        resourceId={report.resourceId}
                        labels={{
                          resolve: copy.resolve,
                          resolving: copy.resolving,
                          dismiss: copy.dismiss,
                          dismissing: copy.dismissing,
                          note: copy.reviewNote,
                          notePlaceholder: copy.reviewNotePlaceholder,
                          saved: copy.reviewSaved,
                          failed: copy.reviewFailed
                        }}
                      />
                    </div>
                  </Card>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </AppShell>
  );
}

function MetricCard({ label, value, locale }: { label: string; value: number; locale: string }) {
  return (
    <Card className="p-5">
      <p className="text-xs font-semibold uppercase tracking-[.1em] text-[var(--text-subtle)]">{label}</p>
      <p className="mt-3 text-3xl font-semibold tracking-[-.04em]">{new Intl.NumberFormat(locale).format(value)}</p>
    </Card>
  );
}

async function safeAnalytics(reviewerUserId: string): Promise<{
  summary: KnowledgeAnalyticsSummary | null;
  reports: OpenBrokenLinkReport[];
  available: boolean;
}> {
  try {
    const [summary, reports] = await Promise.all([
      getKnowledgeAnalyticsSummary(30),
      listOpenResourceBrokenLinkReports(50)
    ]);
    return { summary, reports, available: true };
  } catch (error) {
    log("warn", "knowledge.analytics_read_failed", { reviewerUserId, error });
    return { summary: null, reports: [], available: false };
  }
}

function formatDate(value: string, locale: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat(locale, {
    year: "numeric",
    month: "short",
    day: "numeric"
  }).format(date);
}
