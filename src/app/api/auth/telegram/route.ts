import { NextRequest, NextResponse } from "next/server";
import { getServerEnv } from "@/core/config/env";
import { log } from "@/core/observability/logger";
import { rateLimit, requestFingerprint } from "@/core/security/rate-limit";
import type { TelegramWebIdentity } from "@/identity/domain/telegram";
import { authenticateTelegramIdentity } from "@/identity/services/authenticate-telegram";
import { SESSION_COOKIE } from "@/identity/services/session";
import { verifyTelegramWebLogin } from "@/identity/services/telegram-verification";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const env = getServerEnv();
  const limit = rateLimit({
    key: requestFingerprint(request.headers, "telegram-web-login"),
    limit: 20,
    windowSeconds: 60
  });

  if (!limit.allowed) {
    return NextResponse.json(
      { error: "rate_limited" },
      { status: 429, headers: { "retry-after": String(limit.retryAfterSeconds) } }
    );
  }

  const source = Object.fromEntries(request.nextUrl.searchParams.entries());

  try {
    const identity = verifyTelegramWebLogin(
      source as unknown as TelegramWebIdentity,
      env.telegramBotToken,
      env.telegramAuthMaxAgeSeconds
    );

    const result = await authenticateTelegramIdentity({
      telegramUserId: identity.id,
      telegramUsername: identity.username,
      firstName: identity.first_name,
      lastName: identity.last_name,
      avatar: identity.photo_url
    });

    const response = NextResponse.redirect(new URL(result.destination, request.url));
    response.cookies.set(SESSION_COOKIE, result.sessionToken, {
      httpOnly: true,
      sameSite: "lax",
      secure: env.appEnv !== "development",
      path: "/",
      maxAge: env.sessionMaxAgeSeconds
    });

    log("info", "telegram.web_login.success", {
      userId: result.userId,
      membership: result.membership
    });

    return response;
  } catch (error) {
    log("warn", "telegram.web_login.failed", {
      reason: error instanceof Error ? error.message : "unknown"
    });

    const url = new URL("/auth/telegram", request.url);
    url.searchParams.set("error", "telegram_auth_failed");
    return NextResponse.redirect(url);
  }
}
