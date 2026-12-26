/**
 * Section Controller, Test 5, the Personality Test: a statement in English
 * and in Hindi, answered Y (it is true of me, I agree) or N.
 *
 * This test has no right answers. Nothing here returns a key, the stored
 * answer is always "", and no choice a student makes can equal it, so the
 * marking that the other tests share gives no mark.
 *
 * One statement per line: the English, a bar, the Hindi. A row copied from
 * a spreadsheet with two columns (parted by a tab) is read the same way.
 *
 *     In my free time, I like to read books. | खाली समय में मुझे किताबें पढ़ना पसंद है।
 *
 * Relative imports only, and no server code: the test script compiles this
 * file with plain tsc, and the form in the browser uses it too.
 */

import type { OptionValue } from "../../wt/types";
import type { KindSettings, ParsedQuestion, Problem, ShapeModule, Stimulus, StoredLine, StoredQuestion } from "../types";

/** The two choices of every statement, as the official answer sheet prints them. */
export const YES_NO = ["Y", "N"] as const;

/** What `check` says about a row whose stored data cannot be read at all. */
const DAMAGED = "the data of this question is missing or damaged. Delete the question and add it again.";

/** The typed lines of a box with their numbers from 1. Empty lines and lines that start with # are passed over, but still counted. */
function typedLines(text: string): { n: number; text: string }[] {
  return String(text ?? "")
    .split(/\r\n|\r|\n/)
    .map((line, i) => ({ n: i + 1, text: line }))
    .filter((line) => line.text.trim() !== "" && !line.text.trim().startsWith("#"));
}

/** The parts of a line: parted by bars, or by tabs when the line has no bar (a row copied from a spreadsheet). */
function partsOf(text: string): string[] {
  const parts = (text.includes("|") ? text.split("|") : text.split("\t")).map((part) => part.trim());
  // A bar typed after the last part ends the line; it does not start a third part.
  if (parts.length === 3 && parts[2] === "") parts.pop();
  return parts;
}

function isYesNo(stimulus: Stimulus | null | undefined): boolean {
  return !!stimulus && stimulus.t === "yesno";
}

function parse(text: string, _settings: KindSettings): { questions: ParsedQuestion[]; problems: Problem[] } {
  const questions: ParsedQuestion[] = [];
  const problems: Problem[] = [];
  for (const line of typedLines(text)) {
    const parts = partsOf(line.text);
    if (parts.length !== 2) {
      problems.push({
        line: line.n,
        message: `Line ${line.n} has ${parts.length} ${parts.length === 1 ? "part" : "parts"}. It needs 2: the statement in English, a bar |, then the statement in Hindi.`,
      });
      continue;
    }
    if (parts[0] === "") problems.push({ line: line.n, message: `Line ${line.n}: the statement in English is empty.` });
    if (parts[1] === "") problems.push({ line: line.n, message: `Line ${line.n}: the statement in Hindi is empty.` });
    if (parts[0] === "" || parts[1] === "") continue;
    questions.push({ promptEn: parts[0], promptHi: parts[1], options: [...YES_NO], stimulus: { v: 1, t: "yesno" }, imageUrl: null, typedAnswer: null });
  }
  return { questions, problems };
}

/** There is no right answer, whatever the statement. */
function key(_stimulus: Stimulus, _settings: KindSettings): OptionValue | null {
  return null;
}

function check(question: StoredQuestion, _settings: KindSettings): string[] {
  if (!isYesNo(question.stimulus)) return [DAMAGED];

  const out: string[] = [];
  // The statement itself is not part of what every caller hands over; it is looked at when it is there.
  const prompts = question as Partial<StoredLine>;
  if (typeof prompts.promptEn === "string" && prompts.promptEn.trim() === "") out.push("the statement in English is empty.");
  if (typeof prompts.promptHi === "string" && prompts.promptHi.trim() === "") out.push("the statement in Hindi is empty.");
  if (question.options.length !== YES_NO.length || YES_NO.some((letter, i) => question.options[i] !== letter)) {
    out.push("the choices of this statement are not Y and N. Save the statement again.");
  }
  if (question.answer !== "") out.push("this test has no right answers, but an answer is stored for this statement. Save the statement again.");
  return out;
}

function line(question: StoredLine): string | null {
  return isYesNo(question.stimulus) ? `${question.promptEn} | ${question.promptHi}` : null;
}

export const yesno: ShapeModule = {
  shape: "yesno",
  layout: "S",
  paging: "all",
  computed: false,
  scored: false,
  parse,
  key,
  check,
  line,
};
