import { hasPermission } from "@/core/permissions/engine";
import type { Permission } from "@/core/permissions/types";
import type { FeatureFlagKey } from "@/core/feature-flags/definitions";

export type FeatureFlagContext = {
  userId?: string;
  permissions: readonly Permission[];
};

export type FeatureFlag = {
  key: FeatureFlagKey;
  enabled: boolean;
  rolloutPercent: number;
  adminOnly: boolean;
  allowUserIds: readonly string[];
};

function stableBucket(input: string): number {
  let hash = 2166136261;
  for (let index = 0; index < input.length; index += 1) {
    hash ^= input.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash >>> 0) % 100;
}

export function evaluateFeatureFlag(
  flag: FeatureFlag,
  context: FeatureFlagContext
): boolean {
  if (!flag.enabled) return false;

  const isAdmin = hasPermission(context.permissions, "admin.system");
  if (flag.adminOnly && !isAdmin) return false;

  if (context.userId && flag.allowUserIds.includes(context.userId)) return true;
  if (flag.rolloutPercent >= 100) return true;
  if (!context.userId || flag.rolloutPercent <= 0) return false;

  return stableBucket(`${flag.key}:${context.userId}`) < flag.rolloutPercent;
}
