import { log } from "@/core/observability/logger";
import {
  deleteReadLaterState,
  listReadLaterStates,
  readReadLaterState,
  saveReadLaterState,
  updateReadLaterStatus,
  type ReadLaterRow
} from "@/infrastructure/supabase/read-later";
import { recordKnowledgeActivityEvent } from "@/infrastructure/supabase/knowledge-analytics";
import {
  advanceReadLaterStatusFromProgress,
  initialReadLaterStatus,
  isReadLaterStatus,
  type ReadLaterState,
  type ReadLaterStatus
} from "@/knowledge/domain/read-later";

export type ReadLaterLoad<T> = {
  data: T;
  available: boolean;
};

export async function loadUserReadLaterState(
  userId: string,
  resourceId: string
): Promise<ReadLaterLoad<ReadLaterState | null>> {
  try {
    const row = await readReadLaterState(userId, resourceId);
    return { data: row ? mapState(row) : null, available: true };
  } catch (error) {
    log("error", "knowledge.read_later_read_failed", {
      error,
      userId,
      resourceId
    });
    return { data: null, available: false };
  }
}

export async function loadUserReadLaterStates(
  userId: string
): Promise<ReadLaterLoad<ReadLaterState[]>> {
  try {
    const rows = await listReadLaterStates(userId);
    return { data: rows.map(mapState), available: true };
  } catch (error) {
    log("error", "knowledge.read_later_list_failed", { error, userId });
    return { data: [], available: false };
  }
}

export async function saveUserReadLater(input: {
  userId: string;
  resourceId: string;
  progressPercent?: number | null;
}): Promise<ReadLaterState> {
  const row = await saveReadLaterState({
    userId: input.userId,
    resourceId: input.resourceId,
    status: initialReadLaterStatus(input.progressPercent)
  });
  try {
    await recordKnowledgeActivityEvent({
      eventType: "knowledge.resource.saved",
      userId: input.userId,
      resourceId: input.resourceId,
      saveKind: "read_later"
    });
  } catch (error) {
    log("warn", "knowledge.read_later_analytics_failed", {
      error,
      userId: input.userId,
      resourceId: input.resourceId
    });
  }
  return mapState(row);
}

export async function setUserReadLaterStatus(input: {
  userId: string;
  resourceId: string;
  status: ReadLaterStatus;
}): Promise<ReadLaterState> {
  if (!isReadLaterStatus(input.status)) throw new Error("INVALID_READ_LATER_STATUS");
  const row = await updateReadLaterStatus(input);
  if (!row) throw new Error("READ_LATER_NOT_FOUND");
  return mapState(row);
}

export async function removeUserReadLater(
  userId: string,
  resourceId: string
): Promise<void> {
  await deleteReadLaterState(userId, resourceId);
}

export async function synchronizeReadLaterFromProgress(input: {
  userId: string;
  resourceId: string;
  progressPercent: number;
}): Promise<void> {
  try {
    const stored = await readReadLaterState(input.userId, input.resourceId);
    if (!stored) return;
    const current = mapState(stored);
    const nextStatus = advanceReadLaterStatusFromProgress(
      current.status,
      input.progressPercent
    );
    if (nextStatus === current.status) return;

    await updateReadLaterStatus({
      userId: input.userId,
      resourceId: input.resourceId,
      status: nextStatus,
      expectedStatus: current.status
    });
  } catch (error) {
    log("warn", "knowledge.read_later_progress_sync_failed", {
      error,
      userId: input.userId,
      resourceId: input.resourceId,
      progressPercent: input.progressPercent
    });
  }
}

function mapState(row: ReadLaterRow): ReadLaterState {
  if (!isReadLaterStatus(row.status)) {
    throw new Error(`READ_LATER_INVALID_STATUS:${row.status}`);
  }
  return {
    resourceId: row.resourceId,
    status: row.status,
    savedAt: row.savedAt,
    statusChangedAt: row.statusChangedAt
  };
}
