/**
 * Test 1, the Intelligence Test: one picture per question (the strip of
 * figures with the numbers 1 to 5 printed in it) and round buttons 1 to 5.
 *
 * The figures cannot be made from data, so the question is a picture and
 * the right answer is typed by the admin. Nothing here can work a key out:
 * `key` answers null, and `check` only says whether a typed answer is there
 * and is one of the choices.
 *
 * A picture has no typed line, so the admin never writes the text below. It
 * is what the form sends to the server after the pictures are uploaded, one
 * question per line, and what the server reads again with `parse`:
 *
 *     https://.../1.png | 3 | 5
 *
 * the picture's address, the right choice (may be left empty: not set yet)
 * and how many choices the question has (2 to 6; left out: 5). `stripLine`
 * writes such a line, so no form has to know the format.
 *
 * Where the figures of a picture carry letters instead of numbers (Metro's
 * Power of Observation Test: six figures A to F), the third part names the
 * letters and the answer is a letter:
 *
 *     https://.../1.png | B | A-F
 *
 * Relative imports only, and no server code: the test script compiles this
 * file with plain tsc, and the form in the browser uses it too.
 */

import type { OptionValue } from "../../wt/types";
import type { KindSettings, ParsedQuestion, Problem, ShapeModule, Stimulus, StoredLine, StoredQuestion } from "../types";

/** How many choices a picture has when the admin does not say, and the fewest and the most he may ask for. */
export const STRIP_CHOICES = 5;
const CHOICES_MIN = 2;
const CHOICES_MAX = 6;

/**
 * What `check` says while a typed answer is not set yet (Tests 1 and 3).
 * It is the one finding a draft may carry: allowed while the paper is a
 * draft, refused at Publish.
 */
export const NO_ANSWER = "no answer yet.";

/** What `check` says about a row whose stored data cannot be read at all. */
const DAMAGED = "the data of this question is missing or damaged. Delete the question and add it again.";

/** The same limit as the upload itself (components/admin/upload.ts). */
const MAX_PICTURE_BYTES = 5 * 1024 * 1024;

/**
 * True when the portal's own picture store is a plain http address of this
 * very machine: a developer trying the forms at home. On the live site the
 * store is an https address, so this is false there.
 */
function storeIsLocal(): boolean {
  return /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/i.test(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "");
}

/**
 * True for a web address a picture can be fetched from. Anything else is
 * never stored as a question's picture. It is the rule ALP's picture
 * questions follow: an https link of at most 2000 characters. One thing
 * more is let through, and only where the portal's own picture store runs
 * on the developer's machine without https: plain http from that machine.
 * On the live site a plain http address is never taken.
 */
export function isPictureAddress(value: unknown): value is string {
  if (typeof value !== "string" || value.length > 2000) return false;
  return /^https:\/\/\S+$/i.test(value) || (storeIsLocal() && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?\/\S+$/i.test(value));
}

/** The line of one picture question, as `parse` reads it. `answer` empty or null: not set yet. */
export function stripLine(imageUrl: string, answer: OptionValue | "" | null = null, choices: number = STRIP_CHOICES, letters: boolean = false): string {
  return `${imageUrl} | ${answer ?? ""} | ${letters ? `A-${STRIP_LETTERS[Math.min(CHOICES_MAX, Math.max(CHOICES_MIN, choices)) - 1]}` : choices}`;
}

/** The typed lines of a box with their numbers from 1. Empty lines and lines that start with # are passed over, but still counted. */
function typedLines(text: string): { n: number; text: string }[] {
  return String(text ?? "")
    .split(/\r\n|\r|\n/)
    .map((line, i) => ({ n: i + 1, text: line.trim() }))
    .filter((line) => line.text !== "" && !line.text.startsWith("#"));
}

/** The choices of a question with this many of them: 1, 2, 3 and so on. */
function choicesTo(count: number): number[] {
  return Array.from({ length: count }, (_, i) => i + 1);
}

/** The letters a picture's figures may carry, in order. */
const STRIP_LETTERS = "ABCDEF";

