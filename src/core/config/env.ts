type ServerEnv = {
  appEnv: "development" | "staging" | "production";
  appUrl: string;
  supabaseUrl: string;
  supabasePublishableKey: string;
  supabaseServiceRoleKey: string;
  telegramBotToken: string;
  telegramCommunityChatId: string;
  sessionSecret: string;
  sessionMaxAgeSeconds: number;
  telegramAuthMaxAgeSeconds: number;
  membershipCacheSeconds: number;
  logLevel: "debug" | "info" | "warn" | "error";
};

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing required environment variable: ${name}`);
  return value;
}

function positiveInt(name: string, fallback: number): number {
  const raw = process.env[name];
  if (!raw) return fallback;
  const value = Number.parseInt(raw, 10);
  if (!Number.isFinite(value) || value <= 0) {
    throw new Error(`Environment variable ${name} must be a positive integer`);
  }
  return value;
}

export function getServerEnv(): ServerEnv {
  const appEnv = (process.env.APP_ENV ?? "development") as ServerEnv["appEnv"];
  if (!["development", "staging", "production"].includes(appEnv)) {
    throw new Error("APP_ENV must be development, staging, or production");
  }

  const sessionSecret = required("NEXGEN_SESSION_SECRET");
  if (sessionSecret.length < 32) {
    throw new Error("NEXGEN_SESSION_SECRET must be at least 32 characters");
  }

  const logLevel = process.env.LOG_LEVEL ?? "info";
  if (!["debug", "info", "warn", "error"].includes(logLevel)) {
    throw new Error("LOG_LEVEL must be debug, info, warn, or error");
  }

  return {
    appEnv,
    appUrl: required("NEXT_PUBLIC_APP_URL"),
    supabaseUrl: required("NEXT_PUBLIC_SUPABASE_URL"),
    supabasePublishableKey: required("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"),
    supabaseServiceRoleKey: required("SUPABASE_SERVICE_ROLE_KEY"),
    telegramBotToken: required("TELEGRAM_BOT_TOKEN"),
    telegramCommunityChatId: required("TELEGRAM_COMMUNITY_CHAT_ID"),
    sessionSecret,
    sessionMaxAgeSeconds: positiveInt("NEXGEN_SESSION_MAX_AGE_SECONDS", 604800),
    telegramAuthMaxAgeSeconds: positiveInt("TELEGRAM_AUTH_MAX_AGE_SECONDS", 900),
    membershipCacheSeconds: positiveInt("TELEGRAM_MEMBERSHIP_CACHE_SECONDS", 300),
    logLevel: logLevel as ServerEnv["logLevel"]
  };
}

export function getPublicEnv() {
  return {
    appUrl: process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000",
    supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
    supabasePublishableKey:
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "",
    telegramBotUsername:
      process.env.NEXT_PUBLIC_TELEGRAM_BOT_USERNAME ?? ""
  };
}

export function getTelegramOidcEnv() {
  return {
    clientId: required("TELEGRAM_OIDC_CLIENT_ID"),
    clientSecret: required("TELEGRAM_OIDC_CLIENT_SECRET")
  };
}
