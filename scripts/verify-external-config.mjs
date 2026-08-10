const required = (name) => {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`Missing ${name}`);
  return value;
};

const botToken = required("TELEGRAM_BOT_TOKEN");
const botUsername = required("NEXT_PUBLIC_TELEGRAM_BOT_USERNAME").replace(/^@/, "");
const communityChatId = required("TELEGRAM_COMMUNITY_CHAT_ID");
const supabaseUrl = required("NEXT_PUBLIC_SUPABASE_URL").replace(/\/$/, "");
const serviceRoleKey = required("SUPABASE_SERVICE_ROLE_KEY");

async function telegram(method, params = {}) {
  const url = new URL(`https://api.telegram.org/bot${botToken}/${method}`);
  for (const [key, value] of Object.entries(params)) {
    url.searchParams.set(key, String(value));
  }

  const response = await fetch(url, { signal: AbortSignal.timeout(10_000) });
  const data = await response.json();
  if (!response.ok || data.ok !== true) {
    throw new Error(`Telegram ${method} failed: ${data.description ?? response.status}`);
  }
  return data.result;
}

async function main() {
  const me = await telegram("getMe");
  if ((me.username ?? "").toLowerCase() !== botUsername.toLowerCase()) {
    throw new Error("Configured Telegram bot username does not match the bot token");
  }

  const chat = await telegram("getChat", { chat_id: communityChatId });
  if (!['channel', 'group', 'supergroup'].includes(chat.type)) {
    throw new Error(`Unsupported Telegram community chat type: ${chat.type}`);
  }

  const botMembership = await telegram("getChatMember", {
    chat_id: communityChatId,
    user_id: me.id
  });
  const botIsAdmin = ["administrator", "creator"].includes(botMembership.status);
  if (!botIsAdmin) {
    throw new Error(`Nexgen bot must be an administrator; current status: ${botMembership.status}`);
  }

  const supabaseResponse = await fetch(`${supabaseUrl}/rest/v1/roles?select=key&limit=1`, {
    headers: {
      apikey: serviceRoleKey,
      Authorization: `Bearer ${serviceRoleKey}`
    },
    signal: AbortSignal.timeout(10_000)
  });
  if (!supabaseResponse.ok) {
    throw new Error(`Supabase service-role verification failed: HTTP ${supabaseResponse.status}`);
  }
  const roles = await supabaseResponse.json();
  if (!Array.isArray(roles)) {
    throw new Error("Supabase roles probe returned an unexpected response");
  }

  console.log("External configuration verification: PASS");
  console.log(`Telegram bot: @${me.username}`);
  console.log(`Telegram community: ${chat.title ?? communityChatId} (${chat.type})`);
  console.log(`Telegram bot admin: ${botIsAdmin ? "yes" : "no"}`);
  console.log(`Supabase service-role access: yes`);
}

main().catch((error) => {
  console.error(`External configuration verification: FAIL — ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
});
