"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/core/ui/button";
import { Input, Textarea } from "@/core/ui/input";
import {
  RESOURCE_REVIEW_NOTE_MAX_LENGTH,
  type ResourceReviewDecision
} from "@/knowledge/domain/resource-submission";
import {
  RESOURCE_RIGHTS_CREATOR_MAX_LENGTH,
  rightsStatusNeedsExternalSource
} from "@/knowledge/domain/resource-rights";
import {
  RESOURCE_RIGHTS_STATUSES,
  type ResourceRightsStatus
} from "@/knowledge/domain/resource";

export type ResourceReviewLabels = {
  decisionNote: string;
  decisionNotePlaceholder: string;
  approve: string;
  approving: string;
  needsChanges: string;
  requestingChanges: string;
  reject: string;
  rejecting: string;
  reviewSaved: string;
  reviewInvalid: string;
  reviewFailed: string;
  retry: string;
  rightsTitle: string;
  rightsDescription: string;
  rightsStatus: string;
  sourceUrl: string;
  originalCreator: string;
  originalCreatorHelp: string;
  verificationRequired: string;
  verificationConfirmed: string;
  rightsInvalid: string;
  rightsStatuses: Record<ResourceRightsStatus, string>;
};

export function ResourceReviewControl({
  submissionId,
  initialRightsStatus,
  initialSourceUrl,
  initialOriginalCreator,
  labels
}: {
  submissionId: string;
  initialRightsStatus: ResourceRightsStatus;
  initialSourceUrl: string;
  initialOriginalCreator: string | null;
  labels: ResourceReviewLabels;
}) {
  const router = useRouter();
  const [note, setNote] = useState("");
  const [rightsStatus, setRightsStatus] = useState<ResourceRightsStatus>(initialRightsStatus);
  const [sourceUrl, setSourceUrl] = useState(initialSourceUrl);
  const [originalCreator, setOriginalCreator] = useState(initialOriginalCreator ?? "");
  const [rightsVerified, setRightsVerified] = useState(false);
  const [pending, setPending] = useState<ResourceReviewDecision | null>(null);
  const [lastDecision, setLastDecision] = useState<ResourceReviewDecision | null>(null);
  const [error, setError] = useState<"invalid" | "rights" | "request" | null>(null);
  const [saved, setSaved] = useState(false);

  async function decide(decision: ResourceReviewDecision) {
    const normalizedNote = note.trim();
    const normalizedSourceUrl = sourceUrl.trim();
    const normalizedCreator = originalCreator.trim();
    if ((decision === "reject" || decision === "needs_changes") && !normalizedNote) {
      setError("invalid");
      setSaved(false);
      return;
    }
    if (
      decision === "approve" &&
      (!rightsVerified || (rightsStatusNeedsExternalSource(rightsStatus) && !normalizedSourceUrl))
    ) {
      setError("rights");
      setSaved(false);
      return;
    }

    setPending(decision);
    setLastDecision(decision);
    setError(null);
    setSaved(false);
    try {
      const reviewBody: Record<string, unknown> = {
        decision,
        note: normalizedNote || null
      };
      if (decision === "approve") {
        Object.assign(reviewBody, {
          rightsStatus,
          sourceUrl: normalizedSourceUrl || null,
          originalCreator: normalizedCreator || null,
          rightsVerified
        });
      }

      const response = await fetch(
        `/api/knowledge/reviews/${encodeURIComponent(submissionId)}`,
        {
          method: "POST",
          credentials: "same-origin",
          cache: "no-store",
          headers: { accept: "application/json", "content-type": "application/json" },
          body: JSON.stringify(reviewBody)
        }
      );
      if (!response.ok) throw new Error("RESOURCE_REVIEW_SAVE_FAILED");
      setSaved(true);
      router.refresh();
    } catch {
      setError("request");
    } finally {
      setPending(null);
    }
  }

  return (
    <div>
      <div className="rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface-raised)] p-4">
        <p className="text-sm font-semibold">{labels.rightsTitle}</p>
        <p className="mt-1 text-xs leading-5 text-[var(--text-muted)]">{labels.rightsDescription}</p>

        <div className="mt-4">
          <p className="text-xs font-semibold text-[var(--text-muted)]">{labels.rightsStatus}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {RESOURCE_RIGHTS_STATUSES.map((status) => (
              <Button
                key={status}
                type="button"
                size="sm"
                variant={rightsStatus === status ? "primary" : "secondary"}
                aria-pressed={rightsStatus === status}
                disabled={pending !== null}
                onClick={() => {
                  setRightsStatus(status);
                  setRightsVerified(false);
                }}
              >
                {labels.rightsStatuses[status]}
              </Button>
            ))}
          </div>
        </div>

        <label className="mt-4 block">
          <span className="mb-1.5 block text-xs font-semibold text-[var(--text-muted)]">{labels.sourceUrl}</span>
          <Input
            type="url"
            value={sourceUrl}
            disabled={pending !== null}
            required={rightsStatusNeedsExternalSource(rightsStatus)}
            onChange={(event) => {
              setSourceUrl(event.target.value);
              setRightsVerified(false);
            }}
          />
        </label>

        <label className="mt-4 block">
          <span className="mb-1.5 block text-xs font-semibold text-[var(--text-muted)]">{labels.originalCreator}</span>
          <Input
            value={originalCreator}
            maxLength={RESOURCE_RIGHTS_CREATOR_MAX_LENGTH}
            disabled={pending !== null}
            onChange={(event) => {
              setOriginalCreator(event.target.value);
              setRightsVerified(false);
            }}
          />
          <span className="mt-1.5 block text-xs text-[var(--text-subtle)]">{labels.originalCreatorHelp}</span>
        </label>

        <Button
          type="button"
          size="sm"
          variant={rightsVerified ? "primary" : "secondary"}
          aria-pressed={rightsVerified}
          disabled={pending !== null}
          className="mt-4"
          onClick={() => setRightsVerified((value) => !value)}
        >
          {rightsVerified ? labels.verificationConfirmed : labels.verificationRequired}
        </Button>
      </div>

      <label className="mt-5 block">
        <span className="mb-1.5 block text-xs font-semibold text-[var(--text-muted)]">{labels.decisionNote}</span>
        <Textarea
          value={note}
          maxLength={RESOURCE_REVIEW_NOTE_MAX_LENGTH}
          disabled={pending !== null}
          onChange={(event) => setNote(event.target.value)}
          placeholder={labels.decisionNotePlaceholder}
        />
      </label>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button type="button" variant="primary" disabled={pending !== null} onClick={() => void decide("approve")}>
          {pending === "approve" ? labels.approving : labels.approve}
        </Button>
        <Button type="button" variant="secondary" disabled={pending !== null} onClick={() => void decide("needs_changes")}>
          {pending === "needs_changes" ? labels.requestingChanges : labels.needsChanges}
        </Button>
        <Button type="button" variant="danger" disabled={pending !== null} onClick={() => void decide("reject")}>
          {pending === "reject" ? labels.rejecting : labels.reject}
        </Button>
      </div>
      {saved ? <p className="mt-3 text-xs text-[var(--success)]" role="status">{labels.reviewSaved}</p> : null}
      {error ? (
        <div className="mt-3 flex flex-wrap items-center gap-2" role="alert">
          <span className="text-xs text-[var(--danger)]">
            {error === "invalid"
              ? labels.reviewInvalid
              : error === "rights"
                ? labels.rightsInvalid
                : labels.reviewFailed}
          </span>
          {error === "request" && lastDecision ? (
            <Button type="button" variant="ghost" size="sm" disabled={pending !== null} onClick={() => void decide(lastDecision)}>{labels.retry}</Button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
