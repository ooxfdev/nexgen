"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, ButtonLink } from "@/core/ui/button";
import type { CollectionVisibility } from "@/knowledge/domain/collection";

export type CollectionControlItem = {
  id: string;
  title: string;
  visibility: CollectionVisibility;
  included: boolean;
};

export type CollectionControlLabels = {
  empty: string;
  create: string;
  add: string;
  adding: string;
  remove: string;
  removing: string;
  manage: string;
  unavailable: string;
  mutationFailed: string;
  retry: string;
  visibility: Record<CollectionVisibility, string>;
};

type CollectionMutation = {
  collectionId: string;
  action: "add" | "remove";
};

export function CollectionControl({
  resourceId,
  initialCollections,
  initialAvailable,
  labels
}: {
  resourceId: string;
  initialCollections: CollectionControlItem[];
  initialAvailable: boolean;
  labels: CollectionControlLabels;
}) {
  const router = useRouter();
  const [collections, setCollections] = useState(initialCollections);
  const [available, setAvailable] = useState(initialAvailable);
  const [pendingCollectionId, setPendingCollectionId] = useState<string | null>(null);
  const [failedMutation, setFailedMutation] = useState<CollectionMutation | null>(null);

  async function mutate(collectionId: string, action: CollectionMutation["action"]) {
    setPendingCollectionId(collectionId);
    setFailedMutation(null);

    try {
      const response = await fetch(
        `/api/knowledge/collections/${encodeURIComponent(collectionId)}/resources/${encodeURIComponent(resourceId)}`,
        {
          method: action === "add" ? "POST" : "DELETE",
          credentials: "same-origin",
          cache: "no-store",
          headers: { accept: "application/json" }
        }
      );
      if (!response.ok) throw new Error("COLLECTION_RESOURCE_MUTATION_FAILED");

      const payload = (await response.json()) as { included?: unknown };
      const expected = action === "add";
      if (payload.included !== expected) {
        throw new Error("COLLECTION_RESOURCE_INVALID_RESPONSE");
      }

      setCollections((current) =>
        current.map((collection) =>
          collection.id === collectionId
            ? { ...collection, included: expected }
            : collection
        )
      );
      setAvailable(true);
      router.refresh();
    } catch {
      setFailedMutation({ collectionId, action });
    } finally {
      setPendingCollectionId(null);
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

  if (collections.length === 0) {
    return (
      <div>
        <p className="text-xs leading-5 text-[var(--text-muted)]">{labels.empty}</p>
        <ButtonLink href="/library/collections" variant="secondary" size="sm" className="mt-3">
          {labels.create}
        </ButtonLink>
      </div>
    );
  }

  return (
    <div>
      <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
        {collections.map((collection) => {
          const pending = pendingCollectionId === collection.id;
          const failed = failedMutation?.collectionId === collection.id;
          return (
            <div
              key={collection.id}
              className="rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface-raised)] p-3"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-[var(--text)]">
                    {collection.title}
                  </p>
                  <p className="mt-0.5 text-[11px] text-[var(--text-subtle)]">
                    {labels.visibility[collection.visibility]}
                  </p>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant={collection.included ? "secondary" : "primary"}
                  disabled={pendingCollectionId !== null}
                  aria-pressed={collection.included}
                  onClick={() =>
                    void mutate(collection.id, collection.included ? "remove" : "add")
                  }
                >
                  {pending
                    ? collection.included
                      ? labels.removing
                      : labels.adding
                    : collection.included
                      ? labels.remove
                      : labels.add}
                </Button>
              </div>

              {failed ? (
                <div className="mt-2 flex flex-wrap items-center gap-2" role="alert">
                  <span className="text-xs text-[var(--danger)]">{labels.mutationFailed}</span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={pendingCollectionId !== null}
                    onClick={() =>
                      void mutate(failedMutation.collectionId, failedMutation.action)
                    }
                  >
                    {labels.retry}
                  </Button>
                </div>
              ) : null}
            </div>
          );
        })}
      </div>

      <ButtonLink href="/library/collections" variant="ghost" size="sm" className="mt-3">
        {labels.manage}
      </ButtonLink>
    </div>
  );
}
