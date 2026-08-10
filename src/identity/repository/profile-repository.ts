import { createAdminSupabaseClient } from "@/infrastructure/supabase/admin";
import {
  resolveInternationalPreferences,
  type ResolvedInternationalPreferences,
  type UserInternationalPreferences
} from "@/core/i18n";

export async function getUserInternationalPreferences(
  userId: string
): Promise<ResolvedInternationalPreferences> {
  const supabase = createAdminSupabaseClient();
  const { data, error } = await supabase
    .from("profiles")
    .select("country,timezone,preferred_language,account_currency,date_format,number_format")
    .eq("user_id", userId)
    .maybeSingle();

  if (error) {
    throw new Error(`PROFILE_PREFERENCES_READ_FAILED:${error.message}`);
  }

  const raw: Partial<UserInternationalPreferences> | null = data
    ? {
        country: (data.country as string | null) ?? null,
        timezone: String(data.timezone ?? ""),
        preferredLanguage: String(data.preferred_language ?? ""),
        accountCurrency: String(data.account_currency ?? ""),
        dateFormat: String(data.date_format ?? ""),
        numberFormat: String(data.number_format ?? "")
      }
    : null;

  return resolveInternationalPreferences(raw);
}
