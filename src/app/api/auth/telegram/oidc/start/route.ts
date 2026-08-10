import { NextRequest, NextResponse } from "next/server";
import { getServerEnv, getTelegramOidcEnv } from "@/core/config/env";
import { rateLimit, requestFingerprint } from "@/core/security/rate-limit";
import {
  createTelegramOidcAttempt,
  TELEGRAM_OIDC_NONCE_COOKIE,
  TELEGRAM_OIDC_STATE_COOKIE,
  TELEGRAM_OIDC_VERIFIER_COOKIE
} from "@/identity/services/telegram-oidc";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const limit = rateLimit({
    key: requestFingerprint(request.headers, "telegram-oidc-start"),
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
    const env = getServerEnv();
    const oidc = getTelegramOidcEnv();
    const attempt = createTelegramOidcAttempt();
    const redirectUri = `${env.appUrl}/api/auth/telegram/oidc/callback`;

    const authorize = new URL("https://oauth.telegram.org/auth");
    authorize.searchParams.set("client_id", oidc.clientId);
    authorize.searchParams.set("redirect_uri", redirectUri);
    authorize.searchParams.set("response_type", "code");
    authorize.searchParams.set("scope", "openid profile");
    authorize.searchParams.set("state", attempt.state);
    authorize.searchParams.set("nonce", attempt.nonce);
    authorize.searchParams.set("code_challenge", attempt.challenge);
    authorize.searchParams.set("code_challenge_method", "S256");

    const response = NextResponse.redirect(authorize);
    const cookieOptions = {
      httpOnly: true,
      sameSite: "lax" as const,
      secure: env.appEnv !== "development",
      path: "/",
      maxAge: 600
    };

    response.cookies.set(TELEGRAM_OIDC_STATE_COOKIE, attempt.state, cookieOptions);
    response.cookies.set(TELEGRAM_OIDC_VERIFIER_COOKIE, attempt.verifier, cookieOptions);
    response.cookies.set(TELEGRAM_OIDC_NONCE_COOKIE, attempt.nonce, cookieOptions);
    return response;
  } catch {
    return NextResponse.redirect(
      new URL(
        "/auth/telegram?error=telegram_oidc_not_configured",
        process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"
      )
    );
  }
}
