"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button } from "@/core/ui/button";
import { Input, Textarea } from "@/core/ui/input";
import type { ResourceManagementCopy } from "@/knowledge/application/resource-management-copy";
import type {
  ManagedCategory,
  ManagedResource,
  ManagedTag
} from "@/knowledge/domain/resource-management";
import type { ResourceRightsStatus, ResourceType } from "@/knowledge/domain/resource";

const selectClassName = "h-11 w-full rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface-input)] px-3.5 text-sm text-[var(--text)] outline-none focus:border-[var(--border-focus)] focus:ring-2 focus:ring-[var(--focus-ring-soft)]";
const multiSelectClassName = "min-h-28 w-full rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface-input)] px-3.5 py-2 text-sm text-[var(--text)] outline-none focus:border-[var(--border-focus)] focus:ring-2 focus:ring-[var(--focus-ring-soft)]";
const labelClassName = "grid gap-1.5 text-xs font-medium text-[var(--text-muted)]";

export function ResourceManagementEditor({
  resource,
  categories,
  tags,
  copy,
  typeLabels,
  rightsLabels
}: {
  resource: ManagedResource;
  categories: ManagedCategory[];
  tags: ManagedTag[];
  copy: ResourceManagementCopy;
  typeLabels: Record<ResourceType, string>;
  rightsLabels: Record<ResourceRightsStatus, string>;
}) {
  const router = useRouter();
  const [state, setState] = useState<"idle" | "saving" | "saved" | "invalid" | "failed">("idle");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setState("saving");
    const form = event.currentTarget;
    const data = new FormData(form);
    const payload = {
      type: String(data.get("type") ?? ""),
      title: String(data.get("title") ?? ""),
      description: String(data.get("description") ?? ""),
      sourceUrl: String(data.get("sourceUrl") ?? ""),
      originalCreator: String(data.get("originalCreator") ?? ""),
      coverUrl: String(data.get("coverUrl") ?? ""),
      categoryId: String(data.get("categoryId") ?? ""),
      language: String(data.get("language") ?? ""),
      rightsStatus: String(data.get("rightsStatus") ?? ""),
      visibility: String(data.get("visibility") ?? ""),
      tagIds: data.getAll("tagIds").map(String),
      rightsVerified: data.get("rightsVerified") === "on"
    };

    try {
      const response = await fetch(`/api/knowledge/manage/resources/${resource.id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload)
      });
      if (response.ok) {
        setState("saved");
        form.querySelector<HTMLInputElement>('input[name="rightsVerified"]')?.click();
        router.refresh();
        return;
      }
      setState(response.status === 400 ? "invalid" : "failed");
    } catch {
      setState("failed");
    }
  }

  return (
    <form onSubmit={submit} className="grid gap-4" data-resource-management-form={resource.id}>
      <div className="grid gap-4 md:grid-cols-2">
        <label className={labelClassName}>
          {copy.resourceTitle}
          <Input name="title" defaultValue={resource.title} maxLength={240} required />
        </label>
        <label className={labelClassName}>
          {copy.resourceType}
          <select name="type" defaultValue={resource.type} className={selectClassName}>
            {Object.entries(typeLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
      </div>
      <label className={labelClassName}>
        {copy.descriptionField}
        <Textarea name="description" defaultValue={resource.description ?? ""} maxLength={4000} />
      </label>
      <div className="grid gap-4 md:grid-cols-2">
        <label className={labelClassName}>
          {copy.sourceUrl}
          <Input name="sourceUrl" defaultValue={resource.sourceUrl ?? ""} type="url" />
        </label>
        <label className={labelClassName}>
          {copy.creator}
          <Input name="originalCreator" defaultValue={resource.originalCreator ?? ""} maxLength={240} />
        </label>
        <label className={labelClassName}>
          {copy.coverUrl}
          <Input name="coverUrl" defaultValue={resource.coverUrl ?? ""} type="url" />
        </label>
        <label className={labelClassName}>
          {copy.language}
          <Input name="language" defaultValue={resource.language} maxLength={32} required />
        </label>
        <label className={labelClassName}>
          {copy.category}
          <select name="categoryId" defaultValue={resource.categoryId ?? ""} className={selectClassName}>
            <option value="">{copy.noCategory}</option>
            {categories.filter((category) => !category.archivedAt || category.id === resource.categoryId).map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}{category.archivedAt ? ` · ${copy.archived}` : ""}
              </option>
            ))}
          </select>
        </label>
        <label className={labelClassName}>
          {copy.rightsStatus}
          <select name="rightsStatus" defaultValue={resource.rightsStatus} className={selectClassName}>
            {Object.entries(rightsLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        <label className={labelClassName}>
          {copy.visibility}
          <select name="visibility" defaultValue={resource.visibility} className={selectClassName}>
            <option value="members">{copy.visibilityMembers}</option>
            <option value="public">{copy.visibilityPublic}</option>
          </select>
        </label>
        <label className={labelClassName}>
          {copy.tags}
          <select name="tagIds" multiple defaultValue={resource.tagIds} className={multiSelectClassName}>
            {tags.map((tag) => <option key={tag.id} value={tag.id}>{tag.name}</option>)}
          </select>
          <span className="font-normal text-[var(--text-subtle)]">{copy.tagsHelp}</span>
        </label>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <label className="inline-flex items-center gap-2 text-sm text-[var(--text-muted)]">
          <input name="rightsVerified" type="checkbox" required className="size-4 accent-[var(--accent)]" />
          {copy.rightsVerified}
        </label>
        <Button type="submit" disabled={state === "saving"}>
          {state === "saving" ? copy.savingResource : copy.saveResource}
        </Button>
      </div>
      <p className="text-xs text-[var(--text-subtle)]">
        {copy.lastVerified}: {resource.lastVerifiedAt} · {copy.publishedAt}: {resource.publishedAt}
      </p>
      {state === "saved" ? <p role="status" className="text-sm text-[var(--success)]">{copy.resourceSaved}</p> : null}
      {state === "invalid" ? <p role="alert" className="text-sm text-[var(--danger)]">{copy.resourceInvalid}</p> : null}
      {state === "failed" ? <p role="alert" className="text-sm text-[var(--danger)]">{copy.resourceFailed}</p> : null}
    </form>
  );
}

export function CategoryCreateControl({ copy }: { copy: ResourceManagementCopy }) {
  const router = useRouter();
  const [state, setState] = useState<"idle" | "saving" | "saved" | "invalid" | "failed">("idle");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setState("saving");
    const form = event.currentTarget;
    const data = new FormData(form);
    try {
      const response = await fetch("/api/knowledge/manage/categories", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          slug: String(data.get("slug") ?? ""),
          name: String(data.get("name") ?? ""),
          description: String(data.get("description") ?? "")
        })
      });
      if (response.ok) {
        form.reset();
        setState("saved");
        router.refresh();
        return;
      }
      setState(response.status === 400 || response.status === 409 ? "invalid" : "failed");
    } catch {
      setState("failed");
    }
  }
  return (
    <form onSubmit={submit} className="grid gap-3 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface-raised)] p-4" data-category-create-form>
      <h3 className="font-semibold">{copy.newCategory}</h3>
      <div className="grid gap-3 md:grid-cols-2">
        <label className={labelClassName}>{copy.slug}<Input name="slug" placeholder={copy.slugPlaceholder} maxLength={80} required /></label>
        <label className={labelClassName}>{copy.name}<Input name="name" placeholder={copy.namePlaceholder} maxLength={120} required /></label>
      </div>
      <label className={labelClassName}>{copy.descriptionField}<Textarea name="description" placeholder={copy.descriptionPlaceholder} maxLength={1000} /></label>
      <div><Button type="submit" disabled={state === "saving"}>{state === "saving" ? copy.creatingCategory : copy.createCategory}</Button></div>
      {state === "saved" ? <p role="status" className="text-sm text-[var(--success)]">{copy.categorySaved}</p> : null}
      {state === "invalid" ? <p role="alert" className="text-sm text-[var(--danger)]">{copy.categoryInvalid}</p> : null}
      {state === "failed" ? <p role="alert" className="text-sm text-[var(--danger)]">{copy.categoryFailed}</p> : null}
    </form>
  );
}

export function CategoryManagementEditor({ category, copy }: { category: ManagedCategory; copy: ResourceManagementCopy }) {
  const router = useRouter();
  const [state, setState] = useState<"idle" | "saving" | "saved" | "invalid" | "failed">("idle");

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setState("saving");
    const data = new FormData(event.currentTarget);
    await mutate({
      slug: String(data.get("slug") ?? ""),
      name: String(data.get("name") ?? ""),
      description: String(data.get("description") ?? "")
    });
  }

  async function mutate(payload: Record<string, unknown>) {
    try {
      const response = await fetch(`/api/knowledge/manage/categories/${category.id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload)
      });
      if (response.ok) {
        setState("saved");
        router.refresh();
        return;
      }
      setState(response.status === 400 || response.status === 409 ? "invalid" : "failed");
    } catch {
      setState("failed");
    }
  }

  return (
    <form onSubmit={save} className="grid gap-3 rounded-[var(--radius-lg)] border border-[var(--border)] p-4" data-category-management-form={category.id}>
      <div className="flex items-center justify-between gap-3">
        <strong>{category.name}</strong>
        <span className="text-xs text-[var(--text-subtle)]">{category.archivedAt ? copy.archived : copy.active}</span>
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        <label className={labelClassName}>{copy.slug}<Input name="slug" defaultValue={category.slug} maxLength={80} required /></label>
        <label className={labelClassName}>{copy.name}<Input name="name" defaultValue={category.name} maxLength={120} required /></label>
      </div>
      <label className={labelClassName}>{copy.descriptionField}<Textarea name="description" defaultValue={category.description ?? ""} maxLength={1000} /></label>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" variant="secondary" disabled={state === "saving"}>{state === "saving" ? copy.savingCategory : copy.saveCategory}</Button>
        <Button type="button" variant={category.archivedAt ? "secondary" : "danger"} onClick={() => mutate({ archived: !category.archivedAt })}>
          {category.archivedAt ? copy.unarchiveCategory : copy.archiveCategory}
        </Button>
      </div>
      {state === "saved" ? <p role="status" className="text-sm text-[var(--success)]">{copy.categorySaved}</p> : null}
      {state === "invalid" ? <p role="alert" className="text-sm text-[var(--danger)]">{copy.categoryInvalid}</p> : null}
      {state === "failed" ? <p role="alert" className="text-sm text-[var(--danger)]">{copy.categoryFailed}</p> : null}
    </form>
  );
}
