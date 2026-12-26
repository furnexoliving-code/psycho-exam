/**
 * The rules of the shapes of a hall question, behind one door.
 *
 * A shape's module is the one place that knows how its questions are typed,
 * what is wrong with one, and (for the two shapes the portal can solve) what
 * the right answer is. The form in the browser, the server action that
 * saves, "Check this paper" and the review all call the same functions, so
 * what the admin is told while typing is what the server decides.
 *
 * The browser's reading is only a courtesy. The server reads the text again
 * and works the key out again; it never takes a key from a browser.
 *
 * Relative imports only, and no server code: the test script compiles this
 * folder with plain tsc.
 */

import type { HallShape } from "../../exam/types";
import type { KindSettings, ParsedQuestion, ShapeModule, StoredQuestion } from "../types";
import { digits, digitsSummary } from "./digits";
import { checkGrids, dots } from "./dots";
import { checkParts, memory } from "./memory";
import { NO_TABLE, ordering, orderingSummary } from "./ordering";
import { checkMaps, route } from "./route";
import { statement } from "./statement";
import { NO_ANSWER, strip } from "./strip";
import { yesno } from "./yesno";

const MODULES: Record<HallShape, ShapeModule> = { strip, digits, route, ordering, statement, dots, yesno, memory };

/** The rules of one shape of question. */
export function shapeModule(shape: HallShape): ShapeModule {
  return MODULES[shape];
}

/**
 * Everything wrong with the stored questions of a paper, as whole sentences
 * for the list "Check this paper" prints: "Question 3: the odd digits add
 * up to 31, but none of A to E is 31."
 *
 * `questions` must be in the order the student sees them. The number in a
 * sentence is the place in that list (1 for the first), not the row's
 * `position`, which starts at 0 and has gaps after a question is deleted.
 * An empty list means every question is in order; it does not mean the
 * paper has questions.
 */
export function checkQuestions(shape: HallShape, questions: readonly StoredQuestion[], settings: KindSettings): string[] {
  const rules = shapeModule(shape);
  const out: string[] = [];
  let tableMissing = false;
  for (let i = 0; i < questions.length; i++) {
    for (const message of rules.check(questions[i], settings)) {
      // A finding about the paper itself is said once, not once for every question.
      if (message === NO_TABLE) tableMissing = true;
      else out.push(message === NO_ANSWER ? `Question ${i + 1} has no answer yet.` : `Question ${i + 1}: ${message}`);
    }
  }
  if (tableMissing) out.unshift(NO_TABLE);
  if (shape === "route") out.push(...checkMaps(questions));
  if (shape === "dots") out.push(...checkGrids(questions));
  // The name of a station is in the question's prompt: a caller that hands it over also hears of a station asked twice.
  if (shape === "memory") out.push(...checkParts(questions));
  return out;
}

/** What one typed line of a box came to. */
export interface LineRead {
  /** The line of the box, counted from 1. */
  line: number;
  /** The line as typed. */
  text: string;
  /** The question the line makes; null when something is wrong with it. */
  question: ParsedQuestion | null;
  /** What is wrong, in the same sentences `parse` gives ("Line 3: ..."). */
  problems: string[];
  /** For a good line of Test 2 or Test 4, the working printed under the box; otherwise "". */
  summary: string;
}

/**
 * A box read line by line, for the lines a form prints under it while the
 * admin types. Empty lines and lines that start with # are left out.
 *
 * It is `parse` asked about one line at a time, so it says nothing that
 * `parse` does not say. It suits the boxes whose lines stand alone (Tests 2,
 * 4 and 5). The routes of Test 3 depend on their map: read those with the
 * route module's `parse` and `mapHeader`.
 */
export function readLines(shape: HallShape, text: string, settings: KindSettings): LineRead[] {
  const rules = shapeModule(shape);
  const out: LineRead[] = [];
  String(text ?? "")
    .split(/\r\n|\r|\n/)
    .forEach((typed, i) => {
      if (typed.trim() === "" || typed.trim().startsWith("#")) return;
      // The empty lines in front keep the line's own number in the sentences.
      const read = rules.parse("\n".repeat(i) + typed, settings);
      const question = read.problems.length === 0 ? (read.questions[0] ?? null) : null;
      let summary = "";
      if (question && shape === "digits") summary = digitsSummary(question.stimulus, settings);
      if (question && shape === "ordering") summary = orderingSummary(question.stimulus, settings);
      out.push({ line: i + 1, text: typed, question, problems: read.problems.map((problem) => problem.message), summary });
    });
  return out;
}

export { digitsNotes, digitsSummary } from "./digits";
export { DOT_CHOICES, DOT_SIZES, checkGrids, dotsPrompt, gridHeader, gridNotes, gridsText } from "./dots";
export { MEMORY_LETTERS, MEMORY_LETTERS_MAX, MEMORY_LETTERS_MIN, checkParts, memoryLetters, opensPart, partHeader, partNotes, partsText } from "./memory";
export { NO_TABLE, orderingSummary, runBoxes } from "./ordering";
export { ROUTE_HOUSES, checkMaps, mapHeader, routesText } from "./route";
export { YES_NO } from "./yesno";
export { NO_ANSWER, STRIP_CHOICES, isPictureAddress, pictureProblem, readKey, stripHasLetters, stripLine, stripRange } from "./strip";
