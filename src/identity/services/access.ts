import { getServerEnv } from "@/core/config/env";
import type { MembershipState } from "../domain/telegram";
import {
  getMembershipRecord,
  updateMembershipState
} from "../repository/user-repository";
import { checkTelegramMembership } from "./membership";
import type { NexgenSession } from "./session";

export type AccessResolution = {
  state: MembershipState;
  stale: boolean;
  lastVerifiedAt: string | null;
};

function isStale(lastVerifiedAt: string | null, maxAgeSeconds: number): boolean {
  if (!lastVerifiedAt) return true;
  const timestamp = Date.parse(lastVerifiedAt);
  if (!Number.isFinite(timestamp)) return true;
  return Date.now() - timestamp > maxAgeSeconds * 1000;
}

export async function resolveMembershipAccess(
  session: NexgenSession,
  options?: { force?: boolean }
): Promise<AccessResolution> {
  const env = getServerEnv();
  const existing = await getMembershipRecord(session.userId);
  const stale = !existing || isStale(existing.lastVerifiedAt, env.membershipCacheSeconds);

  if (!options?.force && existing && !stale) {
    return {
      state: existing.communityAccess,
      stale: false,
      lastVerifiedAt: existing.lastVerifiedAt
    };
  }

  const checked = await checkTelegramMembership({
    telegramUserId: session.telegramUserId,
    chatId: env.telegramCommunityChatId,
    botToken: env.telegramBotToken,
    cacheSeconds: env.membershipCacheSeconds,
    force: true
  });

  await updateMembershipState(session.userId, checked);

  return {
    state: checked,
    stale: checked === "unknown" || stale,
    lastVerifiedAt:
      checked === "unknown"
        ? existing?.lastVerifiedAt ?? null
        : new Date().toISOString()
  };
}
