"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/core/ui/button";
import { Textarea } from "@/core/ui/input";
import {
  RESOURCE_REVIEW_NOTE_MAX_LENGTH,
  type ResourceReviewDecision
} from "@/knowledge/domain/resource-submission";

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
};

export function ResourceReviewControl({
  submissionId,
  labels
}: {
  submissionId: string;
  labels: ResourceReviewLabels;
}) {
  const router = useRouter();
  const [note, setNote] = useState("");
  const [pending, setPending] = useState<ResourceReviewDecision | null>(null);
  const [lastDecision, setLastDecision] = useState<ResourceReviewDecision | null>(null);
  const [error, setError] = useState<"invalid" | "request" | null>(null);
  const [saved, setSaved] = useState(false);

  async function decide(decision: ResourceReviewDecision) {
    const normalizedNote = note.trim();
    if ((decision === "reject" || decision === "needs_changes") && !normalizedNote) {
      setError("invalid");
      setSaved(false);
      return;
    }
    setPending(decision);
    setLastDecision(decision);
    setError(null);
    setSaved(false);
    try {
      const response = await fetch(
        `/api/knowledge/reviews/${encodeURIComponent(submissionId)}`,
        {
          method: "POST",
          credentials: "same-origin",
          cache: "no-store",
          headers: { accept: "application/json", "content-type": "application/json" },
          body: JSON.stringify({ decision, note: normalizedNote || null })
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
      <label className="block">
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
          <span className="text-xs text-[var(--danger)]">{error === "invalid" ? labels.reviewInvalid : labels.reviewFailed}</span>
          {error === "request" && lastDecision ? (
            <Button type="button" variant="ghost" size="sm" disabled={pending !== null} onClick={() => void decide(lastDecision)}>{labels.retry}</Button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
