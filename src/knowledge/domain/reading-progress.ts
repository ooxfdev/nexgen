export type ReadingProgress = {
  resourceId: string;
  currentPage: number;
  totalPages: number;
  progressPercent: number;
  lastReadAt: string;
};

export function isValidReadingPage(
  currentPage: number,
  totalPages: number
): boolean {
  return (
    Number.isInteger(currentPage) &&
    Number.isInteger(totalPages) &&
    currentPage > 0 &&
    totalPages > 0 &&
    currentPage <= totalPages
  );
}

export function readingProgressPercent(
  currentPage: number,
  totalPages: number
): number {
  if (!isValidReadingPage(currentPage, totalPages)) {
    throw new Error("INVALID_READING_PROGRESS");
  }

  return Math.round((currentPage / totalPages) * 10_000) / 100;
}

export function resumePage(
  storedPage: number | null | undefined,
  totalPages: number
): number {
  if (!Number.isInteger(totalPages) || totalPages < 1) {
    throw new Error("INVALID_READING_TOTAL_PAGES");
  }

  if (!Number.isInteger(storedPage)) return 1;
  return Math.min(totalPages, Math.max(1, storedPage as number));
}
