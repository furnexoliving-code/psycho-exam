/**
 * Test 4, the Information Ordering Test: a test figure, four Process boxes
 * with three places each, and five answer figures.
 *
 * Nobody types the right answer of this test either. The test figure's
 * number is carried through the boxes A to D: at every place that has an X
 * the value of Table 1 for that place is added. The figure whose number is
 * the result is the answer, and its place among the five answer figures (1
 * to 5) is the key. Table 1 is a setting of the paper, so the same question
 * has another key under another table: every function here takes the
 * paper's settings.
 *
 * One question per line: the test figure, the places of the boxes A B C D
 * (X or -, top, middle, bottom), the five answer figures.
 *
 *     6 | XXX -XX XX- X-X | 8 6 2 7 3
 *
 * Relative imports only, and no server code: the test script compiles this
 * file with plain tsc, and the form in the browser uses it too.
 */

import type { Bilingual, OptionValue } from "../../wt/types";
import { FIGURE_COUNT, isFigureNumber } from "../figures";
import { OFFICIAL_TABLE1 } from "../types";
import type { Box, KindSettings, ParsedQuestion, Problem, ShapeModule, Stimulus, StoredLine, StoredQuestion, Table1 } from "../types";

type OrderingStimulus = Extract<Stimulus, { t: "ordering" }>;

const BOXES: readonly Box[] = ["A", "B", "C", "D"];

/** The five places of the answer figures. They are also the five choices. */
const PLACES = [1, 2, 3, 4, 5] as const;

/** What `check` says about a row whose stored data cannot be read at all. */
const DAMAGED = "the data of this question is missing or damaged. Delete the question and add it again.";

/**
 * Said instead of a key when the paper's own Table 1 cannot be read: no key
 * may be worked out from another table. It is a finding about the paper,
 * the same for every question of it.
 */
export const NO_TABLE = 'Table 1 of this paper is not complete. Open "Settings of this test" and save Table 1 again.';

/**
 * The test figure's number carried through the four boxes. `steps` is the
 * running total after each box; `final` is the last of them. A total in
 * between may leave 1 to 12 (the official second example passes 13).
 */
export function runBoxes(figure: number, marks: string, t: Table1): { final: number; steps: number[] } {
  let value = figure;
  const steps: number[] = [];
  (["A", "B", "C", "D"] as const).forEach((box, b) => {
    for (let level = 0; level < 3; level++) if (marks[b * 3 + level] === "X") value += t[box][level];
    steps.push(value);
  });
  return { final: value, steps };
}

/** The typed lines of a box with their numbers from 1. Empty lines and lines that start with # are passed over, but still counted. */
function typedLines(text: string): { n: number; text: string }[] {
  return String(text ?? "")
    .split(/\r\n|\r|\n/)
    .map((line, i) => ({ n: i + 1, text: line.trim() }))
    .filter((line) => line.text !== "" && !line.text.startsWith("#"));
}

/**
 * The paper's Table 1: the official one while the paper has none of its
 * own, and null when it has one that is not a whole table.
 */
function tableOf(settings: KindSettings | null | undefined): Table1 | null {
  const table: unknown = settings?.table1;
  if (table === undefined || table === null) return OFFICIAL_TABLE1;
  if (typeof table !== "object") return null;
  const whole = BOXES.every((box) => {
    const levels: unknown = (table as Record<string, unknown>)[box];
    return Array.isArray(levels) && levels.length === 3 && levels.every((value) => Number.isInteger(value));
  });
  return whole ? (table as Table1) : null;
}

/** A cross typed as x, X or the multiplication sign, and a dash typed as any of the short dashes, are taken as meant. */
function tidyMarks(group: string): string {
  return group.replace(/[x\u00d7\u2715]/g, "X").replace(/[\u2010-\u2015\u2212]/g, "-");
}

/*
 * The sentences below start in lower case because the caller puts
 * "Line 2: " or "Question 2: " before them.
 */

/**
 * The three parts of a question as they were typed (or as they are stored),
 * read into a stimulus; or everything that is wrong with them. `typed`: the
 * places come from a keyboard, so a small x counts as X. Stored places are
 * taken exactly, because the screen draws them exactly.
 */
