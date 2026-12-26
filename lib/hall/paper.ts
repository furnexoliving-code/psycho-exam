/**
 * The hall screen's own view of a paper.
 *
 * A hall paper travels as a WatchPaper, like every other paper of the
 * portal. What makes it a hall paper is the `stimulus` on each question and
 * the `kindSettings` on the paper. Both come out of the database as loose
 * JSON, so nothing here trusts them: isStimulus looks at every field, and
 * asHallPaper answers null rather than hand the screen a question it cannot
 * draw.
 *
 * Relative imports only, and no server code: the test scripts compile this
 * file with plain tsc, and the exam screen in the browser uses it too.
 */

import { otherKind } from "../exam/others";
import type { HallShape } from "../exam/types";
import type { WatchPaper, WatchQuestion } from "../wt/types";
import { isFigureNumber } from "./figures";
import { isMemoryTimes, memoryTimes } from "./memory";
import { groupOf } from "./types";
import type { Box, KindSettings, RouteGrid, Stimulus, Table1 } from "./types";

export type HallQuestion = WatchQuestion & { stimulus: Stimulus };
export type HallPaper = WatchPaper & { questions: HallQuestion[]; kindSettings: KindSettings };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function isNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}
function isWhole(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value);
}
/** A letter of the map, or any other label that is not empty. */
function isLabel(value: unknown): value is string {
  return typeof value === "string" && value.trim() !== "";
}
/** The three choices A, B, C of a statement, in one language. */
function isThreeTexts(value: unknown): value is [string, string, string] {
  return Array.isArray(value) && value.length === 3 && value.every((text) => typeof text === "string");
}

const CORNERS: readonly unknown[] = ["TL", "TR", "BL", "BR"];

/** A drawn map with every field of the right type. Whether a circle or a house lies inside the grid is the map maker's check. */
function isRouteGrid(value: unknown): value is RouteGrid {
  if (!isRecord(value) || !isWhole(value.cols) || !isWhole(value.rows) || value.cols < 1 || value.rows < 1) return false;
  if (!Array.isArray(value.barriers) || !Array.isArray(value.houses)) return false;
  const barriers = value.barriers.every(
    (b) => isRecord(b) && (b.on === "h" || b.on === "v" || b.on === "x") && isWhole(b.row) && isWhole(b.col) && (b.at === undefined || isNumber(b.at)),
  );
  const houses = value.houses.every((h) => isRecord(h) && isWhole(h.n) && isWhole(h.col) && isWhole(h.row) && CORNERS.includes(h.corner));
  return barriers && houses;
}

/**
 * True when `value` is a stimulus of this shape in format 1, with every field of the right type.
 *
 * It looks at what the format fixes and the drawing relies on: five cells
 * under a row of digits, a map number from 1, a figure from 1 to 12, twelve
 * marks of X or -, five answer figures, three choices in each language.
 * The rules of a good question (which digits may be used, five different
 * numbers, a result that is among the answer figures) are not asked here:
 * those are the `check` of the shape, which can say what is wrong in words.
 */
export function isStimulus(value: unknown, shape: HallShape): value is Stimulus {
  if (!isRecord(value) || value.v !== 1 || value.t !== shape) return false;
  switch (shape) {
    case "strip":
      return true;
    case "digits":
      return typeof value.digits === "string" && /^[0-9]+$/.test(value.digits) && Array.isArray(value.cells) && value.cells.length === 5 && value.cells.every(isNumber);
    case "route":
      return (
        isWhole(value.group) &&
        value.group >= 1 &&
        isLabel(value.from) &&
        isLabel(value.to) &&
        (value.grid === undefined || isRouteGrid(value.grid)) &&
        (value.confirmed === undefined || typeof value.confirmed === "boolean")
      );
    case "ordering":
      return (
        isFigureNumber(value.figure) &&
        typeof value.marks === "string" &&
        /^[X-]{12}$/.test(value.marks) &&
        Array.isArray(value.row) &&
        value.row.length === 5 &&
        value.row.every(isFigureNumber)
      );
    case "statement":
      return isThreeTexts(value.en) && isThreeTexts(value.hi);
    case "dots":
      return isWhole(value.group) && value.group >= 1 && isWhole(value.size);
    case "yesno":
      return true;
    case "memory":
      return isWhole(value.group) && value.group >= 1 && typeof value.study === "string";
  }
}

const BOXES: readonly Box[] = ["A", "B", "C", "D"];

/** True when `value` is a whole Table 1: the boxes A to D with three whole numbers each. */
export function isTable1(value: unknown): value is Table1 {
  return (
    isRecord(value) &&
    BOXES.every((box) => {
      const levels = value[box];
      return Array.isArray(levels) && levels.length === 3 && levels.every(isWhole);
    })
  );
}

/**
 * kind_settings as it comes out of the database, made safe to read: only
 * the settings KindSettings names come through, and one of the wrong type
 * is left out as if it had never been set. A setting added to KindSettings
 * later must be added here as well, or the screen never sees it.
 */
