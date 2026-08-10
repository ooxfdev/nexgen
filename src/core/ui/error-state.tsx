import type { ReactNode } from "react";
import { Card } from "./card";

export function ErrorState({ title, description, action }: { title: string; description: string; action?: ReactNode }) {
  return (
    <Card className="border-[color-mix(in_srgb,var(--danger)_22%,transparent)] p-6">
      <div className="flex gap-4">
        <span className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full bg-[var(--danger)] shadow-[0_0_18px_color-mix(in_srgb,var(--danger)_45%,transparent)]" />
        <div>
          <h3 className="font-semibold">{title}</h3>
          <p className="mt-1 text-sm leading-6 text-[var(--text-muted)]">{description}</p>
          {action ? <div className="mt-4">{action}</div> : null}
        </div>
      </div>
    </Card>
  );
}
