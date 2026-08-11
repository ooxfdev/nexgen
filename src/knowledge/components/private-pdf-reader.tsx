"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Button } from "@/core/ui/button";
import { Card } from "@/core/ui/card";
import { ErrorState } from "@/core/ui/error-state";
import { Skeleton } from "@/core/ui/skeleton";

type PdfAccessResponse = {
  signedUrl: string;
  expiresInSeconds: number;
  pageCount: number;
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
};

const MIN_ZOOM = 75;
const MAX_ZOOM = 200;
const ZOOM_STEP = 25;

type ZoomMode = number | "page-width";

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

export function PrivatePdfReader({
  resourceId,
  totalPages,
  labels
}: {
  resourceId: string;
  totalPages: number;
  labels: ReaderLabels;
}) {
  const [access, setAccess] = useState<PdfAccessResponse | null>(null);
  const [page, setPage] = useState(1);
  const [zoom, setZoom] = useState<ZoomMode>("page-width");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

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

  const frameSrc = useMemo(() => {
    if (!access) return null;
    const zoomValue = zoom === "page-width" ? "page-width" : String(zoom);
    return `${access.signedUrl}#page=${page}&zoom=${zoomValue}`;
  }, [access, page, zoom]);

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
          onClick={() => setPage((current) => Math.max(1, current - 1))}
        >
          {labels.previous}
        </Button>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          disabled={page >= totalPages}
          onClick={() => setPage((current) => Math.min(totalPages, current + 1))}
        >
          {labels.next}
        </Button>

        <span className="min-w-28 px-2 text-center text-xs font-semibold text-[var(--text-muted)]" aria-live="polite">
          {labels.pageStatus
            .replace("{page}", String(page))
            .replace("{total}", String(totalPages))}
        </span>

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
