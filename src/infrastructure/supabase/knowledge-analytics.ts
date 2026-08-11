import { createAdminSupabaseClient } from "@/infrastructure/supabase/admin";
import type {
  BrokenLinkReviewDecision,
  KnowledgeSaveKind
} from "@/knowledge/domain/knowledge-analytics";
import type { ResourceType } from "@/knowledge/domain/resource";

export type KnowledgeAnalyticsSummary = {
  windowDays: number;
  searches: number;
  resourceOpens: number;
  saves: number;
  completions: number;
  brokenLinkReports: number;
  openBrokenLinkReports: number;
  popularCategories: Array<{
    slug: string;
    name: string;
    interactions: number;
  }>;
};

export type OpenBrokenLinkReport = {
  resourceId: string;
  title: string;
  sourceUrl: string;
  reportCount: number;
  firstReportedAt: string;
  lastReportedAt: string;
};

type KnowledgeActivityInput =
  | {
      eventType: "knowledge.search.performed";
      userId: string;
      queryPresent: boolean;
      page: number;
      type: ResourceType | null;
      category: string | null;
      tag: string | null;
    }
  | {
      eventType: "knowledge.resource.opened";
      userId: string;
      resourceId: string;
    }
  | {
      eventType: "knowledge.resource.saved";
      userId: string;
      resourceId: string;
      saveKind: KnowledgeSaveKind;
    }
  | {
      eventType: "knowledge.resource.completed";
      userId: string;
      resourceId: string;
    };

export async function recordKnowledgeActivityEvent(input: KnowledgeActivityInput) {
  const supabase = createAdminSupabaseClient();
  const payload = buildPayload(input);
  const { error } = await supabase.from("activity_events").insert({
    user_id: input.userId,
    event_type: input.eventType,
    payload
  });

  if (!error) return true;
  if (input.eventType === "knowledge.resource.completed" && error.code === "23505") {
    return false;
  }
  throw new Error(`KNOWLEDGE_ANALYTICS_EVENT_WRITE_FAILED:${error.message}`);
}

export async function createResourceBrokenLinkReport(userId: string, resourceId: string) {
  const supabase = createAdminSupabaseClient();
  const { data, error } = await supabase.rpc("create_resource_broken_link_report", {
    p_user_id: userId,
    p_resource_id: resourceId
  });
  if (error) {
    throw new Error(`BROKEN_LINK_REPORT_CREATE_FAILED:${error.message}`);
  }

  const record = (data ?? {}) as Record<string, unknown>;
  return {
    reportId: typeof record.reportId === "string" ? record.reportId : null,
    created: record.created === true
  };
}

export async function reviewResourceBrokenLinkReports(input: {
  resourceId: string;
  reviewerUserId: string;
  decision: BrokenLinkReviewDecision;
  note: string | null;
}) {
  const supabase = createAdminSupabaseClient();
  const { data, error } = await supabase.rpc("review_resource_broken_link_reports", {
    p_resource_id: input.resourceId,
    p_reviewer_user_id: input.reviewerUserId,
    p_decision: input.decision,
    p_note: input.note
  });
  if (error) {
    throw new Error(`BROKEN_LINK_REPORT_REVIEW_FAILED:${error.message}`);
  }
  return typeof data === "number" ? data : Number(data ?? 0);
}

export async function getKnowledgeAnalyticsSummary(
  windowDays = 30
): Promise<KnowledgeAnalyticsSummary> {
  const supabase = createAdminSupabaseClient();
  const { data, error } = await supabase.rpc("knowledge_analytics_summary_v1", {
    p_days: windowDays
  });
  if (error) {
    throw new Error(`KNOWLEDGE_ANALYTICS_SUMMARY_FAILED:${error.message}`);
  }

  const record = (data ?? {}) as Record<string, unknown>;
  const categories = Array.isArray(record.popularCategories)
    ? record.popularCategories
    : [];

  return {
    windowDays: numberValue(record.windowDays, windowDays),
    searches: numberValue(record.searches),
    resourceOpens: numberValue(record.resourceOpens),
    saves: numberValue(record.saves),
    completions: numberValue(record.completions),
    brokenLinkReports: numberValue(record.brokenLinkReports),
    openBrokenLinkReports: numberValue(record.openBrokenLinkReports),
    popularCategories: categories
      .map((value) => {
        if (!value || typeof value !== "object" || Array.isArray(value)) return null;
        const category = value as Record<string, unknown>;
        if (typeof category.slug !== "string" || typeof category.name !== "string") return null;
        return {
          slug: category.slug,
          name: category.name,
          interactions: numberValue(category.interactions)
        };
      })
      .filter((value): value is KnowledgeAnalyticsSummary["popularCategories"][number] => value !== null)
  };
}

export async function listOpenResourceBrokenLinkReports(
  limit = 50
): Promise<OpenBrokenLinkReport[]> {
  const supabase = createAdminSupabaseClient();
  const { data, error } = await supabase.rpc("list_open_resource_broken_link_reports_v1", {
    p_limit: limit
  });
  if (error) {
    throw new Error(`BROKEN_LINK_REPORT_LIST_FAILED:${error.message}`);
  }

  return ((data ?? []) as Array<Record<string, unknown>>)
    .map((row) => {
      if (
        typeof row.resource_id !== "string" ||
        typeof row.title !== "string" ||
        typeof row.source_url !== "string" ||
        typeof row.first_reported_at !== "string" ||
        typeof row.last_reported_at !== "string"
      ) {
        return null;
      }
      return {
        resourceId: row.resource_id,
        title: row.title,
        sourceUrl: row.source_url,
        reportCount: numberValue(row.report_count),
        firstReportedAt: row.first_reported_at,
        lastReportedAt: row.last_reported_at
      };
    })
    .filter((value): value is OpenBrokenLinkReport => value !== null);
}

function buildPayload(input: KnowledgeActivityInput): Record<string, unknown> {
  switch (input.eventType) {
    case "knowledge.search.performed":
      return {
        queryPresent: input.queryPresent,
        page: input.page,
        type: input.type,
        category: input.category,
        tag: input.tag
      };
    case "knowledge.resource.opened":
      return { resourceId: input.resourceId };
    case "knowledge.resource.saved":
      return { resourceId: input.resourceId, saveKind: input.saveKind };
    case "knowledge.resource.completed":
      return { resourceId: input.resourceId };
  }
}

function numberValue(value: unknown, fallback = 0): number {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return fallback;
}
