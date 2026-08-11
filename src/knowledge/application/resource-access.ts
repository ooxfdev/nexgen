import { hasPermission } from "@/core/permissions/engine";
import type { Permission } from "@/core/permissions/types";
import type {
  ResourceStatus,
  ResourceVisibility
} from "@/knowledge/domain/resource";

export type ResourceAccessDescriptor = {
  status: ResourceStatus;
  visibility: ResourceVisibility;
  deletedAt?: string | null;
};

export function canReadResource(
  resource: ResourceAccessDescriptor,
  permissions: readonly Permission[]
): boolean {
  if (resource.deletedAt) return false;

  // Draft/review states are never visible through the normal library path.
  if (resource.status !== "published") {
    return hasPermission(permissions, "knowledge.review");
  }

  if (resource.visibility === "public") return true;
  if (resource.visibility === "members") {
    return hasPermission(permissions, "knowledge.read");
  }

  return hasPermission(permissions, "knowledge.review");
}

export function canSubmitResource(
  permissions: readonly Permission[]
): boolean {
  return hasPermission(permissions, "knowledge.submit");
}

export function canReviewResource(
  permissions: readonly Permission[]
): boolean {
  return hasPermission(permissions, "knowledge.review");
}
