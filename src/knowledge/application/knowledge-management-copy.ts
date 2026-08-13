import type { Locale } from "@/core/i18n/locales";

const en = {
  nav: "Manage Knowledge",
  eyebrow: "Knowledge stabilization",
  title: "Knowledge management",
  description: "Maintain published Resource metadata and categories without bypassing the review permission boundary.",
  backReview: "Back to review queue",
  categoriesTitle: "Categories",
  categoriesDescription: "Create or update Library categories used by published Resources.",
  resourcesTitle: "Published Resources",
  resourcesDescription: "Update metadata, rights, visibility, taxonomy, or archive state for existing published Resources.",
  createCategory: "Create category",
  categorySlug: "Slug",
  categoryName: "Name",
  categoryDescription: "Description",
  categoryNone: "No category",
  save: "Save changes",
  saving: "Saving…",
  saved: "Changes saved.",
  failed: "The change was not saved.",
  invalid: "Check the required fields and URLs.",
  noResources: "No published or archived Resources are available to manage.",
  noCategories: "No categories exist yet.",
  resourceType: "Type",
  resourceTitle: "Title",
  descriptionLabel: "Description",
  sourceUrl: "Source URL",
  creator: "Original creator",
  coverUrl: "Cover URL",
  category: "Category",
  language: "Language",
  rights: "Rights status",
  visibility: "Visibility",
  status: "Status",
  lastVerified: "Last verified",
  tags: "Tags",
  tagsHelp: "Hold Ctrl/Cmd to select more than one tag.",
  statusPublished: "Published",
  statusArchived: "Archived",
  unavailableTitle: "Knowledge management could not be loaded",
  unavailableDescription: "Management data is temporarily unavailable. No Resource or category was changed."
} as const;

export type KnowledgeManagementCopy = typeof en;

export function getKnowledgeManagementCopy(_locale: Locale): KnowledgeManagementCopy {
  return en;
}