function readParts(
  figureText: string,
  groups: readonly string[],
  answers: readonly string[],
  table: Table1,
  typed: boolean,
): { stimulus: OrderingStimulus } | { faults: string[] } {
  const faults: string[] = [];

  const figure = /^\d{1,2}$/.test(figureText) ? Number(figureText) : NaN;
  if (!isFigureNumber(figure)) faults.push(`the test figure must be a number from 1 to ${FIGURE_COUNT}. Found "${figureText}".`);

  let marks = "";
  if (groups.length > BOXES.length) {
    faults.push(`there are four boxes, A to D, with three places each. Found ${groups.length} groups.`);
  } else {
    for (let b = 0; b < BOXES.length; b++) {
      const given = groups[b] ?? "";
      const group = typed ? tidyMarks(given) : given;
      if (!/^[X-]{3}$/.test(group)) {
        faults.push(`box ${BOXES[b]} needs three places, each X or -. Found "${given}".`);
        break;
      }
      marks += group;
    }
  }

  const row: number[] = [];
  const stray = answers.find((answer) => !/^\d{1,2}$/.test(answer) || !isFigureNumber(Number(answer)));
  if (stray !== undefined) {
    faults.push(`"${stray}" is not an answer figure. Five are needed, each from 1 to ${FIGURE_COUNT}.`);
  } else if (answers.length !== PLACES.length) {
    faults.push(`five answer figures are needed, each from 1 to ${FIGURE_COUNT}. Found ${answers.length}.`);
  } else {
    row.push(...answers.map(Number));
    const twice = row.find((value, i) => row.indexOf(value) !== i);
    if (twice !== undefined) faults.push(`figure ${twice} is among the answer figures twice.`);
  }
  if (faults.length > 0) return { faults };

  // Only the last total has to be a figure, and it has to stand among the five.
  const { final } = runBoxes(figure, marks, table);
  if (!isFigureNumber(final)) return { faults: [`the result is ${final}, which is not a figure of Table 2 (1 to ${FIGURE_COUNT}).`] };
  if (!row.includes(final)) return { faults: [`the result is figure ${final}, and none of the five answer figures is ${final}.`] };

  return { stimulus: { v: 1, t: "ordering", figure, marks, row } };
}

/** One typed line as a stimulus, or everything that is wrong with it. */
function readLine(text: string, table: Table1): { stimulus: OrderingStimulus } | { faults: string[] } {
  const parts = text.split("|");
  if (parts.length !== 3) {
    return { faults: [`three parts are needed, parted by | : the test figure, the places of the boxes A to D, and the five answer figures. Found ${parts.length}.`] };
  }
  const given = parts[1].trim().split(/\s+/).filter(Boolean);
  // The twelve places typed without a space between the boxes are the same question.
  const groups = given.length === 1 && given[0].length === 12 ? [0, 3, 6, 9].map((from) => given[0].slice(from, from + 3)) : given;
  return readParts(parts[0].trim(), groups, parts[2].split(/[\s,]+/).filter(Boolean), table, true);
}

function isOrdering(stimulus: Stimulus | null | undefined): stimulus is OrderingStimulus {
  return !!stimulus && stimulus.t === "ordering" && typeof stimulus.marks === "string" && Array.isArray(stimulus.row);
}

/** A stored question read again with the same rules as a typed line. */
function readStored(stimulus: OrderingStimulus, table: Table1): { stimulus: OrderingStimulus } | { faults: string[] } {
  const groups = [0, 3, 6, 9].map((from) => stimulus.marks.slice(from, from + 3));
  // Marks that run past the four boxes are one more group, which is refused.
  if (stimulus.marks.length > 12) groups.push(stimulus.marks.slice(12));
  return readParts(String(stimulus.figure), groups, stimulus.row.map(String), table, false);
}

function parse(text: string, settings: KindSettings): { questions: ParsedQuestion[]; problems: Problem[] } {
  const table = tableOf(settings);
  if (!table) return { questions: [], problems: [{ message: NO_TABLE }] };

  const questions: ParsedQuestion[] = [];
  const problems: Problem[] = [];
  for (const line of typedLines(text)) {
    const read = readLine(line.text, table);
    if ("faults" in read) {
      for (const fault of read.faults) problems.push({ line: line.n, message: `Line ${line.n}: ${fault}` });
      continue;
    }
    questions.push({ promptEn: "", promptHi: "", options: [...PLACES], stimulus: read.stimulus, imageUrl: null, typedAnswer: null });
  }
  return { questions, problems };
}

/** The place (1 to 5) of the result among the answer figures; null when the question has no single right place. */
function key(stimulus: Stimulus, settings: KindSettings): OptionValue | null {
  const table = tableOf(settings);
  if (!table || !isOrdering(stimulus)) return null;
  const read = readStored(stimulus, table);
  if ("faults" in read) return null;
  return read.stimulus.row.indexOf(runBoxes(read.stimulus.figure, read.stimulus.marks, table).final) + 1;
}

