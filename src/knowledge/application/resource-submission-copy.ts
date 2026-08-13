import type { Locale } from "@/core/i18n/locales";

const en = {
  eyebrow: "Knowledge · R1.8",
  submitTitle: "Submit a resource",
  submitDescription: "Share a useful external resource with Nexgen. Every submission enters moderator review before publication.",
  backLibrary: "Back to Library",
  reviewQueue: "Review submissions",
  mySubmissions: "Your submissions",
  pendingCount: "{count} pending",
  formTitle: "Resource details",
  type: "Type",
  title: "Title",
  titlePlaceholder: "Resource title",
  sourceUrl: "Source URL",
  sourceUrlPlaceholder: "https://example.com/resource",
  creator: "Original creator",
  creatorPlaceholder: "Author, publisher or organization",
  description: "Description",
  descriptionPlaceholder: "Why is this useful to Nexgen members?",
  coverUrl: "Cover URL",
  coverUrlPlaceholder: "Optional HTTPS image URL",
  language: "Language",
  category: "Category",
  noCategory: "No category selected",
  tags: "Tags",
  tagsHelp: "Choose any relevant tags. Hold Ctrl/Cmd to select more than one.",
  submit: "Submit for review",
  submitting: "Submitting…",
  resubmit: "Resubmit changes",
  resubmitting: "Resubmitting…",
  submitted: "Submission sent for review.",
  invalid: "Check the title, URLs, language, category and tags.",
  mutationFailed: "The submission was not saved.",
  retry: "Retry",
  emptyTitle: "No submissions yet",
  emptyDescription: "Your submitted resources and their review status will appear here.",
  unavailableTitle: "Submissions could not be loaded",
  unavailableDescription: "Submission data is temporarily unavailable. Published Library resources were not changed.",
  statusPending: "Pending review",
  statusNeedsChanges: "Needs changes",
  statusRejected: "Rejected",
  statusPublished: "Published",
  reviewNote: "Reviewer note",
  reviseTitle: "Revise and resubmit",
  reviseDescription: "Update the requested fields and send this resource back to the review queue.",
  reviewEyebrow: "Knowledge moderation",
  reviewTitle: "Resource review queue",
  reviewDescription: "Approve, reject, or request changes on member submissions. Decisions are recorded against your signed Nexgen identity.",
  reviewEmptyTitle: "Review queue is clear",
  reviewEmptyDescription: "There are no resources waiting for review.",
  reviewUnavailableTitle: "Review queue could not be loaded",
  reviewUnavailableDescription: "Pending submissions are temporarily unavailable. No review decision was recorded.",
  submittedBy: "Submitted by member",
  openSource: "Open source",
  decisionNote: "Review note",
  decisionNotePlaceholder: "Required for Reject and Needs changes",
  approve: "Approve",
  approving: "Approving…",
  needsChanges: "Needs changes",
  requestingChanges: "Requesting changes…",
  reject: "Reject",
  rejecting: "Rejecting…",
  reviewSaved: "Review decision saved.",
  reviewInvalid: "Add a review note for Reject or Needs changes.",
  reviewFailed: "The review decision was not saved.",
  rightsTitle: "Rights & attribution",
  rightsDescription: "Confirm the source and rights basis before publication. Nexgen records the verification time when you approve.",
  rightsStatus: "Rights status",
  rightsSource: "Verified source URL",
  rightsCreator: "Original creator",
  rightsCreatorHelp: "Keep this blank only when the original creator is genuinely unknown.",
  rightsVerify: "Confirm rights metadata checked",
  rightsVerified: "Rights metadata checked",
  rightsInvalid: "Choose the rights status, provide the required source URL, and confirm verification before approving.",
  rightsNotice: "Publication is blocked until a reviewer confirms the rights status, source URL where required, and verification check.",
  privacyNotice: "Pending, rejected, and needs-changes submissions are reviewer-only and never enter the published Library read model."
} as const;

export type ResourceSubmissionCopy = typeof en;

export function getResourceSubmissionCopy(locale: Locale): ResourceSubmissionCopy {
  switch (locale) {
    case "en":
      return en;
  }
}

export function interpolateSubmissionCopy(
  value: string,
  params: Record<string, string | number>
): string {
  return value.replace(/\{(\w+)\}/g, (match, key: string) =>
    Object.prototype.hasOwnProperty.call(params, key) ? String(params[key]) : match
  );
}
