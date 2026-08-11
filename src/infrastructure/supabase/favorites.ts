import { createAdminSupabaseClient } from "./admin";

export type FavoriteRow = {
  userId: string;
  resourceId: string;
  favoritedAt: string;
};

type DbFavoriteRow = {
  user_id: string;
  resource_id: string;
  favorited_at: string;
};

const favoriteSelect = ["user_id", "resource_id", "favorited_at"].join(",");

export async function readFavoriteState(
  userId: string,
  resourceId: string
): Promise<FavoriteRow | null> {
  const supabase = createAdminSupabaseClient();
  const { data, error } = await supabase
    .from("resource_favorites")
    .select(favoriteSelect)
    .eq("user_id", userId)
    .eq("resource_id", resourceId)
    .maybeSingle();

  if (error) throw new Error(`FAVORITE_READ_FAILED:${error.message}`);
  return data ? mapRow(data as unknown as DbFavoriteRow) : null;
}

export async function listFavoriteStates(userId: string): Promise<FavoriteRow[]> {
  const supabase = createAdminSupabaseClient();
  const { data, error } = await supabase
    .from("resource_favorites")
    .select(favoriteSelect)
    .eq("user_id", userId)
    .order("favorited_at", { ascending: false })
    .limit(500);

  if (error) throw new Error(`FAVORITE_LIST_FAILED:${error.message}`);
  return ((data ?? []) as unknown as DbFavoriteRow[]).map(mapRow);
}

export async function saveFavoriteState(input: {
  userId: string;
  resourceId: string;
}): Promise<FavoriteRow> {
  const supabase = createAdminSupabaseClient();
  const { error } = await supabase.from("resource_favorites").upsert(
    {
      user_id: input.userId,
      resource_id: input.resourceId
    },
    {
      onConflict: "user_id,resource_id",
      ignoreDuplicates: true
    }
  );

  if (error) throw new Error(`FAVORITE_SAVE_FAILED:${error.message}`);
  const stored = await readFavoriteState(input.userId, input.resourceId);
  if (!stored) throw new Error("FAVORITE_SAVE_MISSING_ROW");
  return stored;
}

export async function deleteFavoriteState(
  userId: string,
  resourceId: string
): Promise<void> {
  const supabase = createAdminSupabaseClient();
  const { error } = await supabase
    .from("resource_favorites")
    .delete()
    .eq("user_id", userId)
    .eq("resource_id", resourceId);

  if (error) throw new Error(`FAVORITE_DELETE_FAILED:${error.message}`);
}

function mapRow(row: DbFavoriteRow): FavoriteRow {
  return {
    userId: row.user_id,
    resourceId: row.resource_id,
    favoritedAt: row.favorited_at
  };
}
