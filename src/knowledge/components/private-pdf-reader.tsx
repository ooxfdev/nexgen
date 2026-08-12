"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Button } from "@/core/ui/button";
import { Card } from "@/core/ui/card";
import { ErrorState } from "@/core/ui/error-state";
import { Skeleton } from "@/core/ui/skeleton";
import { createReadingProgressSaveQueue } from "@/knowledge/application/reading-progress-save-queue";
import { resumePage } from "@/knowledge/domain/reading-progress";

type PdfAccessResponse = {
  signedUrl: string;
  expiresInSeconds: number;
  pageCount: number;
};

type ReadingProgressResponse = {
  resourceId: string;
  currentPage: number;
  totalPages: number;
  progressPercent: number;
  lastReadAt: string;
};

type ReaderLabels = {
  previous: string;
  next: string;
  pageStatus: string;
  zoomOut: string;
  zoomIn: string;
  fitWidth: string;
  retry: string;
  loadingTitle: string;
  loadingDescription: string;
  errorTitle: string;
  errorDescription: string;
  frameTitle: string;
  progressSaved: string;
  progressSaveFailed: string;
  progressRetry: string;
};

const MIN_ZOOM = 75;
const MAX_ZOOM = 200;
const ZOOM_STEP = 25;
const PROGRESS_SAVE_DEBOUNCE_MS = 700;

type ZoomMode = number | "page-width";
type ProgressState = "idle" | "saved" | "error";

function isUsableSignedUrl(value: string): boolean {
  try {
    const url = new URL(value);
    if (url.protocol === "https:") return true;
    return (
      url.protocol === "http:" &&
      (url.hostname === "127.0.0.1" || url.hostname === "localhost")
    );
  } catch {
    return false;
  }
}

async function requestPdfAccess(
  resourceId: string,
  totalPages: number
): Promise<PdfAccessResponse> {
  const response = await fetch(
    `/api/knowledge/resources/${encodeURIComponent(resourceId)}/pdf-access`,
    {
      method: "GET",
      credentials: "same-origin",
      cache: "no-store",
      headers: { accept: "application/json" }
    }
  );

  if (!response.ok) throw new Error("PDF_ACCESS_FAILED");
  const payload = (await response.json()) as Partial<PdfAccessResponse>;
  if (
    typeof payload.signedUrl !== "string" ||
    !isUsableSignedUrl(payload.signedUrl) ||
    !Number.isInteger(payload.expiresInSeconds) ||
    (payload.expiresInSeconds ?? 0) <= 0 ||
    !Number.isInteger(payload.pageCount) ||
    payload.pageCount !== totalPages
  ) {
    throw new Error("PDF_ACCESS_INVALID_RESPONSE");
  }

  return payload as PdfAccessResponse;
}

async function saveReadingProgress(
  resourceId: string,
  currentPage: number,
  totalPages: number
): Promise<ReadingProgressResponse> {
  const response = await fetch(
    `/api/knowledge/resources/${encodeURIComponent(resourceId)}/reading-progress`,
    {
      method: "PUT",
      credentials: "same-origin",
      cache: "no-store",
      keepalive: true,
      headers: {
        accept: "application/json",
        "content-type": "application/json"
      },
      body: JSON.stringify({ currentPage })
    }
  );

  if (!response.ok) throw new Error("READING_PROGRESS_SAVE_FAILED");
  const payload = (await response.json()) as Partial<ReadingProgressResponse>;
  if (
    payload.resourceId !== resourceId ||
    payload.currentPage !== currentPage ||
    payload.totalPages !== totalPages ||
    typeof payload.progressPercent !== "number" ||
    payload.progressPercent < 0 ||
    payload.progressPercent > 100 ||
    typeof payload.lastReadAt !== "string" ||
    Number.isNaN(Date.parse(payload.lastReadAt))
  ) {
    throw new Error("READING_PROGRESS_INVALID_RESPONSE");
  }

  return payload as ReadingProgressResponse;
}

