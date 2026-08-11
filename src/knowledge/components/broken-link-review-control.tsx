"use client";

import { useState } from "react";
import { Button } from "@/core/ui/button";
import { Textarea } from "@/core/ui/input";

export function BrokenLinkReviewControl({
  resourceId,
  labels
}: {
  resourceId: string;
  labels: {
    resolve: string;
    resolving: string;
    dismiss: string;
    dismissing: string;
    note: string;
    notePlaceholder: string;
    saved: string;
    failed: string;
  };
}) {
  const [note, setNote] = useState("");
  const [state, setState] = useState<"idle" | "resolved" | "dismissed" | "failed" | "resolving" | "dismissing">("idle");

  async function decide(decision: "resolved" | "dismissed") {
    setState(decision === "resolved" ? "resolving" : "dismissing");
    try {
      const response = await fetch(`/api/knowledge/resources/${resourceId}/broken-link-report`, {
        method: "PUT",
        credentials: "same-origin",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ decision, note })
      });
      if (!response.ok) throw new Error("BROKEN_LINK_REVIEW_FAILED");
      setState(decision);
    } catch {
      setState("failed");
    }
  }

  if (state === "resolved" || state === "dismissed") {
    return (
      <p className="text-xs leading-5 text-[var(--text-muted)]" role="status">
        {labels.saved}
      </p>
    );
  }

  const busy = state === "resolving" || state === "dismissing";
  return (
    <div className="space-y-3">
      <label className="block text-xs font-semibold text-[var(--text-muted)]">
        <span>{labels.note}</span>
        <Textarea
          value={note}
          onChange={(event) => setNote(event.target.value)}
          placeholder={labels.notePlaceholder}
          maxLength={2000}
          disabled={busy}
          className="mt-2"
        />
      </label>
      <div className="flex flex-wrap gap-2">
        <Button type="button" size="sm" disabled={busy} onClick={() => void decide("resolved")}>
          {state === "resolving" ? labels.resolving : labels.resolve}
        </Button>
        <Button type="button" size="sm" variant="secondary" disabled={busy} onClick={() => void decide("dismissed")}>
          {state === "dismissing" ? labels.dismissing : labels.dismiss}
        </Button>
      </div>
      {state === "failed" ? (
        <p className="text-xs leading-5 text-[var(--danger)]" role="alert">
          {labels.failed}
        </p>
      ) : null}
    </div>
  );
}
