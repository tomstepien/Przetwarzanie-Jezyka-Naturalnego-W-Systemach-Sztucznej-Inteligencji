import type { MouseEvent, ReactNode } from "react";

export default function Field({ label, stacked, children }: { label: string; stacked?: boolean; children: ReactNode }) {
  const focusControl = (e: MouseEvent<HTMLSpanElement>) => {
    const control = e.currentTarget.parentElement?.querySelector<HTMLElement>(
      'input:not(:disabled), [role="radio"][aria-checked="true"]:not(:disabled)',
    );
    control?.focus();
  };
  return (
    <div className="field" data-stacked={stacked || undefined}>
      <span className="field-label" aria-hidden="true" onClick={focusControl}>{label}</span>
      {children}
    </div>
  );
}
