export const RESOURCE_TYPES = [
  "book",
  "pdf",
  "article",
  "video",
  "website",
  "research",
  "guide",
  "tool",
  "template"
] as const;

export const RESOURCE_RIGHTS_STATUSES = [
  "external",
  "owned",
  "licensed",
  "public_domain",
  "open_license",
  "permission_received"
] as const;

export const RESOURCE_STATUSES = [
  "draft",
  "pending_review",
  "needs_changes",
  "published",
  "rejected",
  "archived"
] as const;

export const RESOURCE_VISIBILITIES = [
  "public",
  "members",
  "reviewers"
] as const;

export type ResourceType = (typeof RESOURCE_TYPES)[number];
export type ResourceRightsStatus = (typeof RESOURCE_RIGHTS_STATUSES)[number];
export type ResourceStatus = (typeof RESOURCE_STATUSES)[number];
export type ResourceVisibility = (typeof RESOURCE_VISIBILITIES)[number];

export type ResourceRecord = {
  id: string;
  type: ResourceType;
  title: string;
  description: string | null;
  sourceUrl: string | null;
  originalCreator: string | null;
  coverUrl: string | null;
  categoryId: string | null;
  language: string;
  rightsStatus: ResourceRightsStatus;
  status: ResourceStatus;
  visibility: ResourceVisibility;
  lastVerifiedAt: string | null;
  createdByUserId: string | null;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
};

export type ResourceInput = {
  type: string;
  title: string;
  description?: string | null;
  sourceUrl?: string | null;
  originalCreator?: string | null;
  coverUrl?: string | null;
  categoryId?: string | null;
  language: string;
  rightsStatus: string;
  status: string;
  visibility: string;
  lastVerifiedAt?: string | null;
};

const resourceTypeSet = new Set<string>(RESOURCE_TYPES);
const rightsStatusSet = new Set<string>(RESOURCE_RIGHTS_STATUSES);
const resourceStatusSet = new Set<string>(RESOURCE_STATUSES);
const resourceVisibilitySet = new Set<string>(RESOURCE_VISIBILITIES);

export function isResourceType(value: string): value is ResourceType {
  return resourceTypeSet.has(value);
}

export function isResourceRightsStatus(
  value: string
): value is ResourceRightsStatus {
  return rightsStatusSet.has(value);
}

export function isResourceStatus(value: string): value is ResourceStatus {
  return resourceStatusSet.has(value);
}

export function isResourceVisibility(
  value: string
): value is ResourceVisibility {
  return resourceVisibilitySet.has(value);
}

function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

export function validateResourceInput(input: ResourceInput): string[] {
  const errors: string[] = [];

  if (!isResourceType(input.type)) errors.push("invalid_type");
  if (!input.title.trim()) errors.push("title_required");
  if (!input.language.trim()) errors.push("language_required");
  if (!isResourceRightsStatus(input.rightsStatus)) {
    errors.push("invalid_rights_status");
  }
  if (!isResourceStatus(input.status)) errors.push("invalid_status");
  if (!isResourceVisibility(input.visibility)) {
    errors.push("invalid_visibility");
  }

  if (input.sourceUrl && !isHttpUrl(input.sourceUrl)) {
    errors.push("invalid_source_url");
  }
  if (input.coverUrl && !isHttpUrl(input.coverUrl)) {
    errors.push("invalid_cover_url");
  }
  if (input.rightsStatus === "external" && !input.sourceUrl) {
    errors.push("external_source_url_required");
  }

  return errors;
}
