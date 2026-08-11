import { isResourceType, type ResourceType } from "./resource";

export const KNOWLEDGE_SAVE_KINDS = ["favorite", "read_later", "collection"] as const;
export type KnowledgeSaveKind = (typeof KNOWLEDGE_SAVE_KINDS)[number];

export const BROKEN_LINK_REVIEW_DECISIONS = ["resolved", "dismissed"] as const;
export type BrokenLinkReviewDecision = (typeof BROKEN_LINK_REVIEW_DECISIONS)[number];

export type KnowledgeClientAnalyticsInput =
  | {
      event: "search";
      queryPresent: boolean;
      page: number;
      type: ResourceType | null;
      category: string | null;
      tag: string | null;
    }
  | {
      event: "resource_open";
      resourceId: string;
    };

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const searchTypes = new Set<ResourceType>([
  "book",
  "pdf",
  "video",
  "article",
  "website",
  "tool"
]);

export function normalizeKnowledgeClientAnalyticsInput(
  input: unknown
): KnowledgeClientAnalyticsInput {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new Error("KNOWLEDGE_ANALYTICS_INPUT_INVALID");
  }

  const record = input as Record<string, unknown>;
  if (record.event === "resource_open") {
    assertExactKeys(record, ["event", "resourceId"]);
    if (typeof record.resourceId !== "string" || !uuidPattern.test(record.resourceId)) {
      throw new Error("KNOWLEDGE_ANALYTICS_RESOURCE_ID_INVALID");
    }
    return { event: "resource_open", resourceId: record.resourceId.toLowerCase() };
  }

  if (record.event === "search") {
    assertExactKeys(record, ["event", "queryPresent", "page", "type", "category", "tag"]);
    if (typeof record.queryPresent !== "boolean") {
      throw new Error("KNOWLEDGE_ANALYTICS_QUERY_STATE_INVALID");
    }
    if (!Number.isInteger(record.page) || (record.page as number) < 1 || (record.page as number) > 10_000) {
      throw new Error("KNOWLEDGE_ANALYTICS_PAGE_INVALID");
    }

    const type = normalizeSearchType(record.type);
    const category = normalizeSlug(record.category, "CATEGORY");
    const tag = normalizeSlug(record.tag, "TAG");
    return {
      event: "search",
      queryPresent: record.queryPresent,
      page: record.page as number,
      type,
      category,
      tag
    };
  }

  throw new Error("KNOWLEDGE_ANALYTICS_EVENT_INVALID");
}

export function normalizeBrokenLinkReviewInput(input: unknown): {
  decision: BrokenLinkReviewDecision;
  note: string | null;
} {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new Error("BROKEN_LINK_REVIEW_INPUT_INVALID");
  }
  const record = input as Record<string, unknown>;
  assertExactKeys(record, ["decision", "note"]);

  if (
    typeof record.decision !== "string" ||
    !BROKEN_LINK_REVIEW_DECISIONS.includes(record.decision as BrokenLinkReviewDecision)
  ) {
    throw new Error("BROKEN_LINK_REVIEW_DECISION_INVALID");
  }

  const note = typeof record.note === "string" ? record.note.trim() : "";
  if (record.note !== undefined && record.note !== null && typeof record.note !== "string") {
    throw new Error("BROKEN_LINK_REVIEW_NOTE_INVALID");
  }
  if (note.length > 2000) {
    throw new Error("BROKEN_LINK_REVIEW_NOTE_TOO_LONG");
  }

  return {
    decision: record.decision as BrokenLinkReviewDecision,
    note: note || null
  };
}

export function isCanonicalAnalyticsUuid(value: string): boolean {
  return uuidPattern.test(value);
}

function normalizeSearchType(value: unknown): ResourceType | null {
  if (value === null || value === undefined || value === "") return null;
  if (typeof value !== "string" || !isResourceType(value) || !searchTypes.has(value)) {
    throw new Error("KNOWLEDGE_ANALYTICS_SEARCH_TYPE_INVALID");
  }
  return value;
}

function normalizeSlug(value: unknown, label: "CATEGORY" | "TAG"): string | null {
  if (value === null || value === undefined || value === "") return null;
  if (typeof value !== "string") {
    throw new Error(`KNOWLEDGE_ANALYTICS_${label}_INVALID`);
  }
  const normalized = value.trim().toLowerCase();
  if (normalized.length > 100 || !slugPattern.test(normalized)) {
    throw new Error(`KNOWLEDGE_ANALYTICS_${label}_INVALID`);
  }
  return normalized;
}

function assertExactKeys(record: Record<string, unknown>, allowed: string[]) {
  if (Object.keys(record).some((key) => !allowed.includes(key))) {
    throw new Error("KNOWLEDGE_ANALYTICS_UNEXPECTED_FIELD");
  }
}
