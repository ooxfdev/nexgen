import type { Permission } from "./types";

/**
 * Central permission decision point.
 * Role -> permission grants are owned by the database role_permissions table.
 * This engine evaluates only permission keys already resolved by the repository layer.
 */
export function hasPermission(
  grantedPermissions: readonly Permission[],
  permission: Permission
): boolean {
  return grantedPermissions.includes(permission);
}

export function requirePermission(
  grantedPermissions: readonly Permission[],
  permission: Permission
): void {
  if (!hasPermission(grantedPermissions, permission)) {
    throw new Error(`FORBIDDEN:${permission}`);
  }
}
