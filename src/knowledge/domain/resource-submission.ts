import {
  isResourceType,
  type ResourceStatus,
  type ResourceType
} from "./resource";
import {
  normalizeResourceRightsReviewInput,
  type ResourceRightsReviewInput
} from "./resource-rights";
import type { ResourceRightsStatus } from "./resource";

export const RESOURCE_SUBMISSION_TITLE_MAX_LENGTH = 240;
export const RESOURCE_SUBMISSION_DESCRIPTION_MAX_LENGTH = 4000;
export const RESOURCE_SUBMISSION_CREATOR_MAX_LENGTH = 240;
export const RESOURCE_SUBMISSION_LANGUAGE_MAX_LENGTH = 32;
export const RESOURCE_REVIEW_NOTE_MAX_LENGTH = 2000;

export const RESOURCE_REVIEW_DECISIONS = [
  "approve",
  "reject",
  "needs_changes"
] as const;

export type ResourceReviewDecision = (typeof RESOURCE_REVIEW_DECISIONS)[number];

export type ResourceTaxonomyOption = {
  id: string;
  slug: string;
  name: string;
};

export type ResourceSubmissionTaxonomy = {
  categories: ResourceTaxonomyOption[];
  tags: ResourceTaxonomyOption[];
};

export type ResourceSubmissionInput = {
  type: ResourceType;
  title: string;
  description: string | null;
  sourceUrl: string;
  originalCreator: string | null;
  coverUrl: string | null;
  categoryId: string | null;
  language: string;
  tagIds: string[];
};

export type ResourceSubmissionRecord = ResourceSubmissionInput & {
  id: string;
  rightsStatus: ResourceRightsStatus;
  lastVerifiedAt: string | null;
  status: ResourceStatus;
  createdByUserId: string;
  submittedAt: string | null;
  reviewedAt: string | null;
  reviewedByUserId: string | null;
  reviewNote: string | null;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

const decisionSet = new Set<string>(RESOURCE_REVIEW_DECISIONS);
const canonicalUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isResourceReviewDecision(value: string): value is ResourceReviewDecision {
  return decisionSet.has(value);
}

export function isSubmissionUuid(value: string): boolean {
  return canonicalUuid.test(value);
}

export function normalizeResourceSubmissionInput(
  input: Record<string, unknown>
): ResourceSubmissionInput {
  const type = typeof input.type === "string" ? input.type : "";
  const title = text(input.title);
  const description = nullableText(input.description);
  const sourceUrl = text(input.sourceUrl);
  const originalCreator = nullableText(input.originalCreator);
  const coverUrl = nullableText(input.coverUrl);
  const categoryId = nullableText(input.categoryId);
  const language = text(input.language);
  const tagIds = normalizeTagIds(input.tagIds);

  if (!isResourceType(type)) throw new Error("RESOURCE_SUBMISSION_TYPE_INVALID");
  if (!title || title.length > RESOURCE_SUBMISSION_TITLE_MAX_LENGTH) {
    throw new Error("RESOURCE_SUBMISSION_TITLE_INVALID");
  }
  if (description && description.length > RESOURCE_SUBMISSION_DESCRIPTION_MAX_LENGTH) {
    throw new Error("RESOURCE_SUBMISSION_DESCRIPTION_INVALID");
  }
  if (originalCreator && originalCreator.length > RESOURCE_SUBMISSION_CREATOR_MAX_LENGTH) {
    throw new Error("RESOURCE_SUBMISSION_CREATOR_INVALID");
  }
  if (!language || language.length > RESOURCE_SUBMISSION_LANGUAGE_MAX_LENGTH) {
    throw new Error("RESOURCE_SUBMISSION_LANGUAGE_INVALID");
  }
  if (!isHttpUrl(sourceUrl)) throw new Error("RESOURCE_SUBMISSION_SOURCE_URL_INVALID");
  if (coverUrl && !isHttpUrl(coverUrl)) {
    throw new Error("RESOURCE_SUBMISSION_COVER_URL_INVALID");
  }
  if (categoryId && !isSubmissionUuid(categoryId)) {
    throw new Error("RESOURCE_SUBMISSION_CATEGORY_INVALID");
  }
  if (tagIds.some((id) => !isSubmissionUuid(id))) {
    throw new Error("RESOURCE_SUBMISSION_TAG_INVALID");
  }

  return {
    type,
    title,
    description,
    sourceUrl,
    originalCreator,
    coverUrl,
    categoryId,
    language,
    tagIds
  };
}

export function normalizeResourceReviewInput(input: Record<string, unknown>): {
  decision: ResourceReviewDecision;
  note: string | null;
  rights: ResourceRightsReviewInput | null;
} {
  const decision = typeof input.decision === "string" ? input.decision : "";
  const note = nullableText(input.note);
  if (!isResourceReviewDecision(decision)) {
    throw new Error("RESOURCE_REVIEW_DECISION_INVALID");
  }
  if ((decision === "reject" || decision === "needs_changes") && !note) {
    throw new Error("RESOURCE_REVIEW_NOTE_REQUIRED");
  }
  if (note && note.length > RESOURCE_REVIEW_NOTE_MAX_LENGTH) {
    throw new Error("RESOURCE_REVIEW_NOTE_INVALID");
  }

  return {
    decision,
    note,
    rights: decision === "approve" ? normalizeResourceRightsReviewInput(input) : null
  };
}

function normalizeTagIds(value: unknown): string[] {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value) || value.some((item) => typeof item !== "string")) {
    throw new Error("RESOURCE_SUBMISSION_TAGS_INVALID");
  }
  return [...new Set(value.map((item) => item.trim()).filter(Boolean))].slice(0, 50);
}

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function nullableText(value: unknown): string | null {
  const valueText = text(value);
  return valueText || null;
}

function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}
