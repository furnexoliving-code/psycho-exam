/**
 * Test 2, the Selective Attention Test: a row of digits and five numbers
 * under A to E.
 *
 * Nobody types the right answer of this test. It is the letter whose
 * number equals the sum of the odd digits of the row, so the portal works
 * it out here: in the browser while the admin types (a courtesy), and again
 * on the server at every save and at "Check this paper", which is the one
 * that counts.
 *
 * One question per line: the row, a bar, the five numbers.
 *
 *     26142654262432642641426326426324262142624524212624 | 25 37 19 23 28
 *
 * Relative imports only, and no server code: the test script compiles this
 * file with plain tsc, and the form in the browser uses it too.
 */

import type { Bilingual, OptionValue } from "../../wt/types";
import type { KindSettings, ParsedQuestion, Problem, ShapeModule, Stimulus, StoredLine, StoredQuestion } from "../types";

type DigitsStimulus = Extract<Stimulus, { t: "digits" }>;

/** The letters printed before the five numbers, in the order of `cells`. They are also the five choices. */
const LETTERS = ["A", "B", "C", "D", "E"] as const;

/** What `check` says about a row whose stored data cannot be read at all. */
const DAMAGED = "the data of this question is missing or damaged. Delete the question and add it again.";

/** The typed lines of a box with their numbers from 1. Empty lines and lines that start with # are passed over, but still counted. */
function typedLines(text: string): { n: number; text: string }[] {
  return String(text ?? "")
    .split(/\r\n|\r|\n/)
    .map((line, i) => ({ n: i + 1, text: line.trim() }))
    .filter((line) => line.text !== "" && !line.text.startsWith("#"));
}

/** The sum of the odd digits of a row: the whole rule of the test. */
function oddSum(digits: string): number {
  let sum = 0;
  for (const digit of digits) if (Number(digit) % 2 === 1) sum += Number(digit);
  return sum;
}

/*
 * The sentences below start in lower case because the caller puts
 * "Line 3: " or "Question 3: " before them.
 */

/** What is wrong with the row itself. */
function rowFaults(digits: string): string[] {
  if (digits === "") return ["the row of digits is missing before the bar."];
  const stray = /[^1-6]/.exec(digits);
  return stray ? [`only the digits 1 to 6 may be used. Found "${stray[0]}".`] : [];
}

/** What is wrong with the numbers under A to E. */
function cellFaults(cells: readonly number[]): string[] {
  if (cells.length !== 5) return [`five numbers are needed after the bar, for A to E. Found ${cells.length}.`];
  const twice = cells.find((value, i) => cells.indexOf(value) !== i);
  return twice === undefined ? [] : [`two of A to E are both ${twice}. They must be five different numbers.`];
}

/** Everything wrong with a row and its five numbers; empty when the answer can be worked out. */
function faults(digits: string, cells: readonly number[]): string[] {
  const out = [...rowFaults(digits), ...cellFaults(cells)];
  // Only a row and five numbers that are in order themselves can be asked for an answer.
  if (out.length === 0) {
    const sum = oddSum(digits);
    if (!cells.includes(sum)) out.push(`the odd digits add up to ${sum}, but none of A to E is ${sum}.`);
  }
  return out;
}

/** One typed line as a stimulus, or everything that is wrong with it. */
function readLine(text: string): { stimulus: DigitsStimulus } | { faults: string[] } {
  const parts = text.split("|");
  if (parts.length === 1) return { faults: ["a bar | is needed between the row of digits and the five numbers."] };
  if (parts.length > 2) return { faults: ["only one bar | may be used, between the row of digits and the five numbers."] };

  // Spaces inside the row are only there to make it easier to type.
  const digits = parts[0].replace(/\s+/g, "");
  const tokens = parts[1].split(/[\s,]+/).filter(Boolean);
  const notNumber = tokens.find((token) => !/^\d{1,6}$/.test(token));
  if (notNumber !== undefined) {
    return { faults: [...rowFaults(digits), `"${notNumber}" cannot be one of the five numbers. Use whole numbers, parted by spaces or commas.`] };
  }

  const cells = tokens.map(Number);
  const found = faults(digits, cells);
  return found.length > 0 ? { faults: found } : { stimulus: { v: 1, t: "digits", digits, cells } };
}

function isDigits(stimulus: Stimulus | null | undefined): stimulus is DigitsStimulus {
  return (
    !!stimulus &&
    stimulus.t === "digits" &&
    typeof stimulus.digits === "string" &&
    Array.isArray(stimulus.cells) &&
    stimulus.cells.every((cell) => typeof cell === "number" && Number.isFinite(cell))
  );
}

