/**
 * The clock of the Memory Test (Metro, Test 1), which is ALP's Railway
 * Track Route Test sat on the hall screen.
 *
 * The test runs in parts. Each part is a Memory Screen (the map with the
 * names of its stations) for a fixed time, then a Test Screen (the same
 * map with letters, and the stations asked) for a fixed time. Between two
 * parts there is an interval. Nothing is clicked to move on: the clock
 * turns every screen, as in the hall.
 *
 * So what is on screen follows from one number alone: how many seconds of
 * the test have gone by. This file works that out, and how many minutes
 * the whole test takes. It holds no state and reads no clock of its own.
 *
 * Relative imports only, and no server code: the test script compiles this
 * file with plain tsc, and the screen in the browser uses it too.
 */

import type { KindSettings } from "./types";

/** The minutes of a Memory Screen, of a Test Screen and of the interval between two parts. */
export interface MemoryTimes {
  studyMin: number;
  answerMin: number;
  gapMin: number;
}

/** The times of the sample test: one minute each. The starting values of a new paper; settings afterwards. */
export const MEMORY_TIMES: MemoryTimes = { studyMin: 1, answerMin: 1, gapMin: 1 };

/** The most minutes one screen may be given. */
export const MEMORY_MINUTES_MAX = 30;

function whole(value: unknown, min: number): number | null {
  return typeof value === "number" && Number.isInteger(value) && value >= min && value <= MEMORY_MINUTES_MAX ? value : null;
}

/** True when `value` holds three whole numbers of minutes a paper may be given: at least 1 for a screen, 0 or more for the interval. */
export function isMemoryTimes(value: unknown): value is MemoryTimes {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
  const times = value as Record<string, unknown>;
  return whole(times.studyMin, 1) !== null && whole(times.answerMin, 1) !== null && whole(times.gapMin, 0) !== null;
}

/** The times of a paper: its own where they are set and sound, the sample's otherwise. */
export function memoryTimes(settings: KindSettings | null | undefined): MemoryTimes {
  const own = settings?.memory;
  return isMemoryTimes(own) ? { studyMin: own.studyMin, answerMin: own.answerMin, gapMin: own.gapMin } : { ...MEMORY_TIMES };
}

/**
 * The minutes of the whole test: every part's two screens, and the
 * intervals between the parts. A paper with no part yet is counted as one,
 * so that it never has a test of no minutes.
 */
export function memoryMinutes(times: MemoryTimes, parts: number): number {
  const n = Math.max(1, Math.floor(parts));
  return n * (times.studyMin + times.answerMin) + (n - 1) * times.gapMin;
}

/** What is on screen at one moment of the test. */
export interface MemoryMoment {
  /** "study": the Memory Screen. "answer": the Test Screen. "gap": the interval before the next part. */
  phase: "study" | "answer" | "gap";
  /** The part, counted from 0. In an interval: the part that has just ended. */
  part: number;
  /** The seconds this screen still has. */
  leftSec: number;
}

/**
 * The screen that is open when `elapsedSec` seconds of the test have gone
 * by, on a paper of `parts` parts whose clock runs for `totalSec` seconds.
 *
 * The last Test Screen stays open until the paper's own clock ends the
 * test. On a paper whose minutes follow its parts that is the same moment;
 * were the clock ever longer, the extra time is answering time and no
 * screen is left empty.
 */
export function memoryAt(times: MemoryTimes, parts: number, totalSec: number, elapsedSec: number): MemoryMoment {
  const n = Math.max(1, Math.floor(parts));
  const study = times.studyMin * 60;
  const answer = times.answerMin * 60;
  const gap = times.gapMin * 60;
  let from = 0;
  const at = Math.max(0, elapsedSec);
  for (let part = 0; part < n; part++) {
    if (at < from + study) return { phase: "study", part, leftSec: from + study - at };
    from += study;
    const last = part === n - 1;
    const end = last ? Math.max(from + answer, totalSec) : from + answer;
    if (at < end || last) return { phase: "answer", part, leftSec: Math.max(0, end - at) };
    from += answer;
    if (at < from + gap) return { phase: "gap", part, leftSec: from + gap - at };
    from += gap;
  }
  return { phase: "answer", part: n - 1, leftSec: 0 };
}

/**
 * How many parts have had their Test Screen opened by this moment: what the
 * answer sheet records as "shown". A part still on its Memory Screen has
 * shown no question yet.
 */
export function memoryPartsShown(moment: MemoryMoment): number {
  return moment.phase === "study" ? moment.part : moment.part + 1;
}
