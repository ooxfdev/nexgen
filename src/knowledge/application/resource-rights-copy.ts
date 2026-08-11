import type { Locale } from "@/core/i18n/locales";

const en = {
  attributionTitle: "Rights & attribution",
  attributionDescription: "Nexgen links to original sources where appropriate and records when rights metadata was last checked.",
  creator: "Original creator",
  creatorUnknown: "Unknown / not provided",
  rights: "Rights status",
  lastChecked: "Last checked",
  source: "Original source",
  sourceOwned: "No external source required for owned content",
  openSource: "Open original source"
} as const;

export type ResourceRightsCopy = typeof en;

export function getResourceRightsCopy(locale: Locale): ResourceRightsCopy {
  switch (locale) {
    case "en":
      return en;
  }
}
