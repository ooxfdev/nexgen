"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/core/ui/button";
import {
  READ_LATER_STATUSES,
  isReadLaterStatus,
  type ReadLaterStatus
} from "@/knowledge/domain/read-later";

type ReadLaterLabels = {
  save: string;
  saving: string;
  savedTitle: string;
  statusLabel: string;
  remove: string;
  unavailable: string;
  mutationFailed: string;
  retry: string;
  statuses: Record<ReadLaterStatus, string>;
};

type Mutation =
  | { kind: "save" }
  | { kind: "status"; status: ReadLaterStatus }
  | { kind: "remove" };

export function ReadLaterControl({
  resourceId,
  initialStatus,
  initialAvailable,
  labels
}: {
  resourceId: string;
  initialStatus: ReadLaterStatus | null;
  initialAvailable: boolean;
  labels: ReadLaterLabels;
}) {
  const router = useRouter();
  const [status, setStatus] = useState<ReadLaterStatus | null>(initialStatus);
  const [available, setAvailable] = useState(initialAvailable);
  const [pending, setPending] = useState(false);
  const [failedMutation, setFailedMutation] = useState<Mutation | null>(null);

  async function mutate(action: Mutation) {
    setPending(true);
    setFailedMutation(null);

    try {
      const endpoint = `/api/knowledge/resources/${encodeURIComponent(resourceId)}/read-later`;
      const response = await fetch(endpoint, {
        method:
          action.kind === "save"
            ? "POST"
            : action.kind === "remove"
              ? "DELETE"
              : "PUT",
        credentials: "same-origin",
        cache: "no-store",
        headers:
          action.kind === "status"
            ? { "content-type": "application/json", accept: "application/json" }
            : { accept: "application/json" },
        body:
          action.kind === "status"
            ? JSON.stringify({ status: action.status })
            : undefined
      });

      if (!response.ok) throw new Error("READ_LATER_MUTATION_FAILED");

      if (action.kind === "remove") {
        setStatus(null);
      } else {
        const payload = (await response.json()) as { status?: unknown };
        if (!isReadLaterStatus(payload.status)) {
          throw new Error("READ_LATER_INVALID_RESPONSE");
        }
        setStatus(payload.status);
      }

      setAvailable(true);
      router.refresh();
    } catch {
      setFailedMutation(action);
    } finally {
      setPending(false);
    }
  }

  if (!available) {
    return (
      <div>
        <p className="text-xs leading-5 text-[var(--text-muted)]" role="status">
          {labels.unavailable}
        </p>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          className="mt-3"
          onClick={() => router.refresh()}
        >
          {labels.retry}
        </Button>
      </div>
    );
  }

  return (
    <div>
      {status === null ? (
        <Button
          type="button"
          variant="primary"
          className="w-full"
          disabled={pending}
          onClick={() => void mutate({ kind: "save" })}
        >
          {pending ? labels.saving : labels.save}
        </Button>
      ) : (
        <>
          <p className="text-sm font-semibold">{labels.savedTitle}</p>
          <p className="mt-1 text-xs text-[var(--text-muted)]" aria-live="polite">
            {labels.statusLabel}: {labels.statuses[status]}
          </p>
          <div
            className="mt-4 flex flex-wrap gap-2"
            role="group"
            aria-label={labels.statusLabel}
          >
            {READ_LATER_STATUSES.map((nextStatus) => (
              <Button
                key={nextStatus}
                type="button"
                variant={status === nextStatus ? "secondary" : "ghost"}
                size="sm"
                disabled={pending || status === nextStatus}
                aria-pressed={status === nextStatus}
                onClick={() =>
                  void mutate({ kind: "status", status: nextStatus })
                }
              >
                {labels.statuses[nextStatus]}
              </Button>
            ))}
          </div>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="mt-3"
            disabled={pending}
            onClick={() => void mutate({ kind: "remove" })}
          >
            {labels.remove}
          </Button>
        </>
      )}

      {failedMutation ? (
        <div className="mt-3 flex flex-wrap items-center gap-2" role="alert">
          <span className="text-xs text-[var(--danger)]">{labels.mutationFailed}</span>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={pending}
            onClick={() => void mutate(failedMutation)}
          >
            {labels.retry}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
