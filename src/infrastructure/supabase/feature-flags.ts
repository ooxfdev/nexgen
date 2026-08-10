import { evaluateFeatureFlag } from "@/core/feature-flags/engine";
import type {
  FeatureFlag,
  FeatureFlagContext
} from "@/core/feature-flags/engine";
import type { FeatureFlagKey } from "@/core/feature-flags/definitions";
import { createAdminSupabaseClient } from "@/infrastructure/supabase/admin";

type FeatureFlagRow = {
  key: FeatureFlagKey;
  enabled: boolean;
  rollout_percent: number;
  admin_only: boolean;
  allow_user_ids: string[] | null;
};

function mapFeatureFlag(row: FeatureFlagRow): FeatureFlag {
  return {
    key: row.key,
    enabled: row.enabled,
    rolloutPercent: row.rollout_percent,
    adminOnly: row.admin_only,
    allowUserIds: row.allow_user_ids ?? []
  };
}

export async function getFeatureFlagDefinition(
  key: FeatureFlagKey
): Promise<FeatureFlag | null> {
  const supabase = createAdminSupabaseClient();
  const { data, error } = await supabase
    .from("feature_flags")
    .select("key,enabled,rollout_percent,admin_only,allow_user_ids")
    .eq("key", key)
    .maybeSingle<FeatureFlagRow>();

  if (error) {
    throw new Error(`Failed to load feature flag ${key}: ${error.message}`);
  }

  return data ? mapFeatureFlag(data) : null;
}

export async function isFeatureEnabled(
  key: FeatureFlagKey,
  context: FeatureFlagContext
): Promise<boolean> {
  const flag = await getFeatureFlagDefinition(key);
  return flag ? evaluateFeatureFlag(flag, context) : false;
}
