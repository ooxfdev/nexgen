import { log } from "@/core/observability/logger";

export const REQUEST_ID_HEADER = "x-nexgen-request-id";
const DEFAULT_SLOW_REQUEST_MS = 1_000;

type HeaderReader = {
  get(name: string): string | null;
};

type HeaderWriter = {
  set(name: string, value: string): void;
};

type RequestObservationInput = {
  event: string;
  method: string;
  path: string;
  headers: HeaderReader;
  slowThresholdMs?: number;
};

function validRequestId(value: string | null) {
  if (!value) return null;
  const trimmed = value.trim();
  return /^[A-Za-z0-9._:-]{8,128}$/.test(trimmed) ? trimmed : null;
}

export function resolveRequestId(headers: HeaderReader) {
  return (
    validRequestId(headers.get(REQUEST_ID_HEADER)) ??
    validRequestId(headers.get("x-request-id")) ??
    validRequestId(headers.get("x-vercel-id")) ??
    crypto.randomUUID()
  );
}

export function attachRequestId(headers: HeaderWriter, requestId: string) {
  headers.set(REQUEST_ID_HEADER, requestId);
}

export function observeRequest({
  event,
  method,
  path,
  headers,
  slowThresholdMs = DEFAULT_SLOW_REQUEST_MS
}: RequestObservationInput) {
  const requestId = resolveRequestId(headers);
  const startedAt = performance.now();
  let settled = false;

  log("info", `${event}.started`, {
    requestId,
    method,
    path
  });

  function durationMs() {
    return Math.max(0, Math.round(performance.now() - startedAt));
  }

  return {
    requestId,
    complete(status: number, metadata: Record<string, unknown> = {}) {
      if (settled) return;
      settled = true;
      const duration = durationMs();
      const slow = duration >= slowThresholdMs;
      log(slow ? "warn" : "info", slow ? `${event}.slow` : `${event}.completed`, {
        requestId,
        method,
        path,
        status,
        durationMs: duration,
        ...metadata
      });
    },
    fail(error: unknown, status = 500, metadata: Record<string, unknown> = {}) {
      if (settled) return;
      settled = true;
      log("error", `${event}.failed`, {
        requestId,
        method,
        path,
        status,
        durationMs: durationMs(),
        error,
        ...metadata
      });
    }
  };
}
