"use client";

import { useEffect } from "react";
import type { KnowledgeClientAnalyticsInput } from "@/knowledge/domain/knowledge-analytics";

export function KnowledgeAnalyticsTracker({
  event
}: {
  event: KnowledgeClientAnalyticsInput;
}) {
  useEffect(() => {
    const controller = new AbortController();
    void fetch("/api/knowledge/analytics", {
      method: "POST",
      credentials: "same-origin",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(event),
      signal: controller.signal,
      keepalive: true
    }).catch(() => undefined);

    return () => controller.abort();
  }, [event]);

  return null;
}
