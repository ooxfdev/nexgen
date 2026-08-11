import {
  readReadingProgress,
  upsertReadingProgress
} from "@/infrastructure/supabase/reading-progress";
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
  return {
    resourceId: stored.resourceId,
    currentPage: stored.currentPage,
    totalPages: stored.totalPages,
    progressPercent: readingProgressPercent(
      stored.currentPage,
      stored.totalPages
    ),
    lastReadAt: stored.lastReadAt
  };
}
