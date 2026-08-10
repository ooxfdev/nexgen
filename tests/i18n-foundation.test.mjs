import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const localeSource = fs.readFileSync(
  new URL("../src/core/i18n/locales.ts", import.meta.url),
  "utf8"
);
const i18nSource = fs.readFileSync(
  new URL("../src/core/i18n/index.ts", import.meta.url),
  "utf8"
);
const preferences = fs.readFileSync(
  new URL("../src/core/i18n/preferences.ts", import.meta.url),
  "utf8"
);
const formatter = fs.readFileSync(
  new URL("../src/core/i18n/format.ts", import.meta.url),
  "utf8"
);
const migration = fs.readFileSync(
  new URL("../supabase/migrations/202608090001_r0_foundation.sql", import.meta.url),
  "utf8"
);
const profileRepository = fs.readFileSync(
  new URL("../src/identity/repository/profile-repository.ts", import.meta.url),
  "utf8"
);
const home = fs.readFileSync(
  new URL("../src/app/page.tsx", import.meta.url),
  "utf8"
);
const authPage = fs.readFileSync(
  new URL("../src/app/auth/telegram/page.tsx", import.meta.url),
  "utf8"
);
const recheck = fs.readFileSync(
  new URL("../src/app/access/_components/recheck-membership-button.tsx", import.meta.url),
  "utf8"
);

test("English is the explicit default locale with fallback normalization", () => {
  assert.match(localeSource, /DEFAULT_LOCALE = "en"/);
  assert.match(localeSource, /normalizeLocale/);
  assert.match(localeSource, /return DEFAULT_LOCALE/);
});

test("translation API supports locale-scoped translators instead of direct catalog reads", () => {
  assert.match(i18nSource, /createTranslator/);
  assert.match(i18nSource, /normalizeLocale/);
  assert.match(i18nSource, /messages\[DEFAULT_LOCALE\]/);
});

test("international profile fields exist in the versioned foundation schema", () => {
  for (const column of [
    "country text",
    "timezone text not null default 'UTC'",
    "preferred_language text not null default 'en'",
    "account_currency text not null default 'USD'",
    "date_format text not null default 'YYYY-MM-DD'",
    "number_format text not null default 'en-US'"
  ]) {
    assert.match(migration, new RegExp(column.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  }
});

test("profile preferences are read server-side and normalized before UI use", () => {
  assert.match(profileRepository, /from\("profiles"\)/);
  assert.match(profileRepository, /preferred_language/);
  assert.match(profileRepository, /resolveInternationalPreferences/);
  assert.match(home, /getUserInternationalPreferences/);
  assert.match(home, /createTranslator\(preferences\.locale\)/);
});

test("timezone, currency, date, and number strategies have safe defaults", () => {
  assert.match(preferences, /DEFAULT_TIMEZONE = "UTC"/);
  assert.match(preferences, /DEFAULT_CURRENCY = "USD"/);
  assert.match(preferences, /DEFAULT_DATE_FORMAT = "YYYY-MM-DD"/);
  assert.match(preferences, /DEFAULT_NUMBER_FORMAT = "en-US"/);
  assert.match(preferences, /Intl\.DateTimeFormat/);
  assert.match(preferences, /Intl\.NumberFormat\.supportedLocalesOf/);
});

test("formatting helpers use Intl and the resolved user preferences", () => {
  assert.match(formatter, /Intl\.DateTimeFormat/);
  assert.match(formatter, /timeZone: preferences\.timezone/);
  assert.match(formatter, /Intl\.NumberFormat/);
  assert.match(formatter, /currency: preferences\.accountCurrency/);
});

test("current auth UI no longer hardcodes public login copy", () => {
  assert.doesNotMatch(authPage, />\s*Continue with Telegram\s*</);
  assert.doesNotMatch(authPage, />\s*Secure Telegram OpenID Connect login\s*</);
  assert.match(authPage, /t\("auth\.telegram"\)/);
  assert.match(authPage, /t\("auth\.telegramOidcSecure"\)/);
});

test("client error UI does not expose raw API machine error strings", () => {
  assert.doesNotMatch(recheck, /body\.error/);
  assert.match(recheck, /t\("access\.recheckFailed"\)/);
});
