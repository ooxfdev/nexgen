import { Card } from "./card";

export function StatCard({ label, value, detail, indicator }: { label: string; value: string; detail: string; indicator?: "positive" | "neutral" }) {
  return (
    <Card className="p-4">
      <div className="flex items-start justify-between gap-4">
        <p className="text-xs font-medium text-[var(--text-muted)]">{label}</p>
        {indicator === "positive" ? (
          <span className="mt-1 h-2 w-2 rounded-full bg-[var(--accent)] shadow-[0_0_16px_color-mix(in_srgb,var(--accent)_70%,transparent)]" />
        ) : null}
      </div>
      <p className="mt-3 text-2xl font-semibold tracking-[-0.03em]">{value}</p>
      <p className="mt-1 text-xs text-[var(--text-subtle)]">{detail}</p>
    </Card>
  );
}
