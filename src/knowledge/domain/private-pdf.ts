import type {
  ResourceRightsStatus,
  ResourceType
} from "@/knowledge/domain/resource";

export const PRIVATE_PDF_BUCKET = "knowledge-private";
export const PRIVATE_PDF_ACCESS_TTL_SECONDS = 300;

const resourceIdPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export type PrivatePdfDescriptor = {
  resourceId: string;
  pageCount: number;
  objectPath: string;
};

export function isResourceId(value: string): boolean {
  return resourceIdPattern.test(value);
}

export function privatePdfObjectPath(resourceId: string): string {
  if (!isResourceId(resourceId)) {
    throw new Error("INVALID_RESOURCE_ID");
  }
  return `resources/${resourceId}/document.pdf`;
}

export function canServePrivatePdf(input: {
  id: string;
  type: ResourceType;
  rightsStatus: ResourceRightsStatus;
  available: boolean;
  pageCount: number | null;
}): input is typeof input & { pageCount: number } {
  return (
    isResourceId(input.id) &&
    input.type === "pdf" &&
    input.rightsStatus !== "external" &&
    input.available &&
    Number.isInteger(input.pageCount) &&
    (input.pageCount ?? 0) > 0
  );
}

export function toPrivatePdfDescriptor(input: {
  id: string;
  type: ResourceType;
  rightsStatus: ResourceRightsStatus;
  available: boolean;
  pageCount: number | null;
}): PrivatePdfDescriptor | null {
  if (!canServePrivatePdf(input)) return null;
  return {
    resourceId: input.id,
    pageCount: input.pageCount,
    objectPath: privatePdfObjectPath(input.id)
  };
}
