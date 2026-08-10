import {
  createHash,
  createHmac,
  timingSafeEqual
} from "node:crypto";
import type {
  TelegramMiniAppUser,
  TelegramWebIdentity
} from "../domain/telegram";

function equalHex(left: string, right: string): boolean {
  try {
    const a = Buffer.from(left, "hex");
    const b = Buffer.from(right, "hex");
    return a.length === b.length && timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

function ensureFresh(authDate: string, maxAgeSeconds: number) {
  const seconds = Number.parseInt(authDate, 10);
  if (!Number.isFinite(seconds)) throw new Error("TELEGRAM_INVALID_AUTH_DATE");

  const age = Math.floor(Date.now() / 1000) - seconds;
  if (age < -60 || age > maxAgeSeconds) {
    throw new Error("TELEGRAM_AUTH_EXPIRED");
  }
}

function validateTelegramUser(input: {
  id: string | number;
  first_name?: string;
  is_bot?: boolean;
}) {
  const id = String(input.id);
  if (!/^[1-9][0-9]{0,19}$/.test(id)) {
    throw new Error("TELEGRAM_USER_INVALID");
  }
  if (!input.first_name?.trim()) {
    throw new Error("TELEGRAM_USER_INVALID");
  }
  if (input.is_bot === true) {
    throw new Error("TELEGRAM_USER_INVALID");
  }
}

export function verifyTelegramWebLogin(
  payload: TelegramWebIdentity,
  botToken: string,
  maxAgeSeconds: number
): TelegramWebIdentity {
  ensureFresh(payload.auth_date, maxAgeSeconds);

  const entries = Object.entries(payload)
    .filter(([key, value]) => key !== "hash" && value !== undefined && value !== "")
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, value]) => `${key}=${value}`);

  const dataCheckString = entries.join("\n");
  const secret = createHash("sha256").update(botToken).digest();
  const expected = createHmac("sha256", secret)
    .update(dataCheckString)
    .digest("hex");

  if (!equalHex(expected, payload.hash)) {
    throw new Error("TELEGRAM_SIGNATURE_INVALID");
  }

  validateTelegramUser(payload);
  return payload;
}

export function verifyTelegramMiniAppInitData(
  initData: string,
  botToken: string,
  maxAgeSeconds: number
): TelegramMiniAppUser {
  const params = new URLSearchParams(initData);
  const receivedHash = params.get("hash");
  const authDate = params.get("auth_date");
  const userRaw = params.get("user");

  if (!receivedHash || !authDate || !userRaw) {
    throw new Error("TELEGRAM_INIT_DATA_INCOMPLETE");
  }

  ensureFresh(authDate, maxAgeSeconds);

  const dataCheckString = [...params.entries()]
    .filter(([key]) => key !== "hash")
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, value]) => `${key}=${value}`)
    .join("\n");

  const secret = createHmac("sha256", "WebAppData")
    .update(botToken)
    .digest();

  const expected = createHmac("sha256", secret)
    .update(dataCheckString)
    .digest("hex");

  if (!equalHex(expected, receivedHash)) {
    throw new Error("TELEGRAM_SIGNATURE_INVALID");
  }

  let user: TelegramMiniAppUser;
  try {
    user = JSON.parse(userRaw) as TelegramMiniAppUser;
  } catch {
    throw new Error("TELEGRAM_USER_INVALID");
  }

  validateTelegramUser(user);
  return user;
}
