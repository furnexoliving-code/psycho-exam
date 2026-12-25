"use client";

import { startTransition, useActionState, useEffect, useRef, type FormEvent } from "react";
import type { SaveState } from "@/lib/admin-result";

type Action = (prev: SaveState | null, formData: FormData) => Promise<SaveState>;

/**
 * Runs a form's action so that the form keeps what the admin typed.
 *
 * Left to itself React puts a form back to its starting values the moment
 * its action has run, whatever the action answered. Two things went wrong
 * with that:
 *
 *  - a save refused for one wrong field handed the old values back, and
 *    everything else that had been typed was gone;
 *  - a number typed and saved with Enter was saved, and the box then
 *    showed the old number again, because a number box is not given its
 *    new starting value while the cursor is in it. The next save wrote
 *    the old number back.
 *
 * So the form is sent by hand. The cursor leaves a number box before the
 * save goes and is put back after it, and the form returns to its saved
 * values only after a save that worked, when the page's fresh values have
 * arrived.
 *
 * The form still carries the action itself (`dispatch`), for a press that
 * comes before the page's script has loaded.
 */
export function useKeptForm(action: Action) {
  const [state, dispatch, pending] = useActionState(action, null);
  const form = useRef<HTMLFormElement>(null);
  /** The number box the cursor was taken out of, to be given back. */
  const left = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!state) return;
    if (state.ok) form.current?.reset();
    const box = left.current;
    left.current = null;
    // Given back only if the admin has not gone anywhere else in the meantime.
    if (box && box.isConnected && (document.activeElement === document.body || document.activeElement === null)) box.focus();
  }, [state]);

  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (pending) return;
    const el = e.currentTarget;
    const data = new FormData(el);
    // A form sent by hand does not say which button was pressed: said here.
    const by = (e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | HTMLInputElement | null;
    if (by?.name) data.set(by.name, by.value);
    const active = document.activeElement;
    if (active instanceof HTMLInputElement && active.type === "number" && el.contains(active)) {
      left.current = active;
      active.blur();
    }
    startTransition(() => dispatch(data));
  };

  return { state, pending, form, onSubmit, dispatch };
}
