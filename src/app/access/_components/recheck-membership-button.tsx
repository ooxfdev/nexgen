"use client";

import { useState } from "react";
import { createTranslator, DEFAULT_LOCALE, type Locale } from "@/core/i18n";
import { Button } from "@/core/ui/button";

export function RecheckMembershipButton({
  compact = false,
  locale = DEFAULT_LOCALE
}: {
  compact?: boolean;
  locale?: Locale;
} = {}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const t = createTranslator(locale);

  async function recheck() {
    setBusy(true);
    setError(null);

    try {
      const response = await fetch("/api/membership/recheck", {
        method: "POST",
        credentials: "same-origin"
      });
      const body = (await response.json()) as {
        destination?: string;
      };

      if (body.destination) {
        window.location.assign(body.destination);
        return;
      }

      setError(t("access.recheckFailed"));
    } catch {
      setError(t("access.recheckFailed"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <Button
        type="button"
        variant={compact ? "ghost" : "primary"}
        className={compact ? "min-h-9 px-2.5 text-xs" : ""}
        onClick={recheck}
        disabled={busy}
      >
        {busy
          ? t("access.rechecking")
          : compact
            ? t("access.recheckShort")
            : t("access.recheck")}
      </Button>
      {error ? <p className="mt-3 text-xs text-[var(--danger)]">{error}</p> : null}
    </div>
  );
}
