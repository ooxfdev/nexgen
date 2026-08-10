export const DEFAULT_LOCALE = "en" as const;
export const SUPPORTED_LOCALES = [DEFAULT_LOCALE] as const;

export type Locale = (typeof SUPPORTED_LOCALES)[number];

const supported = new Set<string>(SUPPORTED_LOCALES);

export function normalizeLocale(value: string | null | undefined): Locale {
  if (!value) return DEFAULT_LOCALE;

  const normalized = value.trim().toLowerCase();
  if (supported.has(normalized)) return normalized as Locale;

  const baseLanguage = normalized.split(/[-_]/, 1)[0];
  if (supported.has(baseLanguage)) return baseLanguage as Locale;

  return DEFAULT_LOCALE;
}

export function isSupportedLocale(value: string): value is Locale {
  return supported.has(value.toLowerCase());
}
