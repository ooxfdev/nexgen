import { createAdminSupabaseClient } from "./admin";

export type ReadingProgressRow = {
  userId: string;
  resourceId: string;
  currentPage: number;
  totalPages: number;
  lastReadAt: string;
};

type DbReadingProgressRow = {
  user_id: string;
  resource_id: string;
  current_page: number;
  total_pages: number;
  last_read_at: string;
};

const readingProgressSelect = [
  "user_id",
  "resource_id",
  "current_page",
  "total_pages",
  "last_read_at"
].join(",");

export async function readReadingProgress(
  userId: string,
  resourceId: string
): Promise<ReadingProgressRow | null> {
  const supabase = createAdminSupabaseClient();
  const { data, error } = await supabase
    .from("resource_reading_progress")
    .select(readingProgressSelect)
    .eq("user_id", userId)
    .eq("resource_id", resourceId)
    .maybeSingle();

  if (error) {
    throw new Error(`READING_PROGRESS_READ_FAILED:${error.message}`);
  }

  return data ? mapRow(data as unknown as DbReadingProgressRow) : null;
}

export async function upsertReadingProgress(input: {
  userId: string;
  resourceId: string;
  currentPage: number;
  totalPages: number;
}): Promise<ReadingProgressRow> {
  const supabase = createAdminSupabaseClient();
  const { data, error } = await supabase
    .from("resource_reading_progress")
    .upsert(
      {
        user_id: input.userId,
        resource_id: input.resourceId,
        current_page: input.currentPage,
        total_pages: input.totalPages,
        last_read_at: new Date().toISOString()
      },
      { onConflict: "user_id,resource_id" }
    )
    .select(readingProgressSelect)
    .single();

  if (error) {
    throw new Error(`READING_PROGRESS_WRITE_FAILED:${error.message}`);
  }

  return mapRow(data as unknown as DbReadingProgressRow);
}

function mapRow(row: DbReadingProgressRow): ReadingProgressRow {
  return {
    userId: row.user_id,
    resourceId: row.resource_id,
    currentPage: row.current_page,
    totalPages: row.total_pages,
    lastReadAt: row.last_read_at
  };
}
