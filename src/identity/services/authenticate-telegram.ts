import { getServerEnv } from "@/core/config/env";
import type { MembershipState } from "../domain/telegram";
import { upsertTelegramIdentity, type TelegramIdentityInput } from "../repository/user-repository";
import { checkTelegramMembership } from "./membership";
import { createSessionToken } from "./session";

export type TelegramAuthenticationResult = {
  userId: string;
  telegramUserId: string;
  membership: MembershipState;
  sessionToken: string;
  destination: "/" | "/access/locked" | "/access/unavailable";
};

export function destinationForMembership(
  membership: MembershipState
): TelegramAuthenticationResult["destination"] {
  if (membership === "active") return "/";
  if (membership === "locked") return "/access/locked";
  return "/access/unavailable";
}

export async function authenticateTelegramIdentity(
  identity: TelegramIdentityInput
): Promise<TelegramAuthenticationResult> {
  const env = getServerEnv();
  const membership = await checkTelegramMembership({
    telegramUserId: identity.telegramUserId,
    chatId: env.telegramCommunityChatId,
    botToken: env.telegramBotToken,
    cacheSeconds: env.membershipCacheSeconds
  });

  const { userId } = await upsertTelegramIdentity(identity, membership);
  const sessionToken = createSessionToken(
    {
      userId,
      telegramUserId: identity.telegramUserId
    },
    env.sessionSecret,
    env.sessionMaxAgeSeconds
  );

  return {
    userId,
    telegramUserId: identity.telegramUserId,
    membership,
    sessionToken,
    destination: destinationForMembership(membership)
  };
}
