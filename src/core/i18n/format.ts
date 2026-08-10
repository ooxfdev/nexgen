import type { ResolvedInternationalPreferences } from "./preferences";

function dateParts(
  value: Date | string | number,
  preferences: ResolvedInternationalPreferences
): Record<string, string> {
  const formatter = new Intl.DateTimeFormat(preferences.numberFormat, {
    timeZone: preferences.timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  });

  return Object.fromEntries(
    formatter
      .formatToParts(new Date(value))
      .filter((part) => part.type === "year" || part.type === "month" || part.type === "day")
      .map((part) => [part.type, part.value])
  );
}

export function formatDate(
  value: Date | string | number,
  preferences: ResolvedInternationalPreferences
): string {
  const { year, month, day } = dateParts(value, preferences);

  switch (preferences.dateFormat) {
    case "DD/MM/YYYY":
      return `${day}/${month}/${year}`;
    case "MM/DD/YYYY":
      return `${month}/${day}/${year}`;
    default:
      return `${year}-${month}-${day}`;
  }
}

export function formatNumber(
  value: number,
  preferences: ResolvedInternationalPreferences,
  options: Intl.NumberFormatOptions = {}
): string {
  return new Intl.NumberFormat(preferences.numberFormat, options).format(value);
}

export function formatCurrency(
  value: number,
  preferences: ResolvedInternationalPreferences,
  options: Omit<Intl.NumberFormatOptions, "style" | "currency"> = {}
): string {
  return new Intl.NumberFormat(preferences.numberFormat, {
    ...options,
    style: "currency",
    currency: preferences.accountCurrency
  }).format(value);
}