export function PrivatePdfReader({
  resourceId,
  totalPages,
  initialPage,
  labels
}: {
  resourceId: string;
  totalPages: number;
  initialPage: number;
  labels: ReaderLabels;
}) {
  const [access, setAccess] = useState<PdfAccessResponse | null>(null);
  const [page, setPage] = useState(() => resumePage(initialPage, totalPages));
  const [zoom, setZoom] = useState<ZoomMode>("page-width");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [progressState, setProgressState] = useState<ProgressState>("idle");

  const loadAccess = useCallback(
    async (background = false) => {
      if (!background) setLoading(true);
      setError(false);

      try {
        const payload = await requestPdfAccess(resourceId, totalPages);
        setAccess(payload);
      } catch {
        setError(true);
      } finally {
        if (!background) setLoading(false);
      }
    },
    [resourceId, totalPages]
  );

  const progressSaveQueue = useMemo(
    () =>
      createReadingProgressSaveQueue({
        save: async (currentPage) => {
          await saveReadingProgress(resourceId, currentPage, totalPages);
        },
        onState: ({ status }) => {
          setProgressState(status);
        }
      }),
    [resourceId, totalPages]
  );

  useEffect(() => {
    return () => progressSaveQueue.dispose();
  }, [progressSaveQueue]);

  useEffect(() => {
    let active = true;

    void requestPdfAccess(resourceId, totalPages)
      .then((payload) => {
        if (!active) return;
        setAccess(payload);
        setError(false);
      })
      .catch(() => {
        if (active) setError(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [resourceId, totalPages]);

  useEffect(() => {
    if (!access) return;
    const refreshAfterSeconds = Math.max(30, access.expiresInSeconds - 30);
    const timer = window.setTimeout(() => {
      void loadAccess(true);
    }, refreshAfterSeconds * 1000);
    return () => window.clearTimeout(timer);
  }, [access, loadAccess]);

  useEffect(() => {
    if (!access) return;
    const currentPage = page;
    const timer = window.setTimeout(() => {
      progressSaveQueue.enqueue(currentPage);
    }, PROGRESS_SAVE_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [access, page, progressSaveQueue]);

  const frameSrc = useMemo(() => {
    if (!access) return null;
    const zoomValue = zoom === "page-width" ? "page-width" : String(zoom);
    return `${access.signedUrl}#page=${page}&zoom=${zoomValue}`;
  }, [access, page, zoom]);

  function goToPage(nextPage: number) {
    const resumedPage = resumePage(nextPage, totalPages);
    progressSaveQueue.supersede(resumedPage);
    setPage(resumedPage);
    setProgressState("idle");
  }

  function zoomOut() {
    setZoom((current) => {
      const numeric = current === "page-width" ? 100 : current;
      return Math.max(MIN_ZOOM, numeric - ZOOM_STEP);
    });
  }

  function zoomIn() {
    setZoom((current) => {
      const numeric = current === "page-width" ? 100 : current;
      return Math.min(MAX_ZOOM, numeric + ZOOM_STEP);
    });
  }

  if (loading && !access) {
    return (
      <Card className="overflow-hidden">
        <div className="border-b border-[var(--border)] p-4 md:p-5">
          <Skeleton className="h-10 w-full max-w-xl" />
        </div>
        <div className="p-3 md:p-5">
          <Skeleton className="h-[68vh] min-h-[28rem] w-full" />
          <div className="sr-only">
            <p>{labels.loadingTitle}</p>
            <p>{labels.loadingDescription}</p>
          </div>
        </div>
      </Card>
    );
  }

  if ((!access && error) || !frameSrc) {
    return (
      <ErrorState
        title={labels.errorTitle}
        description={labels.errorDescription}
        action={
          <Button type="button" variant="secondary" onClick={() => void loadAccess()}>
            {labels.retry}
          </Button>
        }
      />
    );
  }

  return (
    <Card className="overflow-hidden">
      <div className="sticky top-[var(--header-height)] z-10 flex flex-wrap items-center gap-2 border-b border-[var(--border)] bg-[color-mix(in_srgb,var(--surface-overlay)_96%,transparent)] p-3 backdrop-blur-xl md:px-5">
        <Button
          type="button"
          variant="secondary"
          size="sm"
          disabled={page <= 1}
          onClick={() => goToPage(page - 1)}
        >
          {labels.previous}
        </Button>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          disabled={page >= totalPages}
          onClick={() => goToPage(page + 1)}
        >
          {labels.next}
        </Button>

        <span className="min-w-28 px-2 text-center text-xs font-semibold text-[var(--text-muted)]" aria-live="polite">
          {labels.pageStatus
            .replace("{page}", String(page))
            .replace("{total}", String(totalPages))}
        </span>

        {progressState === "saved" ? (
          <span className="text-xs text-[var(--text-subtle)]" aria-live="polite">
            {labels.progressSaved}
          </span>
        ) : null}
        {progressState === "error" ? (
          <div className="flex items-center gap-1 text-xs text-[var(--text-muted)]" aria-live="polite">
            <span>{labels.progressSaveFailed}</span>
            <Button type="button" variant="ghost" size="sm" onClick={() => progressSaveQueue.retry()}>
              {labels.progressRetry}
            </Button>
          </div>
        ) : null}

        <div className="ml-auto flex flex-wrap gap-2">
          <Button type="button" variant="ghost" size="sm" onClick={zoomOut} disabled={zoom === MIN_ZOOM}>
            {labels.zoomOut}
          </Button>
          <Button type="button" variant="ghost" size="sm" onClick={zoomIn} disabled={zoom === MAX_ZOOM}>
            {labels.zoomIn}
          </Button>
          <Button
            type="button"
            variant={zoom === "page-width" ? "secondary" : "ghost"}
            size="sm"
            onClick={() => setZoom("page-width")}
          >
            {labels.fitWidth}
          </Button>
        </div>
      </div>

      {error ? (
        <div className="border-b border-[var(--border)] p-3 md:px-5">
          <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-[var(--text-muted)]">
            <span>{labels.errorDescription}</span>
            <Button type="button" variant="ghost" size="sm" onClick={() => void loadAccess(true)}>
              {labels.retry}
            </Button>
          </div>
        </div>
      ) : null}

      <div className="bg-[var(--bg)] p-2 sm:p-3 md:p-5">
        <iframe
          src={frameSrc}
          title={labels.frameTitle}
          referrerPolicy="no-referrer"
          className="h-[72vh] min-h-[30rem] w-full rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] md:h-[78vh]"
        />
      </div>
    </Card>
  );
}
