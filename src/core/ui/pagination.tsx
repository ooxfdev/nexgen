import type { Route } from "next";
import { ButtonLink, buttonClassName } from "./button";

export function Pagination({
  page,
  totalPages,
  previousHref,
  nextHref,
  labels
}: {
  page: number;
  totalPages: number;
  previousHref?: Route;
  nextHref?: Route;
  labels: {
    nav: string;
    previous: string;
    next: string;
    page: string;
  };
}) {
  if (totalPages <= 1) return null;

  return (
    <nav aria-label={labels.nav} className="flex items-center justify-between gap-3">
      {previousHref ? (
        <ButtonLink href={previousHref} variant="secondary" size="sm">
          {labels.previous}
        </ButtonLink>
      ) : (
        <span
          aria-disabled="true"
          className={buttonClassName({
            variant: "secondary",
            size: "sm",
            className: "pointer-events-none opacity-45"
          })}
        >
          {labels.previous}
        </span>
      )}

      <span
        className="text-xs font-semibold text-[var(--text-muted)]"
        aria-live="polite"
        data-page={page}
      >
        {labels.page}
      </span>

      {nextHref ? (
        <ButtonLink href={nextHref} variant="secondary" size="sm">
          {labels.next}
        </ButtonLink>
      ) : (
        <span
          aria-disabled="true"
          className={buttonClassName({
            variant: "secondary",
            size: "sm",
            className: "pointer-events-none opacity-45"
          })}
        >
          {labels.next}
        </span>
      )}
    </nav>
  );
}
