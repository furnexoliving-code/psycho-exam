"use client";

import { useEffect, useState } from "react";
import type { SaveState } from "@/lib/admin-result";
import { useKeptForm } from "@/components/admin/useKeptForm";

type Action = (prev: SaveState | null, formData: FormData) => Promise<SaveState>;

/**
 * A table of rows with tick boxes, and one bar of buttons that stays in
 * view under it. The rows and the buttons are drawn by the page; this
 * holds the form, counts the ticks and says what the last press did.
 *
 * What was typed survives a press that failed: the form is cleared only
 * after one that worked, when the page's fresh rows have arrived.
 *
 * A button that needs ticked rows carries the classes of `needsTicks`
 * (ui.tsx): it is dimmed while nothing is ticked. A tick box named `ids`
 * is a row; one with `data-pick-all` ticks every row on the page.
 */
export function RowsForm({
  action,
  hidden,
  children,
  primary,
  bar,
}: {
  action: Action;
  /** Hidden fields the action needs: name and value. */
  hidden: Record<string, string>;
  children: React.ReactNode;
  /** The button that needs no ticks, first in the bar. */
  primary?: React.ReactNode;
  /** The buttons that work on the ticked rows. */
  bar?: React.ReactNode;
}) {
  // Sent by hand, and cleared only after a press that worked (see useKeptForm).
  const { state, pending, form, onSubmit, dispatch } = useKeptForm(action);
  const [picked, setPicked] = useState(0);

  // The ticks are counted from the browser's own "change" event, not React's:
  // after the form is cleared below, React still remembers a box as ticked and
  // says nothing when that same box is ticked again, which left the buttons dimmed.
  useEffect(() => {
    const el = form.current;
    if (!el) return;
    const boxes = () => Array.from(el.querySelectorAll<HTMLInputElement>('input[name="ids"]'));
    const onChange = (e: Event) => {
      const target = e.target as HTMLInputElement;
      const all = target.dataset?.pickAll !== undefined;
      if (all) for (const b of boxes()) b.checked = target.checked;
      if (all || target.name === "ids") setPicked(boxes().filter((b) => b.checked).length);
    };
    el.addEventListener("change", onChange);
    return () => el.removeEventListener("change", onChange);
  }, []);

  useEffect(() => {
    if (state?.ok) setPicked(0);
  }, [state]);

  return (
    <form ref={form} action={dispatch} onSubmit={onSubmit} className="group/rows" data-none={picked === 0 ? "" : undefined}>
      {/* Enter in a text box saves: without this it would press the first arrow of the first row. */}
      <button type="submit" name="do" value="save" tabIndex={-1} aria-hidden="true" className="sr-only">
        Save
      </button>
      {Object.entries(hidden).map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}
      {children}
      <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-2 rounded-b-xl border-t border-gray-200 bg-white py-2.5 sm:sticky sm:bottom-0 sm:z-10 sm:-mx-4 sm:px-4 sm:shadow-[0_-6px_14px_rgba(13,42,107,0.07)]">
        {primary}
        {bar && (
          <>
            {primary && <span className="mx-1 hidden h-6 w-px bg-gray-200 sm:block" aria-hidden="true" />}
            <span className="text-[12px] font-bold tabular-nums text-gray-500">{picked} ticked:</span>
            {bar}
          </>
        )}
        <span className="ml-auto min-w-0">
          {pending ? (
            <span className="text-[12.5px] font-semibold text-[#0d2a6b]">Saving…</span>
          ) : (
            state && (
              <span role={state.ok ? "status" : "alert"} className={`block max-w-[52ch] text-[12.5px] font-semibold ${state.ok ? "text-green-700" : "text-red-700"}`}>
                {state.ok ? `✓ ${state.message}` : `✕ ${state.message}`}
              </span>
            )
          )}
        </span>
      </div>
    </form>
  );
}

/**
 * A button of a form that asks before it goes. With `unless`, the name of
 * a field the press needs, it does not ask while that field is blank: the
 * press is then refused with the reason, and a question first would be
 * about nothing.
 */
export function AskButton({
  name = "do",
  value,
  ask,
  unless,
  className,
  children,
  title,
}: {
  name?: string;
  value: string;
  ask: string;
  unless?: string;
  className?: string;
  children: React.ReactNode;
  title?: string;
}) {
  return (
    <button
      type="submit"
      name={name}
      value={value}
      title={title}
      className={className}
      onClick={(e) => {
        const form = e.currentTarget.form;
        if (unless && form && !String(new FormData(form).get(unless) ?? "")) return;
        if (!window.confirm(ask)) e.preventDefault();
      }}
    >
      {children}
    </button>
  );
}

/**
 * A small form of one or more buttons, each a `do`: it says what the
 * press did under the buttons, and keeps the page where it stands. What
 * was typed stays after a press that was refused (see useKeptForm).
 */
export function ActForm({ action, hidden, children, className, quiet = false }: { action: Action; hidden?: Record<string, string>; children: React.ReactNode; className?: string; quiet?: boolean }) {
  const { state, pending, form, onSubmit, dispatch } = useKeptForm(action);
  return (
    <form ref={form} action={dispatch} onSubmit={onSubmit} className={className} aria-busy={pending || undefined}>
      {Object.entries(hidden ?? {}).map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}
      <fieldset disabled={pending} className="contents">
        {children}
      </fieldset>
      {state && !(quiet && state.ok) && (
        <p role={state.ok ? "status" : "alert"} className={`mt-1.5 basis-full text-[12px] font-semibold ${state.ok ? "text-green-700" : "text-red-700"}`}>
          {state.ok ? `✓ ${state.message}` : `✕ ${state.message}`}
        </p>
      )}
    </form>
  );
}
