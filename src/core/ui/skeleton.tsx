import { cx } from "./styles";

export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden="true" className={cx("animate-pulse rounded-[var(--radius-sm)] bg-[var(--surface-skeleton)]", className)} />;
}
