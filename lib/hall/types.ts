/**
 * The words of the hall screen: what a question of an exam other than ALP is
 * stored as, and what one shape of question must be able to do.
 *
 * A hall question is data (`stimulus`), not a picture with a typed key, so
 * that the portal can draw it, check it and, for most shapes, work out the
 * key itself. Each of the five shapes has one module of rules
 * (lib/hall/shapes) that follows the ShapeModule contract below.
 *
 * Relative imports only, and no server code: the test scripts compile this
 * file with plain tsc.
 */

import type { Bilingual, OptionValue } from "../wt/types";
import type { HallShape } from "../exam/types";

/** Table 1 of the Information Ordering Test: for each Process box, the change at Level-1, Level-2, Level-3. */
export type Box = "A" | "B" | "C" | "D";
export type Table1 = Record<Box, [number, number, number]>;

/** The values printed in the official sample paper. The starting value of a new paper; a setting afterwards. */
export const OFFICIAL_TABLE1: Table1 = { A: [1, -2, 3], B: [2, -3, -1], C: [2, -1, 3], D: [-3, -2, 1] };

/**
 * watch_papers.kind_settings. Public: it is shown to the candidate. Never a key.
 * A setting added here must also be added to kindSettingsOf (lib/hall/paper.ts),
 * which lets only the settings it knows through to the screen.
 */
export interface KindSettings {
  /** ordering only. */
  table1?: Table1;
  /** How the paper behaves when it is sat on its own. Ignored inside a Full Mock. */
  practice?: { skipInstructions?: boolean; submitEarly?: boolean };
  /**
   * memory only: the whole minutes of the Memory Screen of a part, of its
   * Test Screen, and of the interval between two parts. The minutes of the
   * whole test follow from these and the number of parts (lib/hall/memory.ts).
   */
  memory?: { studyMin: number; answerMin: number; gapMin: number };
}

/** A map of the Spatial Scanning Test as data (spec 03, section 3.7). Used by the map maker of Phase 5. */
export interface RouteGrid {
  /** Vertical streets (8 in the hall) and horizontal streets (7 in the hall). */
  cols: number;
  rows: number;
  /** "h": on horizontal street `row` between vertical streets col and col+1. "v": on vertical street `col` between rows row and row+1. "x": on the crossing itself. `at` (0..1) is only for drawing. */
  barriers: ({ on: "h"; row: number; col: number; at?: number } | { on: "v"; col: number; row: number; at?: number } | { on: "x"; col: number; row: number })[];
  /** In the cell right of street `col` and under street `row`, in that corner of the cell. */
  houses: { n: number; col: number; row: number; corner: "TL" | "TR" | "BL" | "BR" }[];
}

/** watch_questions.stimulus: what a question shows, as data. `v` is the version of the format. */
export type Stimulus =
  /** Test 1. The picture is in image_url, the choices in options. */
  | { v: 1; t: "strip" }
  /** Test 2. `digits`: the row, digits only. `cells`: the five numbers under A to E. */
  | { v: 1; t: "digits"; digits: string; cells: number[] }
  /** Test 3. `group`: which map (1, 2, ...). The map is a picture in image_url, or `grid` when it was drawn in the panel. `confirmed`: the admin fixed the answer by hand after the solver found a tie. */
  | { v: 1; t: "route"; group: number; from: string; to: string; grid?: RouteGrid; confirmed?: boolean }
  /** Test 4. `figure`: the test figure, 1 to 12. `marks`: twelve characters, X or -, boxes A B C D, three levels each. `row`: the five answer figures. */
  | { v: 1; t: "ordering"; figure: number; marks: string; row: number[] }
  /** Test 5. The statement is in prompt_en / prompt_hi; these are its three choices A, B, C. */
  | { v: 1; t: "statement"; en: [string, string, string]; hi: [string, string, string] }
  /** Section Controller, Test 2. `group`: which grid (1, 2, ...); the grid is a picture in image_url. `size`: the dots of the groups to count (5, 6 or 7). */
  | { v: 1; t: "dots"; group: number; size: number }
  /** Section Controller, Test 5. The statement is in prompt_en / prompt_hi; the two choices are Y and N. */
  | { v: 1; t: "yesno" }
  /**
   * Metro, Test 1. `group`: which part (1, 2, ...). `study`: the picture of the Memory Screen, the map with the
   * names of its stations. The picture of the Test Screen (the same map with letters) is in image_url, the
   * station asked in prompt_en, the letters in options.
   */
  | { v: 1; t: "memory"; group: number; study: string };

/** The map, grid or part a question belongs to, for the shapes that show one group at a time; null for every other question. */
export function groupOf(stimulus: Stimulus | null | undefined): number | null {
  return stimulus && (stimulus.t === "route" || stimulus.t === "dots" || stimulus.t === "memory") && Number.isInteger(stimulus.group) ? stimulus.group : null;
}

/** watch_questions.scoring: server only. Phase 6; null until then. */
export interface Scoring {
  v: 1;
  /** The name of the dimension this statement counts towards (at most two names in a paper). */
  dim: string;
  /** The points for A, B and C. */
  points: [number, number, number];
}

/** The reserved entry of the answer sheet: how many questions have been shown (maps opened so far). */
export const REACHED_KEY = "_reached";

/** One question as a form or a bulk paste gives it, before it is stored. */
export interface ParsedQuestion {
  promptEn: string;
  promptHi: string;
  options: OptionValue[];
  stimulus: Stimulus;
  imageUrl: string | null;
  /** Typed by the admin (strip, route by picture). Ignored where the key is computed or there is none. */
  typedAnswer: OptionValue | null;
}

/** A problem in plain words. `line` is the line of the paste, counted from 1. */
export interface Problem { line?: number; message: string }

/** A stored question, as the checks see it. */
export interface StoredQuestion {
  position: number;
  options: OptionValue[];
  answer: OptionValue | "";
  imageUrl: string | null;
  stimulus: Stimulus | null;
}

/** A stored question with its two prompt texts: what `line` needs to write a question back as typed. */
export type StoredLine = StoredQuestion & { promptEn: string; promptHi: string };

export interface ShapeModule {
  shape: HallShape;
  /** "S": one column. "D": reference pane left (60 %), questions right (40 %). */
  layout: "S" | "D";
  /** "all": every question on one page, button Save. "group": one map per page, button Save & Next (in the Memory Test the clock turns the page). */
  paging: "all" | "group";
  /** The key is worked out by the portal and never typed. */
  computed: boolean;
  /** False: there is no right answer. */
  scored: boolean;
  /** A bulk paste into questions, with every problem found. Never throws. */
  parse(text: string, settings: KindSettings): { questions: ParsedQuestion[]; problems: Problem[] };
  /** The right answer of a computed shape; null where it is typed or there is none. */
  key(stimulus: Stimulus, settings: KindSettings): OptionValue | null;
  /** Everything wrong with one stored question, in plain words; empty when it is in order. */
  check(question: StoredQuestion, settings: KindSettings): string[];
  /** How the answer comes about, for the review after the paper is submitted. */
  explain?(stimulus: Stimulus, settings: KindSettings): Bilingual[];
  /** The stored question written back as the one line the admin would type for it.
   *  Parsing that line again must give the same question. Null: this shape has no typed line (a picture). */
  line(question: StoredLine): string | null;
}
