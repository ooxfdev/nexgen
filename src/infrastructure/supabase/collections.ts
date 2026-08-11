import { createAdminSupabaseClient } from "./admin";
import {
  isCollectionVisibility,
  type CollectionInput,
  type ResourceCollection,
  type ResourceCollectionItem
} from "@/knowledge/domain/collection";

type DbCollectionRow = {
  id: string;
  user_id: string;
  title: string;
  description: string | null;
  visibility: string;
  created_at: string;
  updated_at: string;
};

type DbCollectionItemRow = {
  collection_id: string;
  resource_id: string;
  added_at: string;
};

const collectionSelect = [
  "id",
  "user_id",
  "title",
  "description",
  "visibility",
  "created_at",
  "updated_at"
].join(",");

const itemSelect = ["collection_id", "resource_id", "added_at"].join(",");

export async function listOwnedCollections(userId: string): Promise<ResourceCollection[]> {
  const supabase = createAdminSupabaseClient();
  const { data, error } = await supabase
    .from("resource_collections")
    .select(collectionSelect)
    .eq("user_id", userId)
    .order("updated_at", { ascending: false })
    .limit(100);

  if (error) throw new Error(`COLLECTION_LIST_FAILED:${error.message}`);
  return ((data ?? []) as unknown as DbCollectionRow[]).map(mapCollection);
}

export async function readCollection(collectionId: string): Promise<ResourceCollection | null> {
  const supabase = createAdminSupabaseClient();
  const { data, error } = await supabase
    .from("resource_collections")
    .select(collectionSelect)
    .eq("id", collectionId)
    .maybeSingle();

  if (error) throw new Error(`COLLECTION_READ_FAILED:${error.message}`);
  return data ? mapCollection(data as unknown as DbCollectionRow) : null;
}

export async function readOwnedCollection(
  userId: string,
  collectionId: string
): Promise<ResourceCollection | null> {
  const supabase = createAdminSupabaseClient();
  const { data, error } = await supabase
    .from("resource_collections")
    .select(collectionSelect)
    .eq("id", collectionId)
    .eq("user_id", userId)
    .maybeSingle();

  if (error) throw new Error(`COLLECTION_OWNER_READ_FAILED:${error.message}`);
  return data ? mapCollection(data as unknown as DbCollectionRow) : null;
}

export async function insertCollection(
  userId: string,
  input: CollectionInput
): Promise<ResourceCollection> {
  const supabase = createAdminSupabaseClient();
  const { data, error } = await supabase
    .from("resource_collections")
    .insert({
      user_id: userId,
      title: input.title,
      description: input.description,
      visibility: input.visibility
    })
    .select(collectionSelect)
    .single();

  if (error) throw new Error(`COLLECTION_CREATE_FAILED:${error.message}`);
  return mapCollection(data as unknown as DbCollectionRow);
}

export async function updateOwnedCollection(
  userId: string,
  collectionId: string,
  input: CollectionInput
): Promise<ResourceCollection | null> {
  const supabase = createAdminSupabaseClient();
  const { data, error } = await supabase
    .from("resource_collections")
    .update({
      title: input.title,
      description: input.description,
      visibility: input.visibility
    })
    .eq("id", collectionId)
    .eq("user_id", userId)
    .select(collectionSelect)
    .maybeSingle();

  if (error) throw new Error(`COLLECTION_UPDATE_FAILED:${error.message}`);
  return data ? mapCollection(data as unknown as DbCollectionRow) : null;
}

export async function deleteOwnedCollection(
  userId: string,
  collectionId: string
): Promise<void> {
  const supabase = createAdminSupabaseClient();
  const { error } = await supabase
    .from("resource_collections")
    .delete()
    .eq("id", collectionId)
    .eq("user_id", userId);

  if (error) throw new Error(`COLLECTION_DELETE_FAILED:${error.message}`);
}

export async function listCollectionItems(
  collectionId: string
): Promise<ResourceCollectionItem[]> {
  const supabase = createAdminSupabaseClient();
  const { data, error } = await supabase
    .from("resource_collection_items")
    .select(itemSelect)
    .eq("collection_id", collectionId)
    .order("added_at", { ascending: false })
    .limit(500);

  if (error) throw new Error(`COLLECTION_ITEMS_LIST_FAILED:${error.message}`);
  return ((data ?? []) as unknown as DbCollectionItemRow[]).map(mapItem);
}

export async function listCollectionMembershipsForResource(
  collectionIds: string[],
  resourceId: string
): Promise<ResourceCollectionItem[]> {
  if (collectionIds.length === 0) return [];

  const supabase = createAdminSupabaseClient();
  const { data, error } = await supabase
    .from("resource_collection_items")
    .select(itemSelect)
    .in("collection_id", collectionIds)
    .eq("resource_id", resourceId)
    .limit(100);

  if (error) throw new Error(`COLLECTION_MEMBERSHIP_LIST_FAILED:${error.message}`);
  return ((data ?? []) as unknown as DbCollectionItemRow[]).map(mapItem);
}

export async function insertCollectionItem(
  collectionId: string,
  resourceId: string
): Promise<ResourceCollectionItem> {
  const supabase = createAdminSupabaseClient();
  const { error } = await supabase.from("resource_collection_items").upsert(
    {
      collection_id: collectionId,
      resource_id: resourceId
    },
    {
      onConflict: "collection_id,resource_id",
      ignoreDuplicates: true
    }
  );

  if (error) throw new Error(`COLLECTION_ITEM_CREATE_FAILED:${error.message}`);

  const { data, error: readError } = await supabase
    .from("resource_collection_items")
    .select(itemSelect)
    .eq("collection_id", collectionId)
    .eq("resource_id", resourceId)
    .maybeSingle();

  if (readError) throw new Error(`COLLECTION_ITEM_READ_FAILED:${readError.message}`);
  if (!data) throw new Error("COLLECTION_ITEM_CREATE_MISSING_ROW");
  return mapItem(data as unknown as DbCollectionItemRow);
}

export async function deleteCollectionItem(
  collectionId: string,
  resourceId: string
): Promise<void> {
  const supabase = createAdminSupabaseClient();
  const { error } = await supabase
    .from("resource_collection_items")
    .delete()
    .eq("collection_id", collectionId)
    .eq("resource_id", resourceId);

  if (error) throw new Error(`COLLECTION_ITEM_DELETE_FAILED:${error.message}`);
}

function mapCollection(row: DbCollectionRow): ResourceCollection {
  if (!isCollectionVisibility(row.visibility)) {
    throw new Error(`COLLECTION_INVALID_VISIBILITY:${row.visibility}`);
  }

  return {
    id: row.id,
    userId: row.user_id,
    title: row.title,
    description: row.description,
    visibility: row.visibility,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

function mapItem(row: DbCollectionItemRow): ResourceCollectionItem {
  return {
    collectionId: row.collection_id,
    resourceId: row.resource_id,
    addedAt: row.added_at
  };
}
