"use client";

import { useState } from "react";
import { Button } from "@/core/ui/button";

export function BrokenLinkReportControl({
  resourceId,
  labels
}: {
  resourceId: string;
  labels: {
    report: string;
    reporting: string;
    reported: string;
    alreadyReported: string;
    failed: string;
    retry: string;
  };
}) {
  const [state, setState] = useState<"idle" | "reporting" | "reported" | "already" | "failed">("idle");

  async function report() {
    setState("reporting");
    try {
      const response = await fetch(`/api/knowledge/resources/${resourceId}/broken-link-report`, {
        method: "POST",
        credentials: "same-origin"
      });
      if (!response.ok) throw new Error("BROKEN_LINK_REPORT_FAILED");
      const body = (await response.json()) as { created?: boolean };
      setState(body.created === false ? "already" : "reported");
    } catch {
      setState("failed");
    }
  }

  if (state === "reported" || state === "already") {
    return (
      <p className="text-xs leading-5 text-[var(--text-muted)]" role="status">
        {state === "reported" ? labels.reported : labels.alreadyReported}
      </p>
    );
  }

  return (
    <div className="space-y-2">
      <Button
        type="button"
        variant="ghost"
        size="sm"
        disabled={state === "reporting"}
        onClick={() => void report()}
      >
        {state === "reporting" ? labels.reporting : state === "failed" ? labels.retry : labels.report}
      </Button>
      {state === "failed" ? (
        <p className="text-xs leading-5 text-[var(--danger)]" role="alert">
          {labels.failed}
        </p>
      ) : null}
    </div>
  );
}
