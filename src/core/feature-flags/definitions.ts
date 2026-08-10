export const FEATURE_FLAG_KEYS = [
  "community_feed",
  "journal_v2",
  "prop_hub",
  "broker_rebate",
  "nexgen_ai",
  "new_analytics"
] as const;

export type FeatureFlagKey = (typeof FEATURE_FLAG_KEYS)[number];

export const FEATURE_FLAG_DEFINITIONS: Readonly<Record<FeatureFlagKey, string>> = {
  community_feed: "Release 2 community feed",
  journal_v2: "Future journal rollout",
  prop_hub: "Release 5 prop hub",
  broker_rebate: "Release 6 broker and rebate",
  nexgen_ai: "Release 8 Nexgen AI",
  new_analytics: "Future analytics rollout"
};
