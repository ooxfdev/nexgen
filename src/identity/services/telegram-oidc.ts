import type { JsonWebKey } from "node:crypto";
import {
  createHash,
  createPublicKey,
  randomBytes,
  timingSafeEqual,
  verify as verifySignature
} from "node:crypto";

export const TELEGRAM_OIDC_STATE_COOKIE = "nexgen_tg_oidc_state";
export const TELEGRAM_OIDC_VERIFIER_COOKIE = "nexgen_tg_oidc_verifier";
export const TELEGRAM_OIDC_NONCE_COOKIE = "nexgen_tg_oidc_nonce";

export type TelegramOidcClaims = {
  iss: string;
  aud: string | string[];
  sub: string;
  iat: number;
  exp: number;
  nonce?: string;
  id?: number | string;
  name?: string;
  given_name?: string;
  family_name?: string;
  preferred_username?: string;
  picture?: string;
};

type Jwk = Record<string, string | string[] | undefined> & {
  kid?: string;
  alg?: string;
  use?: string;
};

type JwtHeader = {
  alg?: string;
  kid?: string;
  typ?: string;
};

function parsePart<T>(value: string): T {
  try {
    return JSON.parse(Buffer.from(value, "base64url").toString("utf8")) as T;
  } catch {
    throw new Error("TELEGRAM_OIDC_TOKEN_INVALID");
  }
}

function safeEqual(left: string, right: string): boolean {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function createTelegramOidcAttempt() {
  const state = randomBytes(32).toString("base64url");
  const verifier = randomBytes(48).toString("base64url");
  const nonce = randomBytes(32).toString("base64url");
  const challenge = createHash("sha256")
    .update(verifier)
    .digest("base64url");

  return { state, verifier, nonce, challenge };
}

export function verifyTelegramOidcState(received: string, expected: string) {
  if (!received || !expected || !safeEqual(received, expected)) {
    throw new Error("TELEGRAM_OIDC_STATE_INVALID");
  }
}

export async function verifyTelegramOidcIdToken(input: {
  idToken: string;
  clientId: string;
  nonce: string;
}): Promise<TelegramOidcClaims> {
  const parts = input.idToken.split(".");
  if (parts.length !== 3) throw new Error("TELEGRAM_OIDC_TOKEN_INVALID");

  const [encodedHeader, encodedPayload, encodedSignature] = parts;
  const header = parsePart<JwtHeader>(encodedHeader);
  const claims = parsePart<TelegramOidcClaims>(encodedPayload);

  if (header.alg !== "RS256" || !header.kid) {
    throw new Error("TELEGRAM_OIDC_ALG_UNSUPPORTED");
  }

  const jwksResponse = await fetch(
    "https://oauth.telegram.org/.well-known/jwks.json",
    { cache: "no-store" }
  );
  if (!jwksResponse.ok) throw new Error("TELEGRAM_OIDC_JWKS_UNAVAILABLE");

  const jwks = (await jwksResponse.json()) as { keys?: Jwk[] };
  const jwk = jwks.keys?.find((key) => key.kid === header.kid);
  if (!jwk) throw new Error("TELEGRAM_OIDC_KEY_NOT_FOUND");

  const publicKey = createPublicKey({ key: jwk as JsonWebKey, format: "jwk" });
  const verified = verifySignature(
    "RSA-SHA256",
    Buffer.from(`${encodedHeader}.${encodedPayload}`),
    publicKey,
    Buffer.from(encodedSignature, "base64url")
  );
  if (!verified) throw new Error("TELEGRAM_OIDC_SIGNATURE_INVALID");

  const now = Math.floor(Date.now() / 1000);
  const audiences = Array.isArray(claims.aud) ? claims.aud : [claims.aud];

  if (claims.iss !== "https://oauth.telegram.org") {
    throw new Error("TELEGRAM_OIDC_ISSUER_INVALID");
  }
  if (!audiences.map(String).includes(String(input.clientId))) {
    throw new Error("TELEGRAM_OIDC_AUDIENCE_INVALID");
  }
  if (!Number.isFinite(claims.exp) || claims.exp <= now) {
    throw new Error("TELEGRAM_OIDC_TOKEN_EXPIRED");
  }
  if (!Number.isFinite(claims.iat) || claims.iat > now + 60) {
    throw new Error("TELEGRAM_OIDC_IAT_INVALID");
  }
  if (!claims.nonce || !safeEqual(claims.nonce, input.nonce)) {
    throw new Error("TELEGRAM_OIDC_NONCE_INVALID");
  }

  const telegramId = String(claims.id ?? claims.sub ?? "");
  if (!/^[1-9][0-9]{0,19}$/.test(telegramId)) {
    throw new Error("TELEGRAM_USER_INVALID");
  }

  return claims;
}
