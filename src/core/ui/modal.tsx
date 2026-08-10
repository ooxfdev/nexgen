"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { IconButton } from "./icon-button";

export function Modal({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
  closeLabel
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
  closeLabel: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      className="nexgen-dialog w-[min(92vw,34rem)] rounded-[var(--radius-xl)] border border-[var(--border-strong)] bg-[var(--surface-overlay)] p-0 text-[var(--text)] shadow-[var(--shadow-overlay)]"
      onCancel={(event) => {
        event.preventDefault();
        onOpenChange(false);
      }}
      onClose={() => onOpenChange(false)}
      aria-labelledby="nexgen-modal-title"
    >
      <div className="flex items-start gap-5 border-b border-[var(--border)] p-5">
        <div className="min-w-0 flex-1">
          <h2 id="nexgen-modal-title" className="text-lg font-semibold">{title}</h2>
          {description ? <p className="mt-1 text-sm leading-6 text-[var(--text-muted)]">{description}</p> : null}
        </div>
        <IconButton type="button" aria-label={closeLabel} onClick={() => onOpenChange(false)}>
          <span aria-hidden="true">×</span>
        </IconButton>
      </div>
      <div className="p-5">{children}</div>
      {footer ? <div className="flex justify-end gap-2 border-t border-[var(--border)] p-5">{footer}</div> : null}
    </dialog>
  );
}
