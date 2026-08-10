type Level = "debug" | "info" | "warn" | "error";

const rank: Record<Level, number> = {
  debug: 10,
  info: 20,
  warn: 30,
  error: 40
};

const blockedKeys = new Set([
  "token",
  "accessToken",
  "refreshToken",
  "authorization",
  "cookie",
  "telegramBotToken",
  "serviceRoleKey",
  "password",
  "secret"
]);

function sanitize(input: Record<string, unknown> = {}) {
  return Object.fromEntries(
    Object.entries(input).map(([key, value]) => [
      key,
      blockedKeys.has(key) ? "[REDACTED]" : value
    ])
  );
}

function configuredLevel(): Level {
  const level = (process.env.LOG_LEVEL ?? "info") as Level;
  return level in rank ? level : "info";
}

export function log(
  level: Level,
  event: string,
  metadata: Record<string, unknown> = {}
) {
  if (rank[level] < rank[configuredLevel()]) return;

  const payload = {
    timestamp: new Date().toISOString(),
    level,
    event,
    ...sanitize(metadata)
  };

  const line = JSON.stringify(payload);
  if (level === "error") console.error(line);
  else if (level === "warn") console.warn(line);
  else console.log(line);
}
