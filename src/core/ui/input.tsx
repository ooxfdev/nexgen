import { forwardRef, type InputHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { cx } from "./styles";

const fieldBase =
  "w-full rounded-[var(--radius-md)] border bg-[var(--surface-input)] text-sm text-[var(--text)] outline-none transition placeholder:text-[var(--text-subtle)] focus:border-[var(--border-focus)] focus:ring-2 focus:ring-[var(--focus-ring-soft)] disabled:cursor-not-allowed disabled:opacity-55";

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement> & { invalid?: boolean }>(
  function Input({ className, invalid = false, ...props }, ref) {
    return (
      <input
        ref={ref}
        aria-invalid={invalid || undefined}
        className={cx(
          fieldBase,
          "h-11 px-3.5",
          invalid ? "border-[var(--danger)]" : "border-[var(--border)]",
          className
        )}
        {...props}
      />
    );
  }
);

export const Textarea = forwardRef<
  HTMLTextAreaElement,
  TextareaHTMLAttributes<HTMLTextAreaElement> & { invalid?: boolean }
>(function Textarea({ className, invalid = false, ...props }, ref) {
  return (
    <textarea
      ref={ref}
      aria-invalid={invalid || undefined}
      className={cx(
        fieldBase,
        "min-h-28 resize-y px-3.5 py-3",
        invalid ? "border-[var(--danger)]" : "border-[var(--border)]",
        className
      )}
      {...props}
    />
  );
});
