export const READ_LATER_STATUSES = [
  "unread",
  "reading",
  "completed",
  "archived"
] as const;

export type ReadLaterStatus = (typeof READ_LATER_STATUSES)[number];

export type ReadLaterState = {
  resourceId: string;
  status: ReadLaterStatus;
  savedAt: string;
  statusChangedAt: string;
};

export function isReadLaterStatus(value: unknown): value is ReadLaterStatus {
  return (
    typeof value === "string" &&
    READ_LATER_STATUSES.includes(value as ReadLaterStatus)
  );
}

export function initialReadLaterStatus(
  progressPercent?: number | null
): ReadLaterStatus {
  if (progressPercent === null || progressPercent === undefined) return "unread";
  if (!Number.isFinite(progressPercent) || progressPercent < 0 || progressPercent > 100) {
    throw new Error("INVALID_READING_PROGRESS_PERCENT");
  }
  return progressPercent >= 100 ? "completed" : "reading";
}

export function advanceReadLaterStatusFromProgress(
  currentStatus: ReadLaterStatus,
  progressPercent: number
): ReadLaterStatus {
  if (!isReadLaterStatus(currentStatus)) {
    throw new Error("INVALID_READ_LATER_STATUS");
  }
  if (!Number.isFinite(progressPercent) || progressPercent < 0 || progressPercent > 100) {
    throw new Error("INVALID_READING_PROGRESS_PERCENT");
  }

  if (currentStatus === "archived" || currentStatus === "completed") {
    return currentStatus;
  }
  if (progressPercent >= 100) return "completed";
  return "reading";
}
