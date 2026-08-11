import { createHmac, timingSafeEqual } from "node:crypto";

export const SESSION_COOKIE = "nexgen_session";

export type NexgenSession = {
  userId: string;
  telegramUserId: string;
  exp: number;
};

function base64url(value: string) {
  return Buffer.from(value, "utf8").toString("base64url");
}

function sign(payload: string, secret: string) {
  return createHmac("sha256", secret).update(payload).digest("base64url");
}

export function createSessionToken(
  session: Omit<NexgenSession, "exp">,
  secret: string,
  maxAgeSeconds: number
): string {
  const payload = base64url(
    JSON.stringify({
      ...session,
      exp: Math.floor(Date.now() / 1000) + maxAgeSeconds
    })
  );
  return `${payload}.${sign(payload, secret)}`;
}

export function verifySessionToken(
  token: string,
  secret: string
): NexgenSession | null {
  const parts = token.split(".");
  if (parts.length !== 2) return null;

  const [payload, signature] = parts;
  if (!payload || !signature) return null;

  const expected = sign(payload, secret);
  const left = Buffer.from(signature);
  const right = Buffer.from(expected);

  if (left.length !== right.length || !timingSafeEqual(left, right)) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8")
    ) as NexgenSession;

    if (
      !parsed.userId ||
      !parsed.telegramUserId ||
      !Number.isFinite(parsed.exp) ||
      parsed.exp <= Math.floor(Date.now() / 1000)
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}