/** The choices of a question whose figures carry letters: A, B, C and so on. */
function lettersTo(count: number): string[] {
  return STRIP_LETTERS.slice(0, count).split("");
}

/** True when the choices are the whole numbers from 1 up, at least `min` and at most `max` of them. */
export function countsFromOne(options: readonly OptionValue[], min: number, max: number): boolean {
  return options.length >= min && options.length <= max && options.every((option, i) => option === i + 1);
}

/** True when the choices of a picture are letters (A, B, C, ...) and not numbers. */
export function stripHasLetters(options: readonly OptionValue[]): boolean {
  return options.length > 0 && typeof options[0] === "string";
}

/** True when the choices are the letters from A on, at least `min` and at most `max` of them. */
function lettersFromA(options: readonly OptionValue[], min: number, max: number): boolean {
  return options.length >= min && options.length <= max && options.every((option, i) => option === STRIP_LETTERS[i]);
}

/** "1 to 5" or "A to F": the choices of a picture in words. */
export function stripRange(count: number, letters: boolean): string {
  return letters ? `A to ${STRIP_LETTERS[count - 1]}` : `1 to ${count}`;
}

function parse(text: string, _settings: KindSettings): { questions: ParsedQuestion[]; problems: Problem[] } {
  const questions: ParsedQuestion[] = [];
  const problems: Problem[] = [];
  for (const line of typedLines(text)) {
    const parts = line.text.split("|").map((part) => part.trim());
    const faults: string[] = [];
    if (parts.length > 3) faults.push("a picture line has three parts at most: the address of the picture, the answer and the number of choices.");

    const address = parts[0];
    if (!isPictureAddress(address)) faults.push("the address of the picture is missing or is not a link. It must start with https://.");

    const choicesText = parts[2] ?? "";
    let choices = STRIP_CHOICES;
    let choicesKnown = true;
    // "A-F": the figures carry the letters A to F, and the answer is a letter.
    const lettered = /^A\s*-\s*([A-Z])$/i.exec(choicesText);
    const letters = lettered !== null;
    if (lettered) {
      choices = STRIP_LETTERS.indexOf(lettered[1].toUpperCase()) + 1;
      if (!(choices >= CHOICES_MIN && choices <= CHOICES_MAX)) {
        faults.push(`the letters of the choices are written like A-F, and the last one may be B to ${STRIP_LETTERS[CHOICES_MAX - 1]}. Found "${choicesText}".`);
        choicesKnown = false;
      }
    } else if (choicesText !== "") {
      choices = /^\d$/.test(choicesText) ? Number(choicesText) : NaN;
      if (!(choices >= CHOICES_MIN && choices <= CHOICES_MAX)) {
        faults.push(`the number of choices must be from ${CHOICES_MIN} to ${CHOICES_MAX}. Found "${choicesText}".`);
        choicesKnown = false;
      }
    }

    const answerText = parts[1] ?? "";
    let typedAnswer: OptionValue | null = null;
    if (answerText !== "" && choicesKnown) {
      if (letters) {
        const answer = lettersTo(choices).find((letter) => letter === answerText.toUpperCase());
        if (answer !== undefined) typedAnswer = answer;
        else faults.push(`answer ${answerText} is not one of the choices ${stripRange(choices, true)}.`);
      } else {
        const answer = /^\d{1,2}$/.test(answerText) ? Number(answerText) : NaN;
        if (answer >= 1 && answer <= choices) typedAnswer = answer;
        else faults.push(`answer ${answerText} is not one of the choices 1 to ${choices}.`);
      }
    }

    if (faults.length > 0) {
      for (const fault of faults) problems.push({ line: line.n, message: `Line ${line.n}: ${fault}` });
      continue;
    }
    questions.push({ promptEn: "", promptHi: "", options: letters ? lettersTo(choices) : choicesTo(choices), stimulus: { v: 1, t: "strip" }, imageUrl: address, typedAnswer });
  }
  return { questions, problems };
}

/** The answer of a picture is typed by the admin. It is never worked out. */
function key(_stimulus: Stimulus, _settings: KindSettings): OptionValue | null {
  return null;
}

