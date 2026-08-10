import { NextRequest, NextResponse } from "next/server";
import { getServerEnv, getTelegramOidcEnv } from "@/core/config/env";
import {
  attachRequestId,
  observeRequest
} from "@/core/observability/request";
import { authenticateTelegramIdentity } from "@/identity/services/authenticate-telegram";
import { SESSION_COOKIE } from "@/identity/services/session";
import {
  TELEGRAM_OIDC_NONCE_COOKIE,
  TELEGRAM_OIDC_STATE_COOKIE,
  TELEGRAM_OIDC_VERIFIER_COOKIE,
  verifyTelegramOidcIdToken,
  verifyTelegramOidcState
} from "@/identity/services/telegram-oidc";

export const dynamic = "force-dynamic";

function clearOidcCookies(response: NextResponse) {
  for (const name of [
    TELEGRAM_OIDC_STATE_COOKIE,
    TELEGRAM_OIDC_VERIFIER_COOKIE,
    TELEGRAM_OIDC_NONCE_COOKIE
  ]) {
    response.cookies.set(name, "", { path: "/", maxAge: 0 });
  }
}

export async function GET(request: NextRequest) {
  const observation = observeRequest({
    event: "telegram.oidc_callback",
    method: request.method,
    path: request.nextUrl.pathname,
    headers: request.headers,
    slowThresholdMs: 2_000
  });
  let failureBaseUrl = request.nextUrl.origin;

  try {
    const env = getServerEnv();
    failureBaseUrl = env.appUrl;
    const oidc = getTelegramOidcEnv();
    const code = request.nextUrl.searchParams.get("code") ?? "";
    const state = request.nextUrl.searchParams.get("state") ?? "";
    const expectedState = request.cookies.get(TELEGRAM_OIDC_STATE_COOKIE)?.value ?? "";
    const verifier = request.cookies.get(TELEGRAM_OIDC_VERIFIER_COOKIE)?.value ?? "";
    const nonce = request.cookies.get(TELEGRAM_OIDC_NONCE_COOKIE)?.value ?? "";

    if (!code || !verifier || !nonce) throw new Error("TELEGRAM_OIDC_CALLBACK_INCOMPLETE");
    verifyTelegramOidcState(state, expectedState);

    const redirectUri = `${env.appUrl}/api/auth/telegram/oidc/callback`;
    const tokenResponse = await fetch("https://oauth.telegram.org/token", {
      method: "POST",
      headers: {
        authorization: `Basic ${Buffer.from(`${oidc.clientId}:${oidc.clientSecret}`).toString("base64")}`,
        "content-type": "application/x-www-form-urlencoded"
      },
      body: new URLSearchParams({
        grant_type: "authorization_code",
        code,
        redirect_uri: redirectUri,
        client_id: oidc.clientId,
        code_verifier: verifier
      }),
      cache: "no-store"
    });

    if (!tokenResponse.ok) throw new Error("TELEGRAM_OIDC_TOKEN_EXCHANGE_FAILED");
    const tokenPayload = (await tokenResponse.json()) as { id_token?: string };
    if (!tokenPayload.id_token) throw new Error("TELEGRAM_OIDC_ID_TOKEN_MISSING");

    const claims = await verifyTelegramOidcIdToken({
      idToken: tokenPayload.id_token,
      clientId: oidc.clientId,
      nonce
    });

    const telegramUserId = String(claims.id ?? claims.sub);
    const firstName =
      claims.given_name?.trim() ||
      claims.name?.trim() ||
      claims.preferred_username?.trim() ||
      "Telegram User";

    const result = await authenticateTelegramIdentity({
      telegramUserId,
      telegramUsername: claims.preferred_username,
      firstName,
      lastName: claims.family_name,
      avatar: claims.picture
    });

    const response = NextResponse.redirect(new URL(result.destination, env.appUrl));
    response.cookies.set(SESSION_COOKIE, result.sessionToken, {
      httpOnly: true,
      sameSite: "lax",
      secure: env.appEnv !== "development",
      path: "/",
      maxAge: env.sessionMaxAgeSeconds
    });
    clearOidcCookies(response);

    observation.complete(307, {
      userId: result.userId,
      membership: result.membership,
      outcome: "authenticated"
    });
    attachRequestId(response.headers, observation.requestId);
    return response;
  } catch (error) {
    observation.fail(error, 307, { outcome: "rejected" });
    const failureUrl = new URL("/auth/telegram", failureBaseUrl);
    failureUrl.searchParams.set("error", "telegram_oidc_failed");
    const response = NextResponse.redirect(failureUrl);
    clearOidcCookies(response);
    attachRequestId(response.headers, observation.requestId);
    return response;
  }
}
