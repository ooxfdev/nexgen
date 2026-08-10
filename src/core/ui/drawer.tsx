"use client";

import { useEffect, type ReactNode } from "react";
import { IconButton } from "./icon-button";
import { cx } from "./styles";

export function Drawer({
  open,
  onOpenChange,
  title,
  children,
  side = "right",
  closeLabel
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  children: ReactNode;
  side?: "left" | "right";
  closeLabel: string;
}) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onOpenChange(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onOpenChange]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50" role="presentation">
      <button className="absolute inset-0 cursor-default bg-black/60 backdrop-blur-[2px]" aria-label={closeLabel} onClick={() => onOpenChange(false)} />
      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby="nexgen-drawer-title"
        className={cx(
          "absolute inset-y-0 w-[min(92vw,28rem)] border-[var(--border-strong)] bg-[var(--surface-overlay)] shadow-[var(--shadow-overlay)]",
          side === "right" ? "right-0 border-l" : "left-0 border-r"
        )}
      >
        <div className="flex h-16 items-center gap-4 border-b border-[var(--border)] px-5">
          <h2 id="nexgen-drawer-title" className="flex-1 font-semibold">{title}</h2>
          <IconButton type="button" aria-label={closeLabel} onClick={() => onOpenChange(false)}><span aria-hidden="true">×</span></IconButton>
        </div>
        <div className="h-[calc(100%-4rem)] overflow-y-auto p-5">{children}</div>
      </aside>
    </div>
  );
}
