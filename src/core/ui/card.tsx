import type { ComponentPropsWithoutRef } from "react";
import { cx } from "./styles";

export function Card({ className, ...props }: ComponentPropsWithoutRef<"section">) {
  return (
    <section
      {...props}
      className={cx(
        "rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] shadow-[var(--shadow-card)]",
        className
      )}
    />
  );
}
