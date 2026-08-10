import type { ReactNode } from "react";

export function FormField({
  id,
  label,
  hint,
  error,
  required,
  children
}: {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  required?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-3">
        <label htmlFor={id} className="text-sm font-semibold text-[var(--text)]">
          {label}
          {required ? <span className="ml-1 text-[var(--danger)]" aria-hidden="true">*</span> : null}
        </label>
        {hint ? <span className="text-xs text-[var(--text-subtle)]">{hint}</span> : null}
      </div>
      {children}
      {error ? (
        <p id={`${id}-error`} role="alert" className="text-xs text-[var(--danger)]">
          {error}
        </p>
      ) : null}
    </div>
  );
}
