import { log } from "@/core/observability/logger";
import {
  deleteFavoriteState,
  listFavoriteStates,
  readFavoriteState,
  saveFavoriteState,
  type FavoriteRow
} from "@/infrastructure/supabase/favorites";
import { recordKnowledgeActivityEvent } from "@/infrastructure/supabase/knowledge-analytics";
import type { FavoriteState } from "@/knowledge/domain/favorite";

export type FavoriteLoad<T> = {
  data: T;
  available: boolean;
};

export async function loadUserFavoriteState(
  userId: string,
  resourceId: string
): Promise<FavoriteLoad<FavoriteState | null>> {
  try {
    const row = await readFavoriteState(userId, resourceId);
    return { data: row ? mapState(row) : null, available: true };
  } catch (error) {
    log("error", "knowledge.favorite_read_failed", {
      error,
      userId,
      resourceId
    });
    return { data: null, available: false };
  }
}

export async function loadUserFavoriteStates(
  userId: string
): Promise<FavoriteLoad<FavoriteState[]>> {
  try {
    const rows = await listFavoriteStates(userId);
    return { data: rows.map(mapState), available: true };
  } catch (error) {
    log("error", "knowledge.favorite_list_failed", { error, userId });
    return { data: [], available: false };
  }
}

export async function favoriteUserResource(input: {
  userId: string;
  resourceId: string;
}): Promise<FavoriteState> {
  const state = mapState(await saveFavoriteState(input));
  try {
    await recordKnowledgeActivityEvent({
      eventType: "knowledge.resource.saved",
      userId: input.userId,
      resourceId: input.resourceId,
      saveKind: "favorite"
    });
  } catch (error) {
    log("warn", "knowledge.favorite_analytics_failed", { error, ...input });
  }
  return state;
}

export async function unfavoriteUserResource(
  userId: string,
  resourceId: string
): Promise<void> {
  await deleteFavoriteState(userId, resourceId);
}

function mapState(row: FavoriteRow): FavoriteState {
  return {
    resourceId: row.resourceId,
    favoritedAt: row.favoritedAt
  };
}
