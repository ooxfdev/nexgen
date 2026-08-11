import type { Route } from "next";
import { notFound } from "next/navigation";
import { createTranslator } from "@/core/i18n";
import { AppShell } from "@/core/ui/app-shell";
import { Badge } from "@/core/ui/badge";
import { ButtonLink } from "@/core/ui/button";
import { PrivatePdfReader } from "@/knowledge/components/private-pdf-reader";
import { RecheckMembershipButton } from "@/app/access/_components/recheck-membership-button";
import { loadLibraryPageContext } from "../../_context";
import { getPublishedLibraryResource } from "../../_data";
import { getReadablePrivatePdf } from "../../_private-pdf-data";
import { getUserReadingProgress } from "../../_reading-progress-data";

export const dynamic = "force-dynamic";

export default async function PrivatePdfReaderPage({
  params
}: {
  params: Promise<{ resourceId: string }>;
}) {
  const { resourceId } = await params;
  const context = await loadLibraryPageContext();
  const [resource, pdf] = await Promise.all([
    getPublishedLibraryResource(resourceId),
    getReadablePrivatePdf(resourceId)
  ]);

  if (!resource || !pdf || resource.type !== "pdf") notFound();

  const progress = await getUserReadingProgress(
    context.userId,
    resource.id,
    pdf.pageCount
  );
  const t = createTranslator(context.locale);

  return (
    <AppShell
      viewer={context.viewer}
      locale={context.locale}
      activeNav="library"
      accountActions={<RecheckMembershipButton compact locale={context.locale} />}
    >
      <div className="nexgen-grid mx-auto min-h-[calc(100vh-4rem)] max-w-[1440px] px-3 pb-28 pt-4 sm:px-4 md:px-7 md:pt-6 lg:pb-8">
        <div className="mb-4 flex flex-col gap-4 md:mb-5 md:flex-row md:items-end md:justify-between">
          <div className="min-w-0">
            <ButtonLink href={resourceHref(resource.id)} variant="ghost" size="sm">
              <span aria-hidden="true">←</span>
              {t("reader.backToResource")}
            </ButtonLink>
            <div className="mt-3 flex items-center gap-2">
              <Badge tone="info">{t("reader.privateAccess")}</Badge>
              <span className="text-xs text-[var(--text-subtle)]">
                {t("reader.shortLivedAccess")}
              </span>
            </div>
            <h1 className="mt-3 truncate text-2xl font-semibold tracking-[-.035em] md:text-3xl">
              {resource.title}
            </h1>
          </div>
          <p className="max-w-xl text-xs leading-5 text-[var(--text-muted)] md:text-right">
            {progress
              ? t("reader.resumeDescription", {
                  page: progress.currentPage,
                  percent: progress.progressPercent
                })
              : t("reader.accessDescription")}
          </p>
        </div>

        <PrivatePdfReader
          resourceId={resource.id}
          totalPages={pdf.pageCount}
          initialPage={progress?.currentPage ?? 1}
          labels={{
            previous: t("reader.previous"),
            next: t("reader.next"),
            pageStatus: t("reader.pageStatus"),
            zoomOut: t("reader.zoomOut"),
            zoomIn: t("reader.zoomIn"),
            fitWidth: t("reader.fitWidth"),
            retry: t("reader.retry"),
            loadingTitle: t("reader.loadingTitle"),
            loadingDescription: t("reader.loadingDescription"),
            errorTitle: t("reader.errorTitle"),
            errorDescription: t("reader.errorDescription"),
            frameTitle: t("reader.frameTitle"),
            progressSaved: t("reader.progressSaved"),
            progressSaveFailed: t("reader.progressSaveFailed"),
            progressRetry: t("reader.progressRetry")
          }}
        />
      </div>
    </AppShell>
  );
}

function resourceHref(resourceId: string): Route {
  return `/library/${resourceId}` as Route;
}
