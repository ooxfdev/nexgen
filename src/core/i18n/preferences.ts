import { DEFAULT_LOCALE, normalizeLocale, type Locale } from "./locales";

export const DEFAULT_TIMEZONE = "UTC";
export const DEFAULT_CURRENCY = "USD";
export const DEFAULT_DATE_FORMAT = "YYYY-MM-DD";
export const DEFAULT_NUMBER_FORMAT = "en-US";

export const DATE_FORMATS = ["YYYY-MM-DD", "DD/MM/YYYY", "MM/DD/YYYY"] as const;
export type DateFormat = (typeof DATE_FORMATS)[number];

export type UserInternationalPreferences = {
  country: string | null;
  timezone: string;
  preferredLanguage: string;
  accountCurrency: string;
  dateFormat: string;
  numberFormat: string;
};

export type ResolvedInternationalPreferences = {
  country: string | null;
  timezone: string;
  locale: Locale;
  accountCurrency: string;
  dateFormat: DateFormat;
  numberFormat: string;
};

function validTimezone(value: string): boolean {
  try {
    new Intl.DateTimeFormat("en", { timeZone: value }).format();
    return true;
  } catch {
    return false;
  }
}

function validNumberLocale(value: string): boolean {
  try {
    return Intl.NumberFormat.supportedLocalesOf([value]).length > 0;
  } catch {
    return false;
  }
}

function validCurrency(value: string): boolean {
  return /^[A-Z]{3}$/.test(value);
}

function validDateFormat(value: string): value is DateFormat {
  return (DATE_FORMATS as readonly string[]).includes(value);
}

export function resolveInternationalPreferences(
  input?: Partial<UserInternationalPreferences> | null
): ResolvedInternationalPreferences {
  const timezone = input?.timezone?.trim() || DEFAULT_TIMEZONE;
  const currency = input?.accountCurrency?.trim().toUpperCase() || DEFAULT_CURRENCY;
  const dateFormat = input?.dateFormat?.trim() || DEFAULT_DATE_FORMAT;
  const numberFormat = input?.numberFormat?.trim() || DEFAULT_NUMBER_FORMAT;

  return {
    country: input?.country?.trim().toUpperCase() || null,
    timezone: validTimezone(timezone) ? timezone : DEFAULT_TIMEZONE,
    locale: normalizeLocale(input?.preferredLanguage ?? DEFAULT_LOCALE),
    accountCurrency: validCurrency(currency) ? currency : DEFAULT_CURRENCY,
    dateFormat: validDateFormat(dateFormat) ? dateFormat : DEFAULT_DATE_FORMAT,
    numberFormat: validNumberLocale(numberFormat) ? numberFormat : DEFAULT_NUMBER_FORMAT
  };
}
