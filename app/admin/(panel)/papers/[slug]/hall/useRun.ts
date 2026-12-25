"use client";

import { useState } from "react";
import type { HallOutcome } from "../../hall-actions";

/** Said when the server could not be reached at all. */
export const NO_ANSWER_FROM_PORTAL = "The portal did not answer. Check the internet connection and try again.";

/**
 * Runs one action of a form: the form is busy while it runs, and what it
 * answered is kept to be shown. A call that never reaches the server (the
 * connection dropped) is answered here in the same shape, so every form
 * shows it the same way.
 */
export function useRun() {
  const [busy, setBusy] = useState(false);
  const [outcome, setOutcome] = useState<HallOutcome | null>(null);

  const run = async (work: () => Promise<HallOutcome>): Promise<HallOutcome> => {
    setBusy(true);
    setOutcome(null);
    let answer: HallOutcome;
    try {
      answer = await work();
    } catch {
      answer = { ok: false, message: NO_ANSWER_FROM_PORTAL };
    }
    setOutcome(answer);
    setBusy(false);
    return answer;
  };

  return { busy, outcome, setOutcome, run };
}
