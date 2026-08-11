"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/core/ui/button";
import { Input, Textarea } from "@/core/ui/input";
import {
  RESOURCE_SUBMISSION_CREATOR_MAX_LENGTH,
  RESOURCE_SUBMISSION_DESCRIPTION_MAX_LENGTH,
  RESOURCE_SUBMISSION_LANGUAGE_MAX_LENGTH,
  RESOURCE_SUBMISSION_TITLE_MAX_LENGTH,
  type ResourceSubmissionInput
} from "@/knowledge/domain/resource-submission";
import { RESOURCE_TYPES, type ResourceType } from "@/knowledge/domain/resource";
import type {
  ResourceSubmissionTaxonomy,
  ResourceTaxonomyOption
} from "@/infrastructure/supabase/resource-submissions";

export type ResourceSubmissionFormLabels = {
  formTitle: string;
  type: string;
  title: string;
  titlePlaceholder: string;
  sourceUrl: string;
  sourceUrlPlaceholder: string;
  creator: string;
  creatorPlaceholder: string;
  description: string;
  descriptionPlaceholder: string;
  coverUrl: string;
  coverUrlPlaceholder: string;
  language: string;
  category: string;
  noCategory: string;
  tags: string;
  tagsHelp: string;
  submit: string;
  submitting: string;
  resubmit: string;
  resubmitting: string;
  submitted: string;
  invalid: string;
  mutationFailed: string;
  retry: string;
};

type Mode = "create" | "revise";