function check(question: StoredQuestion, _settings: KindSettings): string[] {
  const stimulus = question.stimulus;
  if (!stimulus || stimulus.t !== "strip") return [DAMAGED];

  const out: string[] = [];
  if (!question.imageUrl) out.push("the picture is missing.");
  else if (!isPictureAddress(question.imageUrl)) out.push("the address of the picture is not a link.");

  const letters = stripHasLetters(question.options);
  const inOrder = letters ? lettersFromA(question.options, CHOICES_MIN, CHOICES_MAX) : countsFromOne(question.options, CHOICES_MIN, CHOICES_MAX);
  if (!inOrder) {
    out.push(
      letters
        ? `the choices must be the letters A, B, C and so on, from ${CHOICES_MIN} to ${CHOICES_MAX} of them. Add the question again.`
        : `the choices must be the numbers 1, 2, 3 and so on, from ${CHOICES_MIN} to ${CHOICES_MAX} of them. Add the question again.`,
    );
  }

  if (question.answer === "") out.push(NO_ANSWER);
  else if (inOrder && !question.options.includes(question.answer)) out.push(`answer ${question.answer} is not one of the choices ${stripRange(question.options.length, letters)}.`);
  return out;
}

/** A picture has no line the admin would type. */
function line(_question: StoredLine): string | null {
  return null;
}

/** "1 answer", "12 answers". */
function counted(count: number, word: string): string {
  return `${count} ${word}${count === 1 ? "" : "s"}`;
}

/**
 * Reads the answer key box: the right choice of every question in order,
 * for example "3 1 5 2 4" (spaces, commas or new lines between them).
 *
 * `questions` are the questions the key is for, in the order the student
 * sees them. `answers` has one entry per question, and is empty as soon as
 * anything is wrong: a key is taken whole or not at all.
 */
export function readKey(text: string, questions: readonly { options: readonly OptionValue[] }[]): { answers: OptionValue[]; problems: Problem[] } {
  const typed = String(text ?? "")
    .split(/[\s,;]+/)
    .filter(Boolean);
  if (typed.length !== questions.length) {
    const have = questions.length === 1 ? "there is 1 question" : `there are ${questions.length} questions`;
    return { answers: [], problems: [{ message: `The key has ${counted(typed.length, "answer")} but ${have}.` }] };
  }

  const answers: OptionValue[] = [];
  const problems: Problem[] = [];
  typed.forEach((answer, i) => {
    const options = questions[i].options;
    const found = options.find((option) => (typeof option === "number" ? /^\d+$/.test(answer) && Number(answer) === option : option.toUpperCase() === answer.toUpperCase()));
    if (options.length === 0) {
      problems.push({ message: `Question ${i + 1} has no choices to pick from. Delete it and add it again.` });
    } else if (found === undefined) {
      problems.push({ message: `Answer ${answer} is not one of the choices ${options[0]} to ${options[options.length - 1]} (question ${i + 1}).` });
    } else {
      answers.push(found);
    }
  });
  return problems.length > 0 ? { answers: [], problems } : { answers, problems };
}

/**
 * Why a chosen file cannot be a question's picture, in the form's words;
 * null when it can. Said at once, before anything is uploaded.
 */
export function pictureProblem(file: { name: string; type?: string; size?: number }): string | null {
  const type = (file.type ?? "").toLowerCase();
  const isPicture = type !== "" ? ["image/png", "image/jpeg", "image/webp"].includes(type) : /\.(png|jpe?g|webp)$/i.test(file.name);
  if (!isPicture) return `"${file.name}" is not a picture. Use PNG, JPG or WEBP up to 5 MB.`;
  if ((file.size ?? 0) > MAX_PICTURE_BYTES) return `"${file.name}" is larger than 5 MB. Use PNG, JPG or WEBP up to 5 MB.`;
  return null;
}

export const strip: ShapeModule = {
  shape: "strip",
  layout: "S",
  paging: "all",
  computed: false,
  scored: true,
  parse,
  key,
  check,
  line,
};
