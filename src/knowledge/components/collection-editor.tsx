"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/core/ui/button";
import { Input, Textarea } from "@/core/ui/input";
import {
  COLLECTION_DESCRIPTION_MAX_LENGTH,
  COLLECTION_TITLE_MAX_LENGTH,
  COLLECTION_VISIBILITIES,
  type CollectionVisibility
} from "@/knowledge/domain/collection";

export type CollectionEditorLabels = {
  titleLabel: string;
  titlePlaceholder: string;
  descriptionLabel: string;
  descriptionPlaceholder: string;
  visibilityLabel: string;
  visibility: Record<CollectionVisibility, string>;
  visibilityHelp: Record<CollectionVisibility, string>;
  create: string;
  creating: string;
  save: string;
  saving: string;
  saved: string;
  delete: string;
  confirmDelete: string;
  deleting: string;
  cancelDelete: string;
  invalid: string;
  mutationFailed: string;
  retry: string;
};

type EditorMode = "create" | "edit";

type CollectionPayload = {
  title: string;
  description: string | null;
  visibility: CollectionVisibility;
};

export function CollectionEditor({
  mode,
  collectionId,
  initialTitle = "",
  initialDescription = "",
  initialVisibility = "private",
  labels
}: {
  mode: EditorMode;
  collectionId?: string;
  initialTitle?: string;
  initialDescription?: string;
  initialVisibility?: CollectionVisibility;
  labels: CollectionEditorLabels;
}) {
  const router = useRouter();
  const [title, setTitle] = useState(initialTitle);
  const [description, setDescription] = useState(initialDescription);
  const [visibility, setVisibility] = useState<CollectionVisibility>(initialVisibility);
  const [pending, setPending] = useState<"save" | "delete" | null>(null);
  const [error, setError] = useState(false);
  const [saved, setSaved] = useState(false);
  const [deleteArmed, setDeleteArmed] = useState(false);

  const endpoint =
    mode === "create"
      ? "/api/knowledge/collections"
      : `/api/knowledge/collections/${encodeURIComponent(collectionId ?? "")}`;

  function payload(): CollectionPayload | null {
    const normalizedTitle = title.trim();
    const normalizedDescription = description.trim();
    if (!normalizedTitle || normalizedTitle.length > COLLECTION_TITLE_MAX_LENGTH) return null;
    if (normalizedDescription.length > COLLECTION_DESCRIPTION_MAX_LENGTH) return null;
    return {
      title: normalizedTitle,
      description: normalizedDescription || null,
      visibility
    };
  }

  async function save() {
    const body = payload();
    if (!body) {
      setError(true);
      setSaved(false);
      return;
    }

    setPending("save");
    setError(false);
    setSaved(false);

    try {
      const response = await fetch(endpoint, {
        method: mode === "create" ? "POST" : "PUT",
        credentials: "same-origin",
        cache: "no-store",
        headers: {
          accept: "application/json",
          "content-type": "application/json"
        },
        body: JSON.stringify(body)
      });
      if (!response.ok) throw new Error("COLLECTION_SAVE_FAILED");

      const result = (await response.json()) as {
        collection?: { id?: unknown };
      };

      if (mode === "create") {
        const id = result.collection?.id;
        if (typeof id !== "string") throw new Error("COLLECTION_CREATE_INVALID_RESPONSE");
        router.push(`/library/collections/${encodeURIComponent(id)}`);
        return;
      }

      setSaved(true);
      router.refresh();
    } catch {
      setError(true);
    } finally {
      setPending(null);
    }
  }

  async function remove() {
    if (!collectionId) return;
    setPending("delete");
    setError(false);
    setSaved(false);

    try {
      const response = await fetch(endpoint, {
        method: "DELETE",
        credentials: "same-origin",
        cache: "no-store",
        headers: { accept: "application/json" }
      });
      if (!response.ok) throw new Error("COLLECTION_DELETE_FAILED");
      router.push("/library/collections");
      router.refresh();
    } catch {
      setError(true);
      setDeleteArmed(false);
    } finally {
      setPending(null);
    }
  }

  return (
    <div>
      <div className="space-y-4">
        <label className="block">
          <span className="mb-1.5 block text-xs font-semibold text-[var(--text-muted)]">
            {labels.titleLabel}
          </span>
          <Input
            value={title}
            maxLength={COLLECTION_TITLE_MAX_LENGTH}
            disabled={pending !== null}
            onChange={(event) => setTitle(event.target.value)}
            placeholder={labels.titlePlaceholder}
          />
        </label>

        <label className="block">
          <span className="mb-1.5 block text-xs font-semibold text-[var(--text-muted)]">
            {labels.descriptionLabel}
          </span>
          <Textarea
            value={description}
            maxLength={COLLECTION_DESCRIPTION_MAX_LENGTH}
            disabled={pending !== null}
            onChange={(event) => setDescription(event.target.value)}
            placeholder={labels.descriptionPlaceholder}
          />
        </label>

        <fieldset>
          <legend className="text-xs font-semibold text-[var(--text-muted)]">
            {labels.visibilityLabel}
          </legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {COLLECTION_VISIBILITIES.map((value) => (
              <Button
                key={value}
                type="button"
                size="sm"
                variant={visibility === value ? "primary" : "secondary"}
                aria-pressed={visibility === value}
                disabled={pending !== null}
                onClick={() => setVisibility(value)}
              >
                {labels.visibility[value]}
              </Button>
            ))}
          </div>
          <p className="mt-2 text-xs leading-5 text-[var(--text-subtle)]">
            {labels.visibilityHelp[visibility]}
          </p>
        </fieldset>
      </div>

      <div className="mt-5 flex flex-wrap gap-2">
        <Button
          type="button"
          variant="primary"
          disabled={pending !== null}
          onClick={() => void save()}
        >
          {pending === "save"
            ? mode === "create"
              ? labels.creating
              : labels.saving
            : mode === "create"
              ? labels.create
              : labels.save}
        </Button>

        {mode === "edit" ? (
          deleteArmed ? (
            <>
              <Button
                type="button"
                variant="danger"
                disabled={pending !== null}
                onClick={() => void remove()}
              >
                {pending === "delete" ? labels.deleting : labels.confirmDelete}
              </Button>
              <Button
                type="button"
                variant="ghost"
                disabled={pending !== null}
                onClick={() => setDeleteArmed(false)}
              >
                {labels.cancelDelete}
              </Button>
            </>
          ) : (
            <Button
              type="button"
              variant="ghost"
              disabled={pending !== null}
              onClick={() => setDeleteArmed(true)}
            >
              {labels.delete}
            </Button>
          )
        ) : null}
      </div>

      {saved ? (
        <p className="mt-3 text-xs text-[var(--success)]" role="status">
          {labels.saved}
        </p>
      ) : null}

      {error ? (
        <div className="mt-3 flex flex-wrap items-center gap-2" role="alert">
          <span className="text-xs text-[var(--danger)]">
            {payload() ? labels.mutationFailed : labels.invalid}
          </span>
          {payload() ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={pending !== null}
              onClick={() => void save()}
            >
              {labels.retry}
            </Button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
