import { createAdminSupabaseClient } from "./admin";

export type ReadLaterRow = {
  userId: string;
  resourceId: string;
  status: string;
  savedAt: string;
  statusChangedAt: string;
};

type DbReadLaterRow = {
  user_id: string;
  resource_id: string;
  status: string;
  saved_at: string;
  status_changed_at: string;
};

const readLaterSelect = [
  "user_id",
  "resource_id",
  "status",
  "saved_at",
  "status_changed_at"
].join(",");

export async function readReadLaterState(
  userId: string,
  resourceId: string
): Promise<ReadLaterRow | null> {
  const supabase = createAdminSupabaseClient();
  const { data, error } = await supabase
    .from("resource_read_later")
    .select(readLaterSelect)
    .eq("user_id", userId)
    .eq("resource_id", resourceId)
    .maybeSingle();

  if (error) throw new Error(`READ_LATER_READ_FAILED:${error.message}`);
  return data ? mapRow(data as unknown as DbReadLaterRow) : null;
}

export async function listReadLaterStates(userId: string): Promise<ReadLaterRow[]> {
  const supabase = createAdminSupabaseClient();
  const { data, error } = await supabase
    .from("resource_read_later")
    .select(readLaterSelect)
    .eq("user_id", userId)
    .order("status_changed_at", { ascending: false })
    .limit(500);

  if (error) throw new Error(`READ_LATER_LIST_FAILED:${error.message}`);
  return ((data ?? []) as unknown as DbReadLaterRow[]).map(mapRow);
}

export async function saveReadLaterState(input: {
  userId: string;
  resourceId: string;
  status: string;
}): Promise<ReadLaterRow> {
  const supabase = createAdminSupabaseClient();
  const now = new Date().toISOString();
  const { error } = await supabase.from("resource_read_later").upsert(
    {
      user_id: input.userId,
      resource_id: input.resourceId,
      status: input.status,
      saved_at: now,
      status_changed_at: now
    },
    {
      onConflict: "user_id,resource_id",
      ignoreDuplicates: true
    }
  );

  if (error) throw new Error(`READ_LATER_SAVE_FAILED:${error.message}`);
  const stored = await readReadLaterState(input.userId, input.resourceId);
  if (!stored) throw new Error("READ_LATER_SAVE_MISSING_ROW");
  return stored;
}

export async function updateReadLaterStatus(input: {
  userId: string;
  resourceId: string;
  status: string;
  expectedStatus?: string;
}): Promise<ReadLaterRow | null> {
  const supabase = createAdminSupabaseClient();
  let query = supabase
    .from("resource_read_later")
    .update({
      status: input.status,
      status_changed_at: new Date().toISOString()
    })
    .eq("user_id", input.userId)
    .eq("resource_id", input.resourceId);

  if (input.expectedStatus) query = query.eq("status", input.expectedStatus);

  const { data, error } = await query.select(readLaterSelect).maybeSingle();
  if (error) throw new Error(`READ_LATER_UPDATE_FAILED:${error.message}`);
  return data ? mapRow(data as unknown as DbReadLaterRow) : null;
}

export async function deleteReadLaterState(
  userId: string,
  resourceId: string
): Promise<void> {
  const supabase = createAdminSupabaseClient();
  const { error } = await supabase
    .from("resource_read_later")
    .delete()
    .eq("user_id", userId)
    .eq("resource_id", resourceId);

  if (error) throw new Error(`READ_LATER_DELETE_FAILED:${error.message}`);
}

function mapRow(row: DbReadLaterRow): ReadLaterRow {
  return {
    userId: row.user_id,
    resourceId: row.resource_id,
    status: row.status,
    savedAt: row.saved_at,
    statusChangedAt: row.status_changed_at
  };
}
