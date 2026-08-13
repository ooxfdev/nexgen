import { createTranslator } from "@/core/i18n";
import { AppShell } from "@/core/ui/app-shell";
import { Skeleton } from "@/core/ui/skeleton";

export default function LibraryLoading() {
  const t = createTranslator("en");

  return (
    <AppShell
      viewer={{ telegramUsername: null, firstName: "" }}
      locale="en"
      activeNav="library"
    >
      <div className="mx-auto min-h-[calc(100vh-4rem)] max-w-[1440px] px-4 pb-28 pt-6 md:px-7 md:pt-8 lg:pb-10">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-[.12em] text-[var(--text-subtle)]">
            {t("library.loadingTitle")}
          </p>
          <p className="mt-2 text-sm text-[var(--text-muted)]">
            {t("library.loadingDescription")}
          </p>
        </div>
        <div className="mt-7 grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {Array.from({ length: 8 }, (_, index) => (
            <div
              key={index}
              className="overflow-hidden rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)]"
            >
              <Skeleton className="aspect-[16/10] w-full rounded-none" />
              <div className="space-y-3 p-5">
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-5 w-4/5" />
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-2/3" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </AppShell>
  );
}
