import type { Locale } from "@/core/i18n/locales";

const en = {
  nav: "Knowledge analytics",
  eyebrow: "Knowledge analytics",
  title: "Knowledge health & engagement",
  description: "Aggregate Knowledge activity for the last 30 days. Search text and member identities are not exposed in this view.",
  privacyNotice: "Search telemetry records whether a query was present, not the query text. Category popularity is based on resource opens, saves, and completions.",
  searches: "Searches",
  resourceOpens: "Resource opens",
  saves: "Saves",
  completions: "Completions",
  brokenReports: "Broken-link reports",
  openBrokenReports: "Open reports",
  popularCategories: "Popular categories",
  popularCategoriesDescription: "Ranked by resource opens, saves, and completions in the current window.",
  noCategoryActivity: "No category activity yet.",
  brokenQueue: "Broken-link queue",
  brokenQueueDescription: "Open reports are grouped by resource. Reporter identity is not shown.",
  brokenQueueEmpty: "No open broken-link reports.",
  reportCount: "{count} report(s)",
  firstReported: "First reported",
  lastReported: "Latest report",
  openSource: "Open source",
  resolve: "Mark resolved",
  resolving: "Resolving…",
  dismiss: "Dismiss",
  dismissing: "Dismissing…",
  reviewNote: "Resolution note (optional)",
  reviewNotePlaceholder: "What was checked or changed?",
  reviewSaved: "Broken-link reports updated.",
  reviewFailed: "Could not update the broken-link reports.",
  unavailableTitle: "Knowledge analytics unavailable",
  unavailableDescription: "The analytics read model could not be loaded. Try again later.",
  backReview: "Review submissions",
  reportLinkTitle: "Source link issue",
  reportLinkDescription: "If the original source no longer opens or points to the wrong content, report it for review.",
  reportLink: "Report broken link",
  reportingLink: "Reporting…",
  reportedLink: "Reported for review",
  alreadyReportedLink: "You already reported this source. It remains in the review queue.",
  reportLinkFailed: "Could not submit the report. Please try again.",
  retry: "Retry"
} as const;

export type KnowledgeAnalyticsCopy = typeof en;

export function getKnowledgeAnalyticsCopy(locale: Locale): KnowledgeAnalyticsCopy {
  switch (locale) {
    case "en":
      return en;
  }
}

export function interpolateKnowledgeAnalyticsCopy(
  template: string,
  values: Record<string, string | number>
) {
  return Object.entries(values).reduce(
    (value, [key, replacement]) => value.replaceAll(`{${key}}`, String(replacement)),
    template
  );
}
