export const COLLECTION_VISIBILITIES = ["private", "unlisted", "public"] as const;
export type CollectionVisibility = (typeof COLLECTION_VISIBILITIES)[number];

export const COLLECTION_TITLE_MAX_LENGTH = 120;
export const COLLECTION_DESCRIPTION_MAX_LENGTH = 1000;

export type ResourceCollection = {
  id: string;
  userId: string;
  title: string;
  description: string | null;
  visibility: CollectionVisibility;
  createdAt: string;
  updatedAt: string;
};

export type ResourceCollectionItem = {
  collectionId: string;
  resourceId: string;
  addedAt: string;
};

export type CollectionInput = {
  title: string;
  description: string | null;
  visibility: CollectionVisibility;
};

export function isCollectionVisibility(value: unknown): value is CollectionVisibility {
  return typeof value === "string" && COLLECTION_VISIBILITIES.includes(value as CollectionVisibility);
}

export function isCanonicalUuid(value: unknown): value is string {
  return (
    typeof value === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value)
  );
}

export function normalizeCollectionInput(input: {
  title?: unknown;
  description?: unknown;
  visibility?: unknown;
}): CollectionInput {
  if (typeof input.title !== "string") {
    throw new Error("COLLECTION_TITLE_REQUIRED");
  }

  const title = input.title.trim();
  if (!title || title.length > COLLECTION_TITLE_MAX_LENGTH) {
    throw new Error("COLLECTION_TITLE_INVALID");
  }

  let description: string | null = null;
  if (input.description !== undefined && input.description !== null) {
    if (typeof input.description !== "string") {
      throw new Error("COLLECTION_DESCRIPTION_INVALID");
    }
    const normalized = input.description.trim();
    if (normalized.length > COLLECTION_DESCRIPTION_MAX_LENGTH) {
      throw new Error("COLLECTION_DESCRIPTION_INVALID");
    }
    description = normalized || null;
  }

  if (!isCollectionVisibility(input.visibility)) {
    throw new Error("COLLECTION_VISIBILITY_INVALID");
  }

  return { title, description, visibility: input.visibility };
}

export function canReadCollection(
  collection: Pick<ResourceCollection, "userId" | "visibility">,
  viewerUserId: string
) {
  return collection.userId === viewerUserId || collection.visibility !== "private";
}
