import { log } from "@/core/observability/logger";
import {
  canReadCollection,
  isCanonicalUuid,
  type CollectionInput,
  type ResourceCollection
} from "@/knowledge/domain/collection";
import {
  deleteCollectionItem,
  deleteOwnedCollection,
  insertCollection,
  insertCollectionItem,
  listCollectionItems,
  listCollectionMembershipsForResource,
  listOwnedCollections,
  readCollection,
  readOwnedCollection,
  updateOwnedCollection
} from "@/infrastructure/supabase/collections";
import {
  recordCollectionActivity,
  type CollectionActivityType
} from "@/infrastructure/supabase/collection-activity";
import { recordKnowledgeActivityEvent } from "@/infrastructure/supabase/knowledge-analytics";
import { listPublishedLibraryResourcesByIds } from "./_data";
import type { LibraryResource } from "@/knowledge/application/library-query";

export type CollectionOption = {
  id: string;
  title: string;
  visibility: ResourceCollection["visibility"];
  included: boolean;
};

export type CollectionDetail = {
  collection: ResourceCollection;
  resources: LibraryResource[];
  owner: boolean;
};

export async function loadUserCollections(userId: string) {
  try {
    return { data: await listOwnedCollections(userId), available: true as const };
  } catch (error) {
    log("warn", "knowledge.collection_list_failed", { userId, error });
    return { data: [] as ResourceCollection[], available: false as const };
  }
}

export async function loadUserCollectionOptions(userId: string, resourceId: string) {
  try {
    const collections = await listOwnedCollections(userId);
    const memberships = await listCollectionMembershipsForResource(
      collections.map((collection) => collection.id),
      resourceId
    );
    const included = new Set(memberships.map((membership) => membership.collectionId));

    return {
      data: collections.map<CollectionOption>((collection) => ({
        id: collection.id,
        title: collection.title,
        visibility: collection.visibility,
        included: included.has(collection.id)
      })),
      available: true as const
    };
  } catch (error) {
    log("warn", "knowledge.collection_options_failed", { userId, resourceId, error });
    return { data: [] as CollectionOption[], available: false as const };
  }
}

export async function loadCollectionForViewer(
  viewerUserId: string,
  collectionId: string
): Promise<{ data: CollectionDetail | null; available: boolean }> {
  if (!isCanonicalUuid(collectionId)) {
    return { data: null, available: true };
  }

  try {
    const collection = await readCollection(collectionId);
    if (!collection || !canReadCollection(collection, viewerUserId)) {
      return { data: null, available: true };
    }

    const items = await listCollectionItems(collection.id);
    const visibleResources = await listPublishedLibraryResourcesByIds(
      items.map((item) => item.resourceId)
    );
    const byResource = new Map(visibleResources.map((resource) => [resource.id, resource]));
    const resources = items
      .map((item) => byResource.get(item.resourceId))
      .filter((resource): resource is LibraryResource => resource !== undefined);

    return {
      data: {
        collection,
        resources,
        owner: collection.userId === viewerUserId
      },
      available: true
    };
  } catch (error) {
    log("warn", "knowledge.collection_detail_failed", {
      viewerUserId,
      collectionId,
      error
    });
    return { data: null, available: false };
  }
}

export async function createUserCollection(
  userId: string,
  input: CollectionInput
): Promise<ResourceCollection> {
  const collection = await insertCollection(userId, input);
  await recordActivityBestEffort(userId, "knowledge.collection.created", {
    collectionId: collection.id,
    visibility: collection.visibility
  });
  return collection;
}

export async function updateUserCollection(
  userId: string,
  collectionId: string,
  input: CollectionInput
): Promise<ResourceCollection | null> {
  const collection = await updateOwnedCollection(userId, collectionId, input);
  if (collection) {
    await recordActivityBestEffort(userId, "knowledge.collection.updated", {
      collectionId: collection.id,
      visibility: collection.visibility
    });
  }
  return collection;
}

export async function removeUserCollection(
  userId: string,
  collectionId: string
): Promise<boolean> {
  const collection = await readOwnedCollection(userId, collectionId);
  if (!collection) return false;

  await deleteOwnedCollection(userId, collectionId);
  await recordActivityBestEffort(userId, "knowledge.collection.deleted", {
    collectionId,
    visibility: collection.visibility
  });
  return true;
}

export async function addUserCollectionResource(
  userId: string,
  collectionId: string,
  resourceId: string
): Promise<boolean> {
  const collection = await readOwnedCollection(userId, collectionId);
  if (!collection) return false;

  await insertCollectionItem(collectionId, resourceId);
  await recordActivityBestEffort(userId, "knowledge.collection.resource_added", {
    collectionId,
    resourceId
  });
  try {
    await recordKnowledgeActivityEvent({
      eventType: "knowledge.resource.saved",
      userId,
      resourceId,
      saveKind: "collection"
    });
  } catch (error) {
    log("warn", "knowledge.collection_save_analytics_failed", {
      userId,
      collectionId,
      resourceId,
      error
    });
  }
  return true;
}

export async function removeUserCollectionResource(
  userId: string,
  collectionId: string,
  resourceId: string
): Promise<boolean> {
  const collection = await readOwnedCollection(userId, collectionId);
  if (!collection) return false;

  await deleteCollectionItem(collectionId, resourceId);
  await recordActivityBestEffort(userId, "knowledge.collection.resource_removed", {
    collectionId,
    resourceId
  });
  return true;
}

async function recordActivityBestEffort(
  userId: string,
  eventType: CollectionActivityType,
  payload: Record<string, unknown>
) {
  try {
    await recordCollectionActivity({ userId, eventType, payload });
  } catch (error) {
    log("warn", "knowledge.collection_activity_failed", {
      userId,
      eventType,
      error
    });
  }
}
