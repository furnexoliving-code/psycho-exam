/**
 * Test 5, the Personality Test: a statement and its three choices A, B, C,
 * in English and in Hindi.
 *
 * This test has no right answers. Nothing here returns a key, the stored
 * answer is always "", and no choice a student makes can equal it, so the
 * marking that the other tests share gives no mark. The order of the
 * statements and of A, B, C is kept exactly as typed: the middle choice
 * means "in between".
 *
 * One statement per line, in eight parts parted by bars: the statement and
 * A, B, C in English, then the same four in Hindi. A row copied from a
 * spreadsheet with eight columns (parted by tabs) is read the same way.
 *
 *     I like to plan my day. | Yes | Sometimes | No | मुझे अपने दिन की योजना बनाना पसंद है। | हाँ | कभी-कभी | नहीं
 *
 * Relative imports only, and no server code: the test script compiles this
 * file with plain tsc, and the form in the browser uses it too.
 */

import type { OptionValue } from "../../wt/types";
import type { KindSettings, ParsedQuestion, Problem, ShapeModule, Stimulus, StoredLine, StoredQuestion } from "../types";

type StatementStimulus = Extract<Stimulus, { t: "statement" }>;

/** The three choices of every statement. */
const LETTERS = ["A", "B", "C"] as const;

/** What `check` says about a row whose stored data cannot be read at all. */
const DAMAGED = "the data of this question is missing or damaged. Delete the question and add it again.";

/**
 * The typed lines of a box with their numbers from 1. Empty lines and lines
 * that start with # are passed over, but still counted. A line is kept as
 * typed, tabs and all: in a row copied from a spreadsheet an empty first or
 * last column is a part too.
 */
function typedLines(text: string): { n: number; text: string }[] {
  return String(text ?? "")
    .split(/\r\n|\r|\n/)
    .map((line, i) => ({ n: i + 1, text: line }))
    .filter((line) => line.text.trim() !== "" && !line.text.trim().startsWith("#"));
}

/** The eight parts in the order they are typed, as the checks name them. */
const PART_NAMES = [
  "the statement in English",
  "choice A in English",
  "choice B in English",
  "choice C in English",
  "the statement in Hindi",
  "choice A in Hindi",
  "choice B in Hindi",
  "choice C in Hindi",
] as const;

/** The parts of a line: parted by bars, or by tabs when the line has no bar (a row copied from a spreadsheet). */
function partsOf(text: string): string[] {
  const parts = (text.includes("|") ? text.split("|") : text.split("\t")).map((part) => part.trim());
  // A bar typed after the last part ends the line; it does not start a ninth part.
  if (parts.length === PART_NAMES.length + 1 && parts[parts.length - 1] === "") parts.pop();
  return parts;
}

function isStatement(stimulus: Stimulus | null | undefined): stimulus is StatementStimulus {
  const three = (value: unknown) => Array.isArray(value) && value.length === 3 && value.every((text) => typeof text === "string");
  return !!stimulus && stimulus.t === "statement" && three(stimulus.en) && three(stimulus.hi);
}

function parse(text: string, _settings: KindSettings): { questions: ParsedQuestion[]; problems: Problem[] } {
  const questions: ParsedQuestion[] = [];
  const problems: Problem[] = [];
  for (const line of typedLines(text)) {
    const parts = partsOf(line.text);
    if (parts.length !== PART_NAMES.length) {
      problems.push({
        line: line.n,
        message: `Line ${line.n} has ${parts.length} ${parts.length === 1 ? "part" : "parts"}. It needs 8: the statement and A, B, C in English, then the same four in Hindi.`,
      });
      continue;
    }
    const empty = PART_NAMES.filter((_, i) => parts[i] === "");
    if (empty.length > 0) {
      for (const name of empty) problems.push({ line: line.n, message: `Line ${line.n}: ${name} is empty.` });
      continue;
    }
    questions.push({
      promptEn: parts[0],
      promptHi: parts[4],
      options: [...LETTERS],
      stimulus: { v: 1, t: "statement", en: [parts[1], parts[2], parts[3]], hi: [parts[5], parts[6], parts[7]] },
      imageUrl: null,
      typedAnswer: null,
    });
  }
  return { questions, problems };
}

/** There is no right answer, whatever the statement. */
function key(_stimulus: Stimulus, _settings: KindSettings): OptionValue | null {
  return null;
}

function check(question: StoredQuestion, _settings: KindSettings): string[] {
  const stimulus = question.stimulus;
  if (!isStatement(stimulus)) return [DAMAGED];

  const out: string[] = [];
  // The statement itself is not part of what every caller hands over; it is looked at when it is there.
  const prompts = question as Partial<StoredLine>;
  const parts: (string | undefined)[] = [prompts.promptEn, ...stimulus.en, prompts.promptHi, ...stimulus.hi];
  PART_NAMES.forEach((name, i) => {
    const part = parts[i];
    if (typeof part === "string" && part.trim() === "") out.push(`${name} is empty.`);
  });
  if (question.options.length !== LETTERS.length || LETTERS.some((letter, i) => question.options[i] !== letter)) {
    out.push("the choices of this statement are not A, B and C. Save the statement again.");
  }
  if (question.answer !== "") out.push("this test has no right answers, but an answer is stored for this statement. Save the statement again.");
  return out;
}

function line(question: StoredLine): string | null {
  const stimulus = question.stimulus;
  if (!isStatement(stimulus)) return null;
  return [question.promptEn, ...stimulus.en, question.promptHi, ...stimulus.hi].join(" | ");
}

export const statement: ShapeModule = {
  shape: "statement",
  layout: "S",
  paging: "all",
  computed: false,
  scored: false,
  parse,
  key,
  check,
  line,
};
