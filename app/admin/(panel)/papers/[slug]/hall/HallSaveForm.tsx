"use client";

import type { SaveState } from "@/lib/admin-result";
import { useKeptForm } from "@/components/admin/useKeptForm";
import { primary } from "./look";

type Action = (prev: SaveState | null, formData: FormData) => Promise<SaveState>;

/**
 * A form that saves where it stands and keeps what was typed when the save
 * is refused, as the forms of ALP's paper page do (useKeptForm). It differs
 * from them in one thing: the action's own sentence is shown as it is, since
 * the Station Master actions answer in whole sentences.
 */
export function HallSaveForm({ action, submitLabel, children, className }: { action: Action; submitLabel: string; children: React.ReactNode; className?: string }) {
  const { state, pending, form, onSubmit, dispatch } = useKeptForm(action);
  return (
    <form ref={form} action={dispatch} onSubmit={onSubmit} className={className}>
      {children}
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <button type="submit" disabled={pending} className={primary}>
          {pending ? "Saving…" : submitLabel}
        </button>
        {state && (
          <span role={state.ok ? "status" : "alert"} className={`text-[13px] font-semibold ${state.ok ? "text-green-700" : "text-red-700"}`}>
            {state.ok ? `✓ ${state.message}` : `✕ Not saved: ${state.message}`}
          </span>
        )}
      </div>
    </form>
  );
}
