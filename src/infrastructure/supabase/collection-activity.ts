import { createAdminSupabaseClient } from "./admin";

export type CollectionActivityType =
  | "knowledge.collection.created"
  | "knowledge.collection.updated"
  | "knowledge.collection.deleted"
  | "knowledge.collection.resource_added"
  | "knowledge.collection.resource_removed";

export async function recordCollectionActivity(input: {
  userId: string;
  eventType: CollectionActivityType;
  payload: Record<string, unknown>;
}): Promise<void> {
  const supabase = createAdminSupabaseClient();
  const { error } = await supabase.from("activity_events").insert({
    user_id: input.userId,
    event_type: input.eventType,
    payload: input.payload
  });

  if (error) throw new Error(`COLLECTION_ACTIVITY_WRITE_FAILED:${error.message}`);
}
