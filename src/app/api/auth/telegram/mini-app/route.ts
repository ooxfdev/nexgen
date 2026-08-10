import { NextRequest, NextResponse } from "next/server";
import { getServerEnv } from "@/core/config/env";
import { log } from "@/core/observability/logger";
import { rateLimit, requestFingerprint } from "@/core/security/rate-limit";
import { isTrustedMutationOrigin } from "@/core/security/request-origin";
import { authenticateTelegramIdentity } from "@/identity/services/authenticate-telegram";
import { SESSION_COOKIE } from "@/identity/services/session";
import { verifyTelegramMiniAppInitData } from "@/identity/services/telegram-verification";

export async function POST(request: NextRequest) {
  if (!isTrustedMutationOrigin(request.headers, request.nextUrl.origin)) {
    return NextResponse.json({ error: "invalid_origin" }, { status: 403 });
  }

  const env = getServerEnv();
  const limit = rateLimit({
    key: requestFingerprint(request.headers, "telegram-mini-app-login"),
    limit: 20,
    windowSeconds: 60
  });

  if (!limit.allowed) {
    return NextResponse.json(
      { error: "rate_limited" },
      { status: 429, headers: { "retry-after": String(limit.retryAfterSeconds) } }
    );
  }

  try {
    const body = (await request.json()) as { initData?: string };
    if (!body.initData) {
      return NextResponse.json({ error: "init_data_required" }, { status: 400 });
    }

    const user = verifyTelegramMiniAppInitData(
      body.initData,
      env.telegramBotToken,
      env.telegramAuthMaxAgeSeconds
    );

    const result = await authenticateTelegramIdentity({
      telegramUserId: String(user.id),
      telegramUsername: user.username,
      firstName: user.first_name,
      lastName: user.last_name,
      avatar: user.photo_url
    });

    const response = NextResponse.json({
      ok: true,
      membership: result.membership,
      destination: result.destination
    });

    response.cookies.set(SESSION_COOKIE, result.sessionToken, {
      httpOnly: true,
      sameSite: "lax",
      secure: env.appEnv !== "development",
      path: "/",
      maxAge: env.sessionMaxAgeSeconds
    });

    log("info", "telegram.mini_app_login.success", {
      userId: result.userId,
      membership: result.membership
    });

    return response;
  } catch (error) {
    log("warn", "telegram.mini_app_login.failed", {
      reason: error instanceof Error ? error.message : "unknown"
    });

    return NextResponse.json(
      { error: "telegram_auth_failed" },
      { status: 401 }
    );
  }
}
