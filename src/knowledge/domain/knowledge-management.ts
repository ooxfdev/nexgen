import {
  isResourceRightsStatus,
  isResourceStatus,
  isResourceType,
  isResourceVisibility,
  type ResourceRightsStatus,
  type ResourceStatus,
  type ResourceType,
  type ResourceVisibility
} from "./resource";

export type ManagedResource = {
  id: string;
  type: ResourceType;
  title: string;
  description: string | null;
  sourceUrl: string | null;
  originalCreator: string | null;
  coverUrl: string | null;
  categoryId: string | null;
  language: string;
  rightsStatus: ResourceRightsStatus;
  visibility: ResourceVisibility;
  status: Extract<ResourceStatus, "published" | "archived">;
  lastVerifiedAt: string | null;
  tagIds: string[];
  updatedAt: string;
};

export type ManagedCategory = {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  updatedAt: string;
};

export type ManagedTag = { id: string; slug: string; name: string };

export type KnowledgeManagementInput = {
  type: ResourceType;
  title: string;
  description: string | null;
  sourceUrl: string | null;
  originalCreator: string | null;
  coverUrl: string | null;
  categoryId: string | null;
  language: string;
  rightsStatus: ResourceRightsStatus;
  visibility: ResourceVisibility;
  status: Extract<ResourceStatus, "published" | "archived">;
  lastVerifiedAt: string | null;
  tagIds: string[];
};

const allowedResourceFields = new Set([
  "type", "title", "description", "sourceUrl", "originalCreator", "coverUrl",
  "categoryId", "language", "rightsStatus", "visibility", "status", "lastVerifiedAt", "tagIds"
]);

export function normalizeKnowledgeManagementInput(value: unknown): KnowledgeManagementInput {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("invalid_resource");
  const input = value as Record<string, unknown>;
  if (Object.keys(input).some((key) => !allowedResourceFields.has(key))) throw new Error("invalid_resource");

  const type = stringValue(input.type);
  const title = stringValue(input.title).trim();
  const language = stringValue(input.language).trim();
  const rightsStatus = stringValue(input.rightsStatus);
  const visibility = stringValue(input.visibility);
  const status = stringValue(input.status);
  if (!isResourceType(type) || !title || !language || !isResourceRightsStatus(rightsStatus) ||
      !isResourceVisibility(visibility) || !isResourceStatus(status) ||
      (status !== "published" && status !== "archived")) throw new Error("invalid_resource");

  const sourceUrl = nullableString(input.sourceUrl);
  const coverUrl = nullableString(input.coverUrl);
  if (sourceUrl && !isHttpUrl(sourceUrl)) throw new Error("invalid_resource");
  if (coverUrl && !isHttpUrl(coverUrl)) throw new Error("invalid_resource");
  if (rightsStatus === "external" && !sourceUrl) throw new Error("invalid_resource");

  const tagIds = input.tagIds;
  if (!Array.isArray(tagIds) || tagIds.some((id) => typeof id !== "string" || !isUuid(id))) {
    throw new Error("invalid_resource");
  }
  const normalizedTagIds = tagIds as string[];
  const categoryId = nullableString(input.categoryId);
  if (categoryId && !isUuid(categoryId)) throw new Error("invalid_resource");
  const lastVerifiedAt = nullableString(input.lastVerifiedAt);
  if (lastVerifiedAt && Number.isNaN(Date.parse(lastVerifiedAt))) throw new Error("invalid_resource");

  return {
    type, title,
    description: nullableString(input.description),
    sourceUrl,
    originalCreator: nullableString(input.originalCreator),
    coverUrl,
    categoryId,
    language,
    rightsStatus,
    visibility,
    status,
    lastVerifiedAt,
    tagIds: [...new Set(normalizedTagIds)]
  };
}

export function normalizeCategoryInput(value: unknown): { slug: string; name: string; description: string | null } {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("invalid_category");
  const input = value as Record<string, unknown>;
  if (Object.keys(input).some((key) => !["slug", "name", "description"].includes(key))) throw new Error("invalid_category");
  const slug = stringValue(input.slug).trim();
  const name = stringValue(input.name).trim();
  if (!slug || !name || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) throw new Error("invalid_category");
  return { slug, name, description: nullableString(input.description) };
}

export function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

function stringValue(value: unknown): string {
  if (typeof value !== "string") throw new Error("invalid_value");
  return value;
}
function nullableString(value: unknown): string | null {
  if (value === null || value === undefined || value === "") return null;
  if (typeof value !== "string") throw new Error("invalid_value");
  const normalized = value.trim();
  return normalized || null;
}
function isHttpUrl(value: string): boolean {
  try { const url = new URL(value); return url.protocol === "http:" || url.protocol === "https:"; } catch { return false; }
}