function parse(text: string, _settings: KindSettings): { questions: ParsedQuestion[]; problems: Problem[] } {
  const questions: ParsedQuestion[] = [];
  const problems: Problem[] = [];
  for (const line of typedLines(text)) {
    const read = readLine(line.text);
    if ("faults" in read) {
      for (const fault of read.faults) problems.push({ line: line.n, message: `Line ${line.n}: ${fault}` });
      continue;
    }
    questions.push({ promptEn: "", promptHi: "", options: [...LETTERS], stimulus: read.stimulus, imageUrl: null, typedAnswer: null });
  }
  return { questions, problems };
}

/** The letter whose number equals the sum of the odd digits; null when none or more than one does. */
function key(stimulus: Stimulus, _settings: KindSettings): OptionValue | null {
  if (!isDigits(stimulus) || stimulus.cells.length !== 5 || !/^[1-6]+$/.test(stimulus.digits)) return null;
  const sum = oddSum(stimulus.digits);
  const places = stimulus.cells.flatMap((cell, i) => (cell === sum ? [i] : []));
  return places.length === 1 ? LETTERS[places[0]] : null;
}

function check(question: StoredQuestion, settings: KindSettings): string[] {
  const stimulus = question.stimulus;
  if (!isDigits(stimulus)) return [DAMAGED];

  const out = faults(stimulus.digits, stimulus.cells);
  if (question.options.length !== LETTERS.length || LETTERS.some((letter, i) => question.options[i] !== letter)) {
    out.push("the choices of this question are not A, B, C, D and E. Save the question again.");
  }
  if (out.length > 0) return out;

  // The stored answer is what the marks are counted from, so it must be the one the row gives today.
  const right = key(stimulus, settings);
  if (question.answer === "") out.push("the answer has not been worked out yet. Save the question again.");
  else if (question.answer !== right) out.push(`the stored answer is ${question.answer}, but the odd digits give ${right}. Save the question again.`);
  return out;
}

/** The review line, in the wording of the official examples. */
function explain(stimulus: Stimulus, settings: KindSettings): Bilingual[] {
  const right = key(stimulus, settings);
  if (!isDigits(stimulus) || right === null) return [];
  const sum = oddSum(stimulus.digits);
  return [
    {
      en: `The sum of odd numbers is ${sum} hence the answer will be '${right}'.`,
      hi: `विषम संख्याओं का योग ${sum} है। अतः सही उत्तर विकल्प ${right} होगा।`,
    },
  ];
}

function line(question: StoredLine): string | null {
  const stimulus = question.stimulus;
  return isDigits(stimulus) ? `${stimulus.digits} | ${stimulus.cells.join(" ")}` : null;
}

/**
 * The line the form prints under the box for one good row:
 * "50 digits · odd digits add up to 23 · answer D".
 */
export function digitsSummary(stimulus: Stimulus, settings: KindSettings): string {
  if (!isDigits(stimulus)) return "";
  const right = key(stimulus, settings);
  return `${stimulus.digits.length} digits · odd digits add up to ${oddSum(stimulus.digits)} · answer ${right ?? "not found"}`;
}

/**
 * Notes about a paste: things worth a second look that do not stop a save.
 *
 * The rows of the hall all have the same number of digits. A row that is
 * shorter or longer than the others has usually lost or doubled a digit,
 * and when that digit is even the sum does not show it. `savedLengths` are
 * the lengths of the rows the paper already holds: they count as "the other
 * rows" but get no note themselves.
 */
export function digitsNotes(text: string, savedLengths: readonly number[] = []): Problem[] {
  const rows = typedLines(text).flatMap((line) => {
    const read = readLine(line.text);
    return "stimulus" in read ? [{ n: line.n, length: read.stimulus.digits.length }] : [];
  });
  const lengths = [...savedLengths, ...rows.map((row) => row.length)];
  if (lengths.length < 2) return [];

  // The usual length is the one most rows have; when two lengths tie, the longer one.
  const counts = new Map<number, number>();
  for (const length of lengths) counts.set(length, (counts.get(length) ?? 0) + 1);
  let usual = lengths[0];
  for (const [length, count] of counts) {
    const best = counts.get(usual) ?? 0;
    if (count > best || (count === best && length > usual)) usual = length;
  }

  return rows
    .filter((row) => row.length !== usual)
    .map((row) => ({ line: row.n, message: `Line ${row.n} has ${row.length} digits; the other rows have ${usual}.` }));
}

export const digits: ShapeModule = {
  shape: "digits",
  layout: "S",
  paging: "all",
  computed: true,
  scored: true,
  parse,
  key,
  check,
  explain,
  line,
};