export function kindSettingsOf(value: unknown): KindSettings {
  const settings: KindSettings = {};
  if (!isRecord(value)) return settings;
  const table1 = value.table1;
  if (isTable1(table1)) {
    settings.table1 = { A: [table1.A[0], table1.A[1], table1.A[2]], B: [table1.B[0], table1.B[1], table1.B[2]], C: [table1.C[0], table1.C[1], table1.C[2]], D: [table1.D[0], table1.D[1], table1.D[2]] };
  }
  if (isRecord(value.practice)) {
    const practice: NonNullable<KindSettings["practice"]> = {};
    if (typeof value.practice.skipInstructions === "boolean") practice.skipInstructions = value.practice.skipInstructions;
    if (typeof value.practice.submitEarly === "boolean") practice.submitEarly = value.practice.submitEarly;
    settings.practice = practice;
  }
  if (isMemoryTimes(value.memory)) settings.memory = { studyMin: value.memory.studyMin, answerMin: value.memory.answerMin, gapMin: value.memory.gapMin };
  return settings;
}

/**
 * The paper as the hall screen needs it, or null when it cannot be shown:
 * its kind is not a hall kind, a question has no stimulus of the paper's
 * shape, or (Information Ordering) a Table 1 is stored but is not a whole
 * table. In that last case the keys cannot be trusted, and drawing the
 * sample's table in its place would show the student a table the answers
 * were not worked out from.
 */
export function asHallPaper(paper: WatchPaper): HallPaper | null {
  const shape = otherKind(paper.category)?.shape;
  if (!shape) return null;

  // Read through a narrow cast: the shared types of lib/wt do not name these two fields yet.
  const stored = (paper as WatchPaper & { kindSettings?: unknown }).kindSettings;
  if (shape === "ordering" && isRecord(stored) && stored.table1 !== undefined && stored.table1 !== null && !isTable1(stored.table1)) return null;

  const questions: HallQuestion[] = [];
  for (const question of paper.questions) {
    const stimulus = (question as WatchQuestion & { stimulus?: unknown }).stimulus;
    if (!isStimulus(stimulus, shape)) return null;
    questions.push({ ...question, stimulus });
  }
  return { ...paper, questions, kindSettings: kindSettingsOf(stored) };
}

/** The numbers an instruction text may name: see fillInstruction. */
export interface InstructionCounts {
  questions: number;
  minutes: number;
  maps: number;
  perMap: number | null;
  /** The Memory Test only: the minutes of a Memory Screen, of a Test Screen and of the interval between two parts. */
  studyMin?: number;
  answerMin?: number;
  gapMin?: number;
}

/**
 * The counts of a paper: maps = distinct `group` values of its route questions (0 for other shapes);
 * perMap = the size every map shares, or null when the maps differ or there is none.
 *
 * A plain WatchPaper may be given as well as a HallPaper: its questions
 * count, and one without a route stimulus belongs to no map.
 */
export function instructionCounts(paper: { timeLimitMin: number; questions: readonly ({ stimulus?: unknown } | WatchQuestion)[]; category?: string; kindSettings?: KindSettings }): InstructionCounts {
  const sizes = new Map<number, number>();
  for (const question of paper.questions) {
    const stimulus = "stimulus" in question ? question.stimulus : undefined;
    // The maps of a Spatial Scanning paper, the grids of a Concentration paper or the parts of a Memory paper: a paper holds one kind.
    const group = isStimulus(stimulus, "route") || isStimulus(stimulus, "dots") || isStimulus(stimulus, "memory") ? groupOf(stimulus) : null;
    if (group !== null) sizes.set(group, (sizes.get(group) ?? 0) + 1);
  }
  const each = Array.from(sizes.values());
  const perMap = each.length > 0 && each.every((size) => size === each[0]) ? each[0] : null;
  const counts: InstructionCounts = { questions: paper.questions.length, minutes: paper.timeLimitMin, maps: sizes.size, perMap };
  // A Memory paper also names the minutes of its screens: its own where they are set, the sample's otherwise.
  return otherKind(paper.category)?.shape === "memory" ? { ...counts, ...memoryTimes(paper.kindSettings) } : counts;
}

const MARKS = /\{(questions|minutes|maps|perMap|studyMin|answerMin|gapMin)\}/g;

/**
 * Replaces {questions}, {minutes}, {maps} and {perMap} in a text, and on a Memory paper {studyMin},
 * {answerMin} and {gapMin}. A mark with nothing to put (perMap null) and any other text in braces are left
 * exactly as they are.
 *
 * The starting instruction text of a test names the number of questions
 * and the minutes inside its sentences. It is written with these marks so
 * that the sentence follows the paper instead of repeating the sample's
 * numbers. Text the owner types himself has no marks and is shown as typed.
 */
export function fillInstruction(text: string, counts: InstructionCounts): string {
  return text.replace(MARKS, (mark: string, name: keyof InstructionCounts) => {
    const value = counts[name];
    return typeof value === "number" && Number.isFinite(value) ? String(value) : mark;
  });
}
