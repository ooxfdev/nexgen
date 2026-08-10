import { en, type TranslationKey } from "./en";
import { DEFAULT_LOCALE, normalizeLocale, type Locale } from "./locales";

const messages = {
  en
} as const;

export type TranslationParams = Record<string, string | number>;

function interpolate(message: string, params?: TranslationParams): string {
  if (!params) return message;
  return message.replace(/\{([a-zA-Z0-9_]+)\}/g, (match, key: string) =>
    Object.prototype.hasOwnProperty.call(params, key) ? String(params[key]) : match
  );
}

export function t(
  key: TranslationKey,
  locale: Locale = DEFAULT_LOCALE,
  params?: TranslationParams
): string {
  const catalog = messages[locale] ?? messages[DEFAULT_LOCALE];
  const message = catalog[key] ?? messages[DEFAULT_LOCALE][key];
  return interpolate(message, params);
}

export function createTranslator(localeValue?: string | null) {
  const locale = normalizeLocale(localeValue);
  return (key: TranslationKey, params?: TranslationParams) => t(key, locale, params);
}

export { en } from "./en";
export { DEFAULT_LOCALE, SUPPORTED_LOCALES, isSupportedLocale, normalizeLocale } from "./locales";
export { resolveInternationalPreferences } from "./preferences";
export { formatCurrency, formatDate, formatNumber } from "./format";
export type { TranslationKey };
export type { Locale } from "./locales";
export type {
  DateFormat,
  ResolvedInternationalPreferences,
  UserInternationalPreferences
} from "./preferences";
