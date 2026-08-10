type Level = "debug" | "info" | "warn" | "error";

const rank: Record<Level, number> = {
  debug: 10,
  info: 20,
  warn: 30,
  error: 40
};

const blockedKeyFragments = [
  "token",
  "secret",
  "password",
  "authorization",
  "cookie",
  "apikey",
  "servicerolekey",
  "clientsecret",
  "sessionsecret",
  "codeverifier",
  "idtoken"
];

function normalizedKey(key: string) {
  return key.toLowerCase().replace(/[^a-z0-9]/g, "");
}

function isSensitiveKey(key: string) {
  const normalized = normalizedKey(key);
  return blockedKeyFragments.some((fragment) => normalized.includes(fragment));
}

function redactCredentialLikeString(value: string) {
  return value
    .replace(/\bBearer\s+[A-Za-z0-9._~+\/-]+=*/gi, "Bearer [REDACTED]")
    .replace(/\bBasic\s+[A-Za-z0-9+/]+=*/gi, "Basic [REDACTED]")
    .replace(/\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\b/g, "[REDACTED_JWT]");
}

function sanitizeValue(value: unknown, seen: WeakSet<object>): unknown {
  if (typeof value === "string") return redactCredentialLikeString(value);
  if (typeof value === "bigint") return value.toString();
  if (
    value === null ||
    value === undefined ||
    typeof value === "number" ||
    typeof value === "boolean"
  ) {
    return value;
  }

  if (value instanceof Error) {
    return {
      name: value.name,
      message: redactCredentialLikeString(value.message)
    };
  }

  if (Array.isArray(value)) {
    return value.map((item) => sanitizeValue(item, seen));
  }

  if (typeof value === "object") {
    if (seen.has(value)) return "[CIRCULAR]";
    seen.add(value);

    const entries = Object.entries(value as Record<string, unknown>).map(([key, entry]) => [
      key,
      isSensitiveKey(key) ? "[REDACTED]" : sanitizeValue(entry, seen)
    ]);
    return Object.fromEntries(entries);
  }

  return String(value);
}

export function sanitizeLogMetadata(
  input: Record<string, unknown> = {}
): Record<string, unknown> {
  return sanitizeValue(input, new WeakSet<object>()) as Record<string, unknown>;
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
    ...sanitizeLogMetadata(metadata)
  };

  const line = JSON.stringify(payload);
  if (level === "error") console.error(line);
  else if (level === "warn") console.warn(line);
  else console.log(line);
}
