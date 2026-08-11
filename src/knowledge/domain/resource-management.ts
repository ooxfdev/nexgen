import {
  RESOURCE_TYPES,
  RESOURCE_RIGHTS_STATUSES,
  isResourceType,
  type ResourceRightsStatus,
  type ResourceType,
  type ResourceVisibility
} from "./resource";
import { normalizeResourceRightsReviewInput } from "./resource-rights";
import { isSubmissionUuid } from "./resource-submission";

export const MANAGEABLE_RESOURCE_VISIBILITIES = ["public", "members"] as const;
export const RESOURCE_CATEGORY_SLUG_MAX_LENGTH = 80;
export const RESOURCE_CATEGORY_NAME_MAX_LENGTH = 120;
export const RESOURCE_CATEGORY_DESCRIPTION_MAX_LENGTH = 1000;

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
  visibility: "public" | "members";
  lastVerifiedAt: string;
  publishedAt: string;
  tagIds: string[];
};

export type ManagedCategory = {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  archivedAt: string | null;
};

export type ManagedTag = {
  id: string;
  slug: string;
  name: string;
};

export type ResourceManagementInput = {
  type: ResourceType;
  title: string;
  description: string | null;
  sourceUrl: string | null;
  originalCreator: string | null;
  coverUrl: string | null;
  categoryId: string | null;
  language: string;
  rightsStatus: ResourceRightsStatus;
  visibility: "public" | "members";
  tagIds: string[];
  rightsVerified: true;
};

export type ResourceCategoryInput = {
  slug: string;
  name: string;
  description: string | null;
};

export const resourceManagementOptions = {
  types: RESOURCE_TYPES,
  rightsStatuses: RESOURCE_RIGHTS_STATUSES,
  visibilities: MANAGEABLE_RESOURCE_VISIBILITIES
} as const;

export function normalizeResourceManagementInput(
  input: Record<string, unknown>
): ResourceManagementInput {
  const type = text(input.type);
  const title = text(input.title);
  const description = nullableText(input.description);
  const coverUrl = nullableText(input.coverUrl);
  const categoryId = nullableText(input.categoryId);
  const language = text(input.language);
  const visibility = text(input.visibility);
  const tagIds = normalizeTagIds(input.tagIds);
  const rights = normalizeResourceRightsReviewInput(input);

  if (!isResourceType(type)) throw new Error("RESOURCE_MANAGEMENT_TYPE_INVALID");
  if (!title || title.length > 240) throw new Error("RESOURCE_MANAGEMENT_TITLE_INVALID");
  if (description && description.length > 4000) {
    throw new Error("RESOURCE_MANAGEMENT_DESCRIPTION_INVALID");
  }
  if (!language || language.length > 32) {
    throw new Error("RESOURCE_MANAGEMENT_LANGUAGE_INVALID");
  }
  if (visibility !== "public" && visibility !== "members") {
    throw new Error("RESOURCE_MANAGEMENT_VISIBILITY_INVALID");
  }
  if (coverUrl && !isHttpUrl(coverUrl)) {
    throw new Error("RESOURCE_MANAGEMENT_COVER_URL_INVALID");
  }
  if (categoryId && !isSubmissionUuid(categoryId)) {
    throw new Error("RESOURCE_MANAGEMENT_CATEGORY_INVALID");
  }
  if (tagIds.some((id) => !isSubmissionUuid(id))) {
    throw new Error("RESOURCE_MANAGEMENT_TAG_INVALID");
  }

  return {
    type,
    title,
    description,
    sourceUrl: rights.sourceUrl,
    originalCreator: rights.originalCreator,
    coverUrl,
    categoryId,
    language,
    rightsStatus: rights.rightsStatus,
    visibility,
    tagIds,
    rightsVerified: true
  };
}

export function normalizeResourceCategoryInput(
  input: Record<string, unknown>
): ResourceCategoryInput {
  const slug = text(input.slug).toLowerCase();
  const name = text(input.name);
  const description = nullableText(input.description);

  if (
    !slug ||
    slug.length > RESOURCE_CATEGORY_SLUG_MAX_LENGTH ||
    !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)
  ) {
    throw new Error("RESOURCE_CATEGORY_SLUG_INVALID");
  }
  if (!name || name.length > RESOURCE_CATEGORY_NAME_MAX_LENGTH) {
    throw new Error("RESOURCE_CATEGORY_NAME_INVALID");
  }
  if (description && description.length > RESOURCE_CATEGORY_DESCRIPTION_MAX_LENGTH) {
    throw new Error("RESOURCE_CATEGORY_DESCRIPTION_INVALID");
  }
  return { slug, name, description };
}

export function normalizeCategoryArchiveInput(input: Record<string, unknown>): boolean {
  if (typeof input.archived !== "boolean") {
    throw new Error("RESOURCE_CATEGORY_ARCHIVE_INVALID");
  }
  return input.archived;
}

export function isManageableVisibility(value: string): value is ResourceVisibility & ("public" | "members") {
  return value === "public" || value === "members";
}

function normalizeTagIds(value: unknown): string[] {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value) || value.some((item) => typeof item !== "string")) {
    throw new Error("RESOURCE_MANAGEMENT_TAGS_INVALID");
  }
  return [...new Set(value.map((item) => item.trim()).filter(Boolean))].slice(0, 50);
}

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function nullableText(value: unknown): string | null {
  const normalized = text(value);
  return normalized || null;
}

function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}
