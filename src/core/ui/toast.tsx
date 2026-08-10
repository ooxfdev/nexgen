"use client";

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";

export type ToastTone = "neutral" | "success" | "warning" | "danger";
type ToastItem = { id: number; title: string; description?: string; tone: ToastTone };
type ToastInput = Omit<ToastItem, "id">;

const ToastContext = createContext<{ toast: (input: ToastInput) => void } | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);

  const toast = useCallback((input: ToastInput) => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setItems((current) => [...current, { ...input, id }].slice(-4));
    window.setTimeout(() => setItems((current) => current.filter((item) => item.id !== id)), 4500);
  }, []);

  const value = useMemo(() => ({ toast }), [toast]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="fixed bottom-20 right-4 z-[70] flex w-[min(92vw,24rem)] flex-col gap-2 lg:bottom-5" aria-live="polite" aria-atomic="false">
        {items.map((item) => (
          <div key={item.id} className="rounded-[var(--radius-md)] border border-[var(--border-strong)] bg-[var(--surface-overlay)] p-4 shadow-[var(--shadow-overlay)]">
            <div className="flex gap-3">
              <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full toast-dot-${item.tone}`} aria-hidden="true" />
              <div>
                <p className="text-sm font-semibold">{item.title}</p>
                {item.description ? <p className="mt-1 text-xs leading-5 text-[var(--text-muted)]">{item.description}</p> : null}
              </div>
            </div>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const value = useContext(ToastContext);
  if (!value) throw new Error("useToast must be used inside ToastProvider");
  return value;
}
