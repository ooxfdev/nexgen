"use client";

import { FormEvent, useState } from "react";
import { Button } from "@/core/ui/button";
import { Input } from "@/core/ui/input";
import { useToast } from "@/core/ui/toast";
import type { KnowledgeManagementCopy } from "@/knowledge/application/knowledge-management-copy";
import type { ManagedCategory, ManagedResource, ManagedTag } from "@/knowledge/domain/knowledge-management";
import type { ResourceRightsStatus, ResourceType, ResourceVisibility } from "@/knowledge/domain/resource";

export function CategoryCreateControl({ copy }: { copy: KnowledgeManagementCopy }) {
  const [state, setState] = useState<"idle" | "saving" | "failed">("idle");
  const { toast } = useToast();
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setState("saving");
    const form = new FormData(event.currentTarget);
    const response = await fetch("/api/knowledge/categories", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ slug: form.get("slug"), name: form.get("name"), description: form.get("description") })
    }).catch(() => null);
    if (!response?.ok) return setState("failed");
    toast({ title: copy.saved, tone: "success" });
    window.location.reload();
  }
  return (
    <form onSubmit={submit} className="grid gap-3 md:grid-cols-3">
      <Input name="slug" required aria-label={copy.categorySlug} placeholder={copy.categorySlug} />
      <Input name="name" required aria-label={copy.categoryName} placeholder={copy.categoryName} />
      <Input name="description" aria-label={copy.categoryDescription} placeholder={copy.categoryDescription} />
      <div className="md:col-span-3 flex items-center gap-3">
        <Button type="submit" disabled={state === "saving"}>{state === "saving" ? copy.saving : copy.createCategory}</Button>
        {state === "failed" ? <p className="text-sm text-[var(--danger)]">{copy.failed}</p> : null}
      </div>
    </form>
  );
}

export function CategoryEditControl({ category, copy }: { category: ManagedCategory; copy: KnowledgeManagementCopy }) {
  const [state, setState] = useState<"idle" | "saving" | "failed">("idle");
  const { toast } = useToast();
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setState("saving");
    const form = new FormData(event.currentTarget);
    const response = await fetch(`/api/knowledge/categories/${category.id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ slug: form.get("slug"), name: form.get("name"), description: form.get("description") })
    }).catch(() => null);
    if (!response?.ok) return setState("failed");
    setState("idle");
    toast({ title: copy.saved, tone: "success" });
  }
  return (
    <form onSubmit={submit} className="grid gap-3 md:grid-cols-3">
      <Input name="slug" required defaultValue={category.slug} aria-label={copy.categorySlug} />
      <Input name="name" required defaultValue={category.name} aria-label={copy.categoryName} />
      <Input name="description" defaultValue={category.description ?? ""} aria-label={copy.categoryDescription} />
      <div className="md:col-span-3 flex items-center gap-3">
        <Button type="submit" size="sm" disabled={state === "saving"}>{state === "saving" ? copy.saving : copy.save}</Button>
        {state === "failed" ? <p className="text-sm text-[var(--danger)]">{copy.failed}</p> : null}
      </div>
    </form>
  );
}

export function ResourceEditControl({
  resource,
  categories,
  tags,
  copy,
  typeLabels,
  rightsLabels,
  visibilityLabels
}: {
  resource: ManagedResource;
  categories: ManagedCategory[];
  tags: ManagedTag[];
  copy: KnowledgeManagementCopy;
  typeLabels: Record<ResourceType, string>;
  rightsLabels: Record<ResourceRightsStatus, string>;
  visibilityLabels: Record<ResourceVisibility, string>;
}) {
  const [state, setState] = useState<"idle" | "saving" | "failed">("idle");
  const { toast } = useToast();
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setState("saving");
    const form = new FormData(event.currentTarget);
    const tagIds = form.getAll("tagIds").map(String);
    const body = {
      type: form.get("type"),
      title: form.get("title"),
      description: form.get("description"),
      sourceUrl: form.get("sourceUrl"),
      originalCreator: form.get("originalCreator"),
      coverUrl: form.get("coverUrl"),
      categoryId: form.get("categoryId"),
      language: form.get("language"),
      rightsStatus: form.get("rightsStatus"),
      visibility: form.get("visibility"),
      status: form.get("status"),
      lastVerifiedAt: form.get("lastVerifiedAt") || null,
      tagIds
    };
    const response = await fetch(`/api/knowledge/resources/${resource.id}/manage`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body)
    }).catch(() => null);
    if (!response?.ok) return setState("failed");
    setState("idle");
    toast({ title: copy.saved, tone: "success" });
  }
  return (
    <form onSubmit={submit} className="grid gap-3 md:grid-cols-2">
      <label className="text-sm">{copy.resourceType}<select name="type" defaultValue={resource.type} className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] p-2">{Object.entries(typeLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
      <label className="text-sm">{copy.resourceTitle}<Input name="title" required defaultValue={resource.title} /></label>
      <label className="text-sm md:col-span-2">{copy.descriptionLabel}<Input name="description" defaultValue={resource.description ?? ""} /></label>
      <label className="text-sm">{copy.sourceUrl}<Input name="sourceUrl" defaultValue={resource.sourceUrl ?? ""} /></label>
      <label className="text-sm">{copy.creator}<Input name="originalCreator" defaultValue={resource.originalCreator ?? ""} /></label>
      <label className="text-sm">{copy.coverUrl}<Input name="coverUrl" defaultValue={resource.coverUrl ?? ""} /></label>
      <label className="text-sm">{copy.language}<Input name="language" required defaultValue={resource.language} /></label>
      <label className="text-sm">{copy.category}<select name="categoryId" defaultValue={resource.categoryId ?? ""} className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] p-2"><option value="">{copy.categoryNone}</option>{categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select></label>
      <label className="text-sm">{copy.rights}<select name="rightsStatus" defaultValue={resource.rightsStatus} className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] p-2">{Object.entries(rightsLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
      <label className="text-sm">{copy.visibility}<select name="visibility" defaultValue={resource.visibility} className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] p-2">{Object.entries(visibilityLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
      <label className="text-sm">{copy.status}<select name="status" defaultValue={resource.status} className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] p-2"><option value="published">{copy.statusPublished}</option><option value="archived">{copy.statusArchived}</option></select></label>
      <label className="text-sm">{copy.lastVerified}<Input name="lastVerifiedAt" type="datetime-local" defaultValue={toLocalInput(resource.lastVerifiedAt)} /></label>
      <label className="text-sm md:col-span-2">{copy.tags}<select name="tagIds" multiple defaultValue={resource.tagIds} className="mt-1 min-h-28 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] p-2">{tags.map((tag) => <option key={tag.id} value={tag.id}>{tag.name}</option>)}</select><span className="mt-1 block text-xs text-[var(--text-subtle)]">{copy.tagsHelp}</span></label>
      <div className="md:col-span-2 flex items-center gap-3">
        <Button type="submit" disabled={state === "saving"}>{state === "saving" ? copy.saving : copy.save}</Button>
        {state === "failed" ? <p className="text-sm text-[var(--danger)]">{copy.failed}</p> : null}
      </div>
    </form>
  );
}

function toLocalInput(value: string | null): string {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.valueOf())) return "";
  const offset = date.getTimezoneOffset() * 60_000;
  return new Date(date.valueOf() - offset).toISOString().slice(0, 16);
}