function check(question: StoredQuestion, settings: KindSettings): string[] {
  const table = tableOf(settings);
  if (!table) return [NO_TABLE];
  const stimulus = question.stimulus;
  if (!isOrdering(stimulus)) return [DAMAGED];

  const read = readStored(stimulus, table);
  const out = "faults" in read ? [...read.faults] : [];
  if (question.options.length !== PLACES.length || PLACES.some((place, i) => question.options[i] !== place)) {
    out.push("the choices of this question are not 1, 2, 3, 4 and 5. Save the question again.");
  }
  if (out.length > 0) return out;

  // The stored answer is what the marks are counted from, so it must be the one today's Table 1 gives.
  const right = key(stimulus, settings);
  if (question.answer === "") out.push("the answer has not been worked out yet. Save the question again.");
  else if (question.answer !== right) out.push(`the stored answer is ${question.answer}, but Table 1 gives ${right}. Save the question again.`);
  return out;
}

/** "6 + 1 = 7, 7 - 2 = 5, 5 + 3 = 8": the sums of one box, place by place, as the official solved examples print them. */
function sumsOfBox(start: number, marks: string, b: number, table: Table1): string[] {
  const sums: string[] = [];
  let value = start;
  for (let level = 0; level < 3; level++) {
    if (marks[b * 3 + level] !== "X") continue;
    const change = table[BOXES[b]][level];
    sums.push(`${value} ${change < 0 ? "-" : "+"} ${Math.abs(change)} = ${value + change}`);
    value += change;
  }
  return sums;
}

/**
 * The review: the value of the test figure, the sums box by box, where the
 * result stands among the answer figures, and last, on a line of its own,
 * the sentence every official solved example ends with ("Hence Answer is
 * 5"). The instruction screen prints the same lines as the step-wise
 * solution of its examples, so they are worked out under the paper's own
 * Table 1 like everything else. Empty when the question has no answer.
 */
function explain(stimulus: Stimulus, settings: KindSettings): Bilingual[] {
  const table = tableOf(settings);
  const right = key(stimulus, settings);
  if (!table || !isOrdering(stimulus) || right === null) return [];

  const { figure, marks } = stimulus;
  const { final, steps } = runBoxes(figure, marks, table);
  const lines: Bilingual[] = [
    { en: `Test figure: figure ${figure} of Table 2, so the value is ${figure}.`, hi: `टेस्ट आकृति: तालिका 2 की आकृति ${figure}, इसलिए मान ${figure} है।` },
  ];
  BOXES.forEach((box, b) => {
    const start = b === 0 ? figure : steps[b - 1];
    const sums = sumsOfBox(start, marks, b, table);
    lines.push(
      sums.length > 0
        ? { en: `Process box ${box}: ${sums.join(", ")}.`, hi: `प्रोसेस बॉक्स ${box}: ${sums.join(", ")}।` }
        : { en: `Process box ${box}: no X, so the value stays ${start}.`, hi: `प्रोसेस बॉक्स ${box}: कोई X नहीं, इसलिए मान ${start} ही रहता है।` },
    );
  });
  lines.push({
    en: `The result is ${final}. Figure ${final} of Table 2 is answer figure ${right}.`,
    hi: `परिणाम ${final} है। तालिका 2 की आकृति ${final} उत्तर विकल्प ${right} पर है।`,
  });
  // Word for word the closing sentence of the official solved examples, in both languages.
  lines.push({ en: `Hence Answer is ${right}`, hi: `अत: उत्तर ${right} है ।` });
  return lines;
}

function line(question: StoredLine): string | null {
  const stimulus = question.stimulus;
  if (!isOrdering(stimulus)) return null;
  const groups = [0, 3, 6, 9].map((from) => stimulus.marks.slice(from, from + 3));
  return `${stimulus.figure} | ${groups.join(" ")} | ${stimulus.row.join(" ")}`;
}

/**
 * The line the form prints under the box for one good question:
 * "6 -> A 8 -> B 4 -> C 5 -> D 3 · result figure 3 · answer 5".
 */
export function orderingSummary(stimulus: Stimulus, settings: KindSettings): string {
  const table = tableOf(settings);
  if (!table || !isOrdering(stimulus)) return "";
  const { final, steps } = runBoxes(stimulus.figure, stimulus.marks, table);
  const path = BOXES.map((box, b) => `${box} ${steps[b]}`).join(" -> ");
  return `${stimulus.figure} -> ${path} · result figure ${final} · answer ${key(stimulus, settings) ?? "not found"}`;
}

export const ordering: ShapeModule = {
  shape: "ordering",
  layout: "D",
  paging: "all",
  computed: true,
  scored: true,
  parse,
  key,
  check,
  explain,
  line,
};