export function ResourceSubmissionForm({
  mode,
  submissionId,
  taxonomy,
  typeLabels,
  labels,
  initial
}: {
  mode: Mode;
  submissionId?: string;
  taxonomy: ResourceSubmissionTaxonomy;
  typeLabels: Record<ResourceType, string>;
  labels: ResourceSubmissionFormLabels;
  initial?: ResourceSubmissionInput;
}) {
  const router = useRouter();
  const [type, setType] = useState<ResourceType>(initial?.type ?? "website");
  const [title, setTitle] = useState(initial?.title ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [sourceUrl, setSourceUrl] = useState(initial?.sourceUrl ?? "");
  const [originalCreator, setOriginalCreator] = useState(initial?.originalCreator ?? "");
  const [coverUrl, setCoverUrl] = useState(initial?.coverUrl ?? "");
  const [categoryId, setCategoryId] = useState(initial?.categoryId ?? "");
  const [language, setLanguage] = useState(initial?.language ?? "en");
  const [tagIds, setTagIds] = useState<string[]>(initial?.tagIds ?? []);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<"invalid" | "request" | null>(null);
  const [saved, setSaved] = useState(false);

  function payload(): ResourceSubmissionInput | null {
    const normalizedTitle = title.trim();
    const normalizedSource = sourceUrl.trim();
    const normalizedDescription = description.trim();
    const normalizedCreator = originalCreator.trim();
    const normalizedCover = coverUrl.trim();
    const normalizedLanguage = language.trim();
    if (!normalizedTitle || normalizedTitle.length > RESOURCE_SUBMISSION_TITLE_MAX_LENGTH) return null;
    if (normalizedDescription.length > RESOURCE_SUBMISSION_DESCRIPTION_MAX_LENGTH) return null;
    if (!normalizedSource || !httpUrl(normalizedSource)) return null;
    if (normalizedCreator.length > RESOURCE_SUBMISSION_CREATOR_MAX_LENGTH) return null;
    if (normalizedCover && !httpUrl(normalizedCover)) return null;
    if (!normalizedLanguage || normalizedLanguage.length > RESOURCE_SUBMISSION_LANGUAGE_MAX_LENGTH) return null;
    return {
      type,
      title: normalizedTitle,
      description: normalizedDescription || null,
      sourceUrl: normalizedSource,
      originalCreator: normalizedCreator || null,
      coverUrl: normalizedCover || null,
      categoryId: categoryId || null,
      language: normalizedLanguage,
      tagIds
    };
  }

  async function save() {
    const body = payload();
    if (!body) {
      setError("invalid");
      setSaved(false);
      return;
    }
    setPending(true);
    setError(null);
    setSaved(false);
    const endpoint =
      mode === "create"
        ? "/api/knowledge/submissions"
        : `/api/knowledge/submissions/${encodeURIComponent(submissionId ?? "")}`;
    try {
      const response = await fetch(endpoint, {
        method: mode === "create" ? "POST" : "PUT",
        credentials: "same-origin",
        cache: "no-store",
        headers: { accept: "application/json", "content-type": "application/json" },
        body: JSON.stringify(body)
      });
      if (!response.ok) throw new Error("RESOURCE_SUBMISSION_SAVE_FAILED");
      setSaved(true);
      if (mode === "create") {
        setTitle("");
        setDescription("");
        setSourceUrl("");
        setOriginalCreator("");
        setCoverUrl("");
        setCategoryId("");
        setTagIds([]);
      }
      router.refresh();
    } catch {
      setError("request");
    } finally {
      setPending(false);
    }
  }

  return (
    <div>
      <div className="space-y-4">
        <label className="block">
          <span className="mb-1.5 block text-xs font-semibold text-[var(--text-muted)]">{labels.type}</span>
          <select
            value={type}
            disabled={pending}
            onChange={(event) => setType(event.target.value as ResourceType)}
            className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm text-[var(--text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]"
          >
            {RESOURCE_TYPES.map((value) => (
              <option key={value} value={value}>{typeLabels[value]}</option>
            ))}
          </select>
        </label>

        <label className="block">
          <span className="mb-1.5 block text-xs font-semibold text-[var(--text-muted)]">{labels.title}</span>
          <Input value={title} maxLength={RESOURCE_SUBMISSION_TITLE_MAX_LENGTH} disabled={pending} onChange={(event) => setTitle(event.target.value)} placeholder={labels.titlePlaceholder} />
        </label>

        <label className="block">
          <span className="mb-1.5 block text-xs font-semibold text-[var(--text-muted)]">{labels.sourceUrl}</span>
          <Input type="url" value={sourceUrl} disabled={pending} onChange={(event) => setSourceUrl(event.target.value)} placeholder={labels.sourceUrlPlaceholder} />
        </label>

        <label className="block">
          <span className="mb-1.5 block text-xs font-semibold text-[var(--text-muted)]">{labels.creator}</span>
          <Input value={originalCreator} maxLength={RESOURCE_SUBMISSION_CREATOR_MAX_LENGTH} disabled={pending} onChange={(event) => setOriginalCreator(event.target.value)} placeholder={labels.creatorPlaceholder} />
        </label>

        <label className="block">
          <span className="mb-1.5 block text-xs font-semibold text-[var(--text-muted)]">{labels.description}</span>
          <Textarea value={description} maxLength={RESOURCE_SUBMISSION_DESCRIPTION_MAX_LENGTH} disabled={pending} onChange={(event) => setDescription(event.target.value)} placeholder={labels.descriptionPlaceholder} />
        </label>

        <label className="block">
          <span className="mb-1.5 block text-xs font-semibold text-[var(--text-muted)]">{labels.coverUrl}</span>
          <Input type="url" value={coverUrl} disabled={pending} onChange={(event) => setCoverUrl(event.target.value)} placeholder={labels.coverUrlPlaceholder} />
        </label>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold text-[var(--text-muted)]">{labels.language}</span>
            <Input value={language} maxLength={RESOURCE_SUBMISSION_LANGUAGE_MAX_LENGTH} disabled={pending} onChange={(event) => setLanguage(event.target.value)} />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold text-[var(--text-muted)]">{labels.category}</span>
            <select value={categoryId} disabled={pending} onChange={(event) => setCategoryId(event.target.value)} className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm text-[var(--text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]">
              <option value="">{labels.noCategory}</option>
              {taxonomy.categories.map(option)}
            </select>
          </label>
        </div>

        <label className="block">
          <span className="mb-1.5 block text-xs font-semibold text-[var(--text-muted)]">{labels.tags}</span>
          <select
            multiple
            value={tagIds}
            disabled={pending}
            onChange={(event) => setTagIds(Array.from(event.target.selectedOptions, (item) => item.value))}
            className="min-h-28 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]"
          >
            {taxonomy.tags.map(option)}
          </select>
          <span className="mt-1.5 block text-xs leading-5 text-[var(--text-subtle)]">{labels.tagsHelp}</span>
        </label>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <Button type="button" variant="primary" disabled={pending} onClick={() => void save()}>
          {pending
            ? mode === "create" ? labels.submitting : labels.resubmitting
            : mode === "create" ? labels.submit : labels.resubmit}
        </Button>
        {saved ? <span className="text-xs text-[var(--success)]" role="status">{labels.submitted}</span> : null}
      </div>
      {error ? (
        <div className="mt-3 flex flex-wrap items-center gap-2" role="alert">
          <span className="text-xs text-[var(--danger)]">{error === "invalid" ? labels.invalid : labels.mutationFailed}</span>
          {error === "request" ? <Button type="button" variant="ghost" size="sm" disabled={pending} onClick={() => void save()}>{labels.retry}</Button> : null}
        </div>
      ) : null}
    </div>
  );
}

function option(item: ResourceTaxonomyOption) {
  return <option key={item.id} value={item.id}>{item.name}</option>;
}

function httpUrl(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}
