import type { Locale } from "@/core/i18n/locales";

const en = {
  eyebrow: "Knowledge administration",
  title: "Manage Library catalog",
  description: "Maintain published Resource metadata and the category taxonomy. Every mutation is permission-checked and audit logged.",
  backReview: "Back to review queue",
  backLibrary: "Back to Library",
  resourcesTitle: "Published resources",
  resourcesDescription: "Edit member-facing metadata without changing publication ownership, status, or publication time.",
  resourcesEmpty: "No published resources are available to manage.",
  resourcesEmptyDescription: "Publish or approve a Resource before managing its member-facing metadata here.",
  categoriesTitle: "Categories",
  categoriesDescription: "Create and edit categories. Archive categories instead of deleting them so existing Resource history stays intact.",
  newCategory: "New category",
  slug: "Slug",
  slugPlaceholder: "risk-management",
  name: "Name",
  namePlaceholder: "Risk Management",
  descriptionField: "Description",
  descriptionPlaceholder: "Optional category description",
  createCategory: "Create category",
  creatingCategory: "Creating…",
  saveCategory: "Save category",
  savingCategory: "Saving…",
  archiveCategory: "Archive",
  unarchiveCategory: "Restore",
  categorySaved: "Category saved.",
  categoryFailed: "Category change was not saved.",
  categoryInvalid: "Use a lowercase slug with letters, numbers, and hyphens, plus a category name.",
  active: "Active",
  archived: "Archived",
  resourceTitle: "Title",
  resourceType: "Type",
  sourceUrl: "Source URL",
  creator: "Original creator",
  coverUrl: "Cover URL",
  language: "Language",
  category: "Category",
  noCategory: "No category",
  tags: "Tags",
  tagsHelp: "Hold Ctrl/Cmd to select multiple tags.",
  rightsStatus: "Rights status",
  visibility: "Visibility",
  visibilityMembers: "Members",
  visibilityPublic: "Public",
  rightsVerified: "Confirm rights metadata checked",
  saveResource: "Save metadata",
  savingResource: "Saving…",
  resourceSaved: "Resource metadata saved and rights verification timestamp refreshed.",
  resourceFailed: "Resource metadata was not saved.",
  resourceInvalid: "Check required metadata, URLs, taxonomy, visibility, and rights verification.",
  lastVerified: "Last rights verification",
  publishedAt: "Published",
  loadingUnavailableTitle: "Catalog management could not be loaded",
  loadingUnavailableDescription: "The admin catalog is temporarily unavailable. No Resource or category was changed.",
  privacyNotice: "This surface requires admin.system. Moderators with knowledge.review alone cannot administer published catalog metadata."
} as const;

export type ResourceManagementCopy = typeof en;

export function getResourceManagementCopy(locale: Locale): ResourceManagementCopy {
  switch (locale) {
    case "en":
      return en;
  }
}
