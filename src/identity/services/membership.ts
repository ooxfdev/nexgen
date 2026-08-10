import type { MembershipState } from "../domain/telegram";

type TelegramChatMemberResponse = {
  ok: boolean;
  result?: {
    status?: string;
    is_member?: boolean;
  };
  description?: string;
};

type CacheEntry = {
  state: MembershipState;
  expiresAt: number;
};

const cache = new Map<string, CacheEntry>();

function stateFromChatMember(
  member: TelegramChatMemberResponse["result"]
): MembershipState {
  if (!member?.status) return "unknown";

  if (["creator", "administrator", "member"].includes(member.status)) {
    return "active";
  }

  if (member.status === "restricted") {
    return member.is_member === true ? "active" : "locked";
  }

  if (["left", "kicked"].includes(member.status)) {
    return "locked";
  }

  return "unknown";
}

export async function checkTelegramMembership(input: {
  telegramUserId: string;
  chatId: string;
  botToken: string;
  cacheSeconds?: number;
  force?: boolean;
  signal?: AbortSignal;
}): Promise<MembershipState> {
  const cacheKey = `${input.chatId}:${input.telegramUserId}`;
  const existing = cache.get(cacheKey);

  if (!input.force && existing && existing.expiresAt > Date.now()) {
    return existing.state;
  }

  try {
    const url = `https://api.telegram.org/bot${input.botToken}/getChatMember`;
    const response = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        chat_id: input.chatId,
        user_id: input.telegramUserId
      }),
      cache: "no-store",
      signal: input.signal
    });

    if (!response.ok) return "unknown";

    const body = (await response.json()) as TelegramChatMemberResponse;
    if (!body.ok) return "unknown";

    const state = stateFromChatMember(body.result);
    const ttl = Math.max(0, input.cacheSeconds ?? 0);

    // Cache only authoritative membership results. External failures stay
    // recoverable instead of becoming a temporary authorization decision.
    if (ttl > 0 && state !== "unknown") {
      cache.set(cacheKey, {
        state,
        expiresAt: Date.now() + ttl * 1000
      });
    }

    return state;
  } catch {
    return "unknown";
  }
}
