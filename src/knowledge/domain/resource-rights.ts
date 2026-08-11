import {
  isResourceRightsStatus,
  type ResourceRightsStatus
} from "./resource";

export const RESOURCE_RIGHTS_CREATOR_MAX_LENGTH = 240;

export type ResourceRightsReviewInput = {
  rightsStatus: ResourceRightsStatus;
  sourceUrl: string | null;
  originalCreator: string | null;
  rightsVerified: boolean;
};

export type ResourceRightsMetadata = {
  rightsStatus: ResourceRightsStatus;
  sourceUrl: string | null;
  originalCreator: string | null;
  lastVerifiedAt: string | null;
};

export type ResourceRightsIssue =
  | "rights_status_required"
  | "source_url_required"
  | "source_url_invalid"
  | "verification_required";

export function normalizeResourceRightsReviewInput(
  input: Record<string, unknown>
): ResourceRightsReviewInput {
  const rightsStatus = typeof input.rightsStatus === "string" ? input.rightsStatus : "";
  const sourceUrl = nullableText(input.sourceUrl);
  const originalCreator = nullableText(input.originalCreator);
  const rightsVerified = input.rightsVerified === true;

  if (!isResourceRightsStatus(rightsStatus)) {
    throw new Error("RESOURCE_RIGHTS_STATUS_INVALID");
  }
  if (sourceUrl && !isHttpUrl(sourceUrl)) {
    throw new Error("RESOURCE_RIGHTS_SOURCE_URL_INVALID");
  }
  if (rightsStatus !== "owned" && !sourceUrl) {
    throw new Error("RESOURCE_RIGHTS_SOURCE_URL_REQUIRED");
  }
  if (originalCreator && originalCreator.length > RESOURCE_RIGHTS_CREATOR_MAX_LENGTH) {
    throw new Error("RESOURCE_RIGHTS_CREATOR_INVALID");
  }
  if (!rightsVerified) {
    throw new Error("RESOURCE_RIGHTS_VERIFICATION_REQUIRED");
  }

  return {
    rightsStatus,
    sourceUrl,
    originalCreator,
    rightsVerified
  };
}

export function evaluatePublishedRightsMetadata(
  input: ResourceRightsMetadata
): ResourceRightsIssue[] {
  const issues: ResourceRightsIssue[] = [];

  if (!isResourceRightsStatus(input.rightsStatus)) {
    issues.push("rights_status_required");
  }
  if (input.rightsStatus !== "owned") {
    if (!input.sourceUrl) issues.push("source_url_required");
    else if (!isHttpUrl(input.sourceUrl)) issues.push("source_url_invalid");
  } else if (input.sourceUrl && !isHttpUrl(input.sourceUrl)) {
    issues.push("source_url_invalid");
  }
  if (!input.lastVerifiedAt) issues.push("verification_required");

  return issues;
}

export function rightsStatusNeedsExternalSource(status: ResourceRightsStatus): boolean {
  return status !== "owned";
}

function nullableText(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const normalized = value.trim();
  return normalized || null;
}

function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}
