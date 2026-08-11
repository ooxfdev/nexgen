"use client";

import { AppShell } from "@/core/ui/app-shell";
import { Button } from "@/core/ui/button";
import { ErrorState } from "@/core/ui/error-state";
import { getUniversalSearchCopy } from "@/knowledge/application/universal-search-copy";

export default function SearchError({ reset }: { reset: () => void }) {
  const copy = getUniversalSearchCopy("en");

  return (
    <AppShell viewer={{ telegramUsername: null, firstName: "" }} locale="en" activeNav="library">
      <div className="mx-auto min-h-[calc(100vh-4rem)] max-w-[900px] px-4 pb-28 pt-10 md:px-7 lg:pb-10">
        <ErrorState
          title={copy.unavailableTitle}
          description={copy.unavailableDescription}
          action={
            <Button type="button" variant="secondary" onClick={reset}>
              {copy.search}
            </Button>
          }
        />
      </div>
    </AppShell>
  );
}
