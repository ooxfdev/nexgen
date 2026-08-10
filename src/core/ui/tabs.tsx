"use client";

import { useState, type ReactNode } from "react";
import { cx } from "./styles";

export type TabItem = { value: string; label: string; content: ReactNode; disabled?: boolean };

export function Tabs({ items, defaultValue, ariaLabel }: { items: TabItem[]; defaultValue?: string; ariaLabel: string }) {
  const firstEnabled = items.find((item) => !item.disabled)?.value ?? "";
  const [active, setActive] = useState(defaultValue ?? firstEnabled);
  const current = items.find((item) => item.value === active) ?? items[0];

  return (
    <div>
      <div role="tablist" aria-label={ariaLabel} className="inline-flex max-w-full gap-1 overflow-x-auto rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface-raised)] p-1">
        {items.map((item) => (
          <button
            key={item.value}
            role="tab"
            aria-selected={active === item.value}
            aria-controls={`panel-${item.value}`}
            disabled={item.disabled}
            onClick={() => setActive(item.value)}
            className={cx(
              "min-h-9 whitespace-nowrap rounded-[calc(var(--radius-md)-4px)] px-3 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] disabled:opacity-40",
              active === item.value ? "bg-[var(--surface-active)] text-[var(--text)]" : "text-[var(--text-muted)] hover:text-[var(--text)]"
            )}
          >
            {item.label}
          </button>
        ))}
      </div>
      {current ? <div id={`panel-${current.value}`} role="tabpanel" className="mt-4">{current.content}</div> : null}
    </div>
  );
}
