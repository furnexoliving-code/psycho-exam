"use client";

import type { SaveState } from "@/lib/admin-result";
import { useKeptForm } from "./useKeptForm";

type Action = (prev: SaveState | null, formData: FormData) => Promise<SaveState>;

/**
 * A one-line form inside a table row.
 *
 * Same idea as SaveForm, but the row supplies its own small button, and the
 * outcome appears under it rather than beside it — a table cell has no width
 * to spare for a sentence.
 */
export function RowForm({
  action,
  children,
  className,
}: {
  action: Action;
  children: React.ReactNode;
  className?: string;
}) {
  const { state, pending, form, onSubmit, dispatch } = useKeptForm(action);

  return (
    <form ref={form} action={dispatch} onSubmit={onSubmit} className={className} data-pending={pending || undefined}>
      {children}
      {state && (
        <span
          role={state.ok ? undefined : "alert"}
          className={`mt-1 block text-[10px] font-semibold ${
            state.ok ? "text-green-700" : "text-red-700"
          }`}
        >
          {state.ok ? "✓ done" : `✕ ${state.message}`}
        </span>
      )}
    </form>
  );
}
