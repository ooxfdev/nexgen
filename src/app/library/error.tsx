"use client";

import { createTranslator } from "@/core/i18n";
import { AppShell } from "@/core/ui/app-shell";
import { Button } from "@/core/ui/button";
import { ErrorState } from "@/core/ui/error-state";

export default function LibraryError({ reset }: { reset: () => void }) {
  const t = createTranslator("en");

  return (
    <AppShell
      viewer={{ telegramUsername: null, firstName: "" }}
      locale="en"
      activeNav="library"
    >
      <div className="mx-auto min-h-[calc(100vh-4rem)] max-w-[900px] px-4 pb-28 pt-10 md:px-7 lg:pb-10">
        <ErrorState
          title={t("library.errorTitle")}
          description={t("library.errorDescription")}
          action={
            <Button type="button" variant="secondary" onClick={reset}>
              {t("library.retry")}
            </Button>
          }
        />
      </div>
    </AppShell>
  );
}
