import { log } from "@/core/observability/logger";
import {
  readReadingProgress,
  upsertReadingProgress
} from "@/infrastructure/supabase/reading-progress";
import { recordKnowledgeActivityEvent } from "@/infrastructure/supabase/knowledge-analytics";
import {
  isValidReadingPage,
  readingProgressPercent,
  resumePage,
  type ReadingProgress
} from "@/knowledge/domain/reading-progress";

export async function getUserReadingProgress(
  userId: string,
  resourceId: string,
  totalPages: number
): Promise<ReadingProgress | null> {
  try {
    const stored = await readReadingProgress(userId, resourceId);
    if (!stored) return null;

    const currentPage = resumePage(stored.currentPage, totalPages);
    return {
      resourceId,
      currentPage,
      totalPages,
      progressPercent: readingProgressPercent(currentPage, totalPages),
      lastReadAt: stored.lastReadAt
    };
  } catch (error) {
    log("error", "knowledge.reading_progress_read_failed", {
      error,
      userId,
      resourceId
    });
    return null;
  }
}

export async function saveUserReadingProgress(input: {
  userId: string;
  resourceId: string;
  currentPage: number;
  totalPages: number;
}): Promise<ReadingProgress> {
  if (!isValidReadingPage(input.currentPage, input.totalPages)) {
    throw new Error("INVALID_READING_PROGRESS");
  }

  const stored = await upsertReadingProgress(input);
  const progress: ReadingProgress = {
    resourceId: stored.resourceId,
    currentPage: stored.currentPage,
    totalPages: stored.totalPages,
    progressPercent: readingProgressPercent(
      stored.currentPage,
      stored.totalPages
    ),
    lastReadAt: stored.lastReadAt
  };

  if (progress.progressPercent === 100) {
    try {
      await recordKnowledgeActivityEvent({
        eventType: "knowledge.resource.completed",
        userId: input.userId,
        resourceId: input.resourceId
      });
    } catch (error) {
      log("warn", "knowledge.reading_completion_analytics_failed", {
        error,
        userId: input.userId,
        resourceId: input.resourceId
      });
    }
  }

  return progress;
}
