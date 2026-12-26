/**
 * Metro, Test 1, the Memory Test: ALP's Railway Track Route Test on the
 * hall screen. The test runs in parts. A part is two pictures of one map:
 * the Memory Screen (the map with the names of some stations on it) and the
 * Test Screen (the same map with the letters A, B, C, ... where stations
 * stand). The questions of a part are the stations: for each one the
 * candidate picks the letter that stands in its place.
 *
 * Both pictures are the owner's, and so is every answer: the portal cannot
 * read a picture.
 *
 * The admin gives the stations of one part in its box, one per line: the
 * name of the station, then the letter.
 *
 *     PMK = C
 *     DET = A
 *     SOK = B
 *
 * A box alone does not say which part it belongs to or which pictures the
 * part has. The form says so in one line above the box's lines, written by
 * `partHeader` (the admin never types it):
 *
 *     Part 2 | https://.../memory-2.png | https://.../test-2.png | A-E
 *     PMK = C
 *
 * the number of the part, the picture of its Memory Screen, the picture of
 * its Test Screen, and the letters printed on the Test Screen (left out:
 * A to E). Several parts may follow one another in the same text. A text
 * with no "Part" line at all is read as the box of one part: part 1, no
 * pictures yet.
 *
 * Relative imports only, and no server code: the test script compiles this
 * file with plain tsc, and the form in the browser uses it too.
 */

import type { OptionValue } from "../../wt/types";
import type { KindSettings, ParsedQuestion, Problem, ShapeModule, Stimulus, StoredLine, StoredQuestion } from "../types";
import { NO_ANSWER, isPictureAddress } from "./strip";

type MemoryStimulus = Extract<Stimulus, { t: "memory" }>;

const ALPHABET = "ABCDEFGHIJKL";

/** How many letters a Test Screen has when the admin does not say (A to E, as in the sample test), and the fewest and the most. */
export const MEMORY_LETTERS = 5;
export const MEMORY_LETTERS_MIN = 2;
export const MEMORY_LETTERS_MAX = ALPHABET.length;

/** The longest name of a station. */
const NAME_MAX = 60;

/** What `check` says about a row whose stored data cannot be read at all. */
const DAMAGED = "the data of this question is missing or damaged. Delete the question and add it again.";

/** The letters of a Test Screen with this many of them: A, B, C and so on. */
export function memoryLetters(count: number = MEMORY_LETTERS): string[] {
  return ALPHABET.slice(0, Math.min(MEMORY_LETTERS_MAX, Math.max(MEMORY_LETTERS_MIN, Math.floor(count)))).split("");
}

/** True when the choices are the letters from A on, at least two and at most twelve of them. */
function lettersFromA(options: readonly OptionValue[]): boolean {
  return options.length >= MEMORY_LETTERS_MIN && options.length <= MEMORY_LETTERS_MAX && options.every((option, i) => option === ALPHABET[i]);
}

/** The line that opens a part in a text of stations. A picture that is null is not there yet. */
export function partHeader(group: number, study: string | null, test: string | null, letters: number = MEMORY_LETTERS): string {
  const last = memoryLetters(letters).pop();
  return `Part ${group} | ${study ?? ""} | ${test ?? ""} | A-${last}`;
}

/** True for the line that opens a part ("Part 2 | ..."). A station whose name begins with those letters is not one. */
export function opensPart(line: string): boolean {
  return /^part\s*\d*\s*(\||$)/i.test(line.trim());
}

function isMemory(stimulus: Stimulus | null | undefined): stimulus is MemoryStimulus {
  return !!stimulus && stimulus.t === "memory" && Number.isInteger(stimulus.group) && stimulus.group >= 1 && typeof stimulus.study === "string";
}

/** The part the lines being read belong to. */
interface OpenPart {
  /** False while no "Part" line has been read: the lines are then the box of one part, which the text does not name. */
  named: boolean;
  /** Null when the "Part" line could not be read. */
  group: number | null;
  study: string | null;
  test: string | null;
  letters: string[];
  /** False when something is wrong with the part itself: its stations are still checked, but none is made. */
  sound: boolean;
  startLine: number;
  /** How many lines of its box have gone by, empty ones too. */
  boxLine: number;
  typed: number;
  firstQuestion: number;
  /** The stations already asked, in capitals. */
  seen: Set<string>;
}

/*
 * The sentences of one station start in lower case because the caller puts
 * "Part 2, line 1: ", "Line 1: " or "Question 3: " before them.
 */

/** One typed station, or what is wrong with it. */
function readStation(text: string, letters: readonly string[]): { name: string; letter: string } | { fault: string } {
  const last = letters[letters.length - 1];
  const example = "write the station and the letter that stands in its place, like PMK = C.";
  const cut = Math.max(text.lastIndexOf("="), text.lastIndexOf(":"));
  if (cut < 0) return { fault: example };
  const name = text.slice(0, cut).trim().replace(/\s+/g, " ");
  const typed = text.slice(cut + 1).trim();
  if (name === "" || /[|=:]/.test(name)) return { fault: example };
  if (name.length > NAME_MAX) return { fault: `the name of the station is too long. Keep it under ${NAME_MAX} characters.` };
  if (typed === "") return { fault: `the station ${name} has no letter. Write it like ${name} = C.` };
  const letter = typed.toUpperCase();
  if (!letters.includes(letter)) return { fault: `the letter must be one of A to ${last}, the letters of this part. Found "${typed.slice(0, 12)}".` };
  return { name, letter };
}

/** Reads a "Part" line. Whatever is wrong with it is added to `problems`. */
function openPart(line: { n: number; text: string }, taken: Set<number>, problems: Problem[]): OpenPart {
  const part: OpenPart = { named: true, group: null, study: null, test: null, letters: memoryLetters(), sound: false, startLine: line.n, boxLine: 0, typed: 0, firstQuestion: 0, seen: new Set() };
  const parts = line.text.split("|").map((piece) => piece.trim());
  const name = /^part\s*(\d{1,3})$/i.exec(parts[0]);
  if (!name || Number(name[1]) < 1 || parts.length > 4) {
    problems.push({ line: line.n, message: `Line ${line.n}: a part starts with a line like "Part 2 | the address of its memory picture | the address of its test picture".` });
    return part;
  }

  const group = Number(name[1]);
  let sound = true;
  const say = (message: string) => {
    problems.push({ line: line.n, message });
    sound = false;
  };
  if (taken.has(group)) say(`Part ${group} is in the text twice.`);
  taken.add(group);

  const study = parts[1] ?? "";
  if (study === "") say(`Part ${group} has no picture of its Memory Screen.`);
  else if (!isPictureAddress(study)) say(`Part ${group}: the address of the Memory Screen picture is not a link. It must start with https://.`);

  const test = parts[2] ?? "";
  if (test === "") say(`Part ${group} has no picture of its Test Screen.`);
  else if (!isPictureAddress(test)) say(`Part ${group}: the address of the Test Screen picture is not a link. It must start with https://.`);
  else if (test === study) say(`Part ${group}: the Memory Screen and the Test Screen have the same picture. The Test Screen is the map with letters in place of the names.`);

  let letters = memoryLetters();
  const typed = parts[3] ?? "";
  if (typed !== "") {
    const found = /^A\s*(?:-|to|[\u2010-\u2015\u2212])\s*([A-Z])$/i.exec(typed);
    const count = found ? ALPHABET.indexOf(found[1].toUpperCase()) + 1 : 0;
    if (count >= MEMORY_LETTERS_MIN) letters = memoryLetters(count);
    else say(`Part ${group}: the letters of the Test Screen are written like A-E. The last letter may be B to ${ALPHABET[ALPHABET.length - 1]}. Found "${typed.slice(0, 12)}".`);
  }

  return { ...part, group, study: sound ? study : null, test: sound ? test : null, letters, sound };
}

function parse(text: string, _settings: KindSettings): { questions: ParsedQuestion[]; problems: Problem[] } {
  const questions: ParsedQuestion[] = [];
  const problems: Problem[] = [];
  const taken = new Set<number>();
  let part: OpenPart = { named: false, group: 1, study: null, test: null, letters: memoryLetters(), sound: true, startLine: 1, boxLine: 0, typed: 0, firstQuestion: 0, seen: new Set() };

  /** A part that was named but got no station is a mistake; an empty box that names no part is just nothing to add. */
  const close = (done: OpenPart) => {
    if (done.named && done.group !== null && done.typed === 0) problems.push({ line: done.startLine, message: `Part ${done.group} has no station. Type at least one.` });
  };

  String(text ?? "")
    .split(/\r\n|\r|\n/)
    .forEach((raw, i) => {
      const line = { n: i + 1, text: raw.trim() };
      if (opensPart(line.text)) {
        // Only a text that names no part at all may leave the "Part" line out: nobody can say whose these stations are.
        if (!part.named && part.typed > 0) {
          problems.push({ line: part.firstQuestion, message: `Line ${part.firstQuestion}: this station stands above the first part. Every station belongs under the line of its part.` });
          questions.length = 0;
        }
        close(part);
        part = openPart(line, taken, problems);
        return;
      }
      if (part.named) part.boxLine += 1;
      if (line.text === "" || line.text.startsWith("#")) return;

      part.typed += 1;
      if (part.typed === 1) part.firstQuestion = line.n;
      const where = part.named && part.group !== null ? `Part ${part.group}, line ${part.boxLine}: ` : `Line ${line.n}: `;
      const read = readStation(line.text, part.letters);
      if ("fault" in read) {
        problems.push({ line: line.n, message: where + read.fault });
        return;
      }
      if (part.seen.has(read.name.toUpperCase())) {
        problems.push({ line: line.n, message: `${where}the station ${read.name} is already asked in this part.` });
        return;
      }
      part.seen.add(read.name.toUpperCase());
      if (!part.sound || part.group === null) return;

      questions.push({
        promptEn: read.name,
        promptHi: read.name,
        options: [...part.letters],
        stimulus: { v: 1, t: "memory", group: part.group, study: part.study ?? "" },
        imageUrl: part.test,
        typedAnswer: read.letter,
      });
    });
  close(part);
  // Given in the order of their lines, not in the order they were found.
  problems.sort((a, b) => (a.line ?? 0) - (b.line ?? 0));
  return { questions, problems };
}

/** The letter of a station is typed by the admin. It is never worked out here. */
function key(_stimulus: Stimulus, _settings: KindSettings): OptionValue | null {
  return null;
}

function check(question: StoredQuestion, _settings: KindSettings): string[] {
  const stimulus = question.stimulus;
  if (!isMemory(stimulus)) return [DAMAGED];

  const out: string[] = [];
  if (stimulus.study === "") out.push(`part ${stimulus.group} has no picture of its Memory Screen.`);
  else if (!isPictureAddress(stimulus.study)) out.push(`the address of the Memory Screen picture of part ${stimulus.group} is not a link.`);
  if (!question.imageUrl) out.push(`part ${stimulus.group} has no picture of its Test Screen.`);
  else if (!isPictureAddress(question.imageUrl)) out.push(`the address of the Test Screen picture of part ${stimulus.group} is not a link.`);
  else if (question.imageUrl === stimulus.study) out.push(`the Memory Screen and the Test Screen of part ${stimulus.group} have the same picture.`);

  const inOrder = lettersFromA(question.options);
  if (!inOrder) out.push("the choices of this question are not the letters A, B, C and so on. Add the question again.");

  if (question.answer === "") out.push(NO_ANSWER);
  else if (inOrder && !question.options.includes(question.answer)) out.push(`the answer ${question.answer} is not one of the letters A to ${question.options[question.options.length - 1]}.`);
  return out;
}

/**
 * The station as the admin types it: "PMK = C". The pictures of the part
 * are not part of the line. A station whose letter is not set yet is
 * written without one, and `parse` then asks for it in words.
 */
function line(question: StoredLine): string | null {
  if (!isMemory(question.stimulus)) return null;
  const name = question.promptEn.trim();
  if (name === "") return null;
  return question.answer === "" ? `${name} =` : `${name} = ${question.answer}`;
}

/** A stored question with the name of its station, where the caller has it. */
type WithName = StoredQuestion & { promptEn?: string };

/**
 * What is wrong with the parts of a paper as a whole: `check` sees one
 * question at a time and cannot tell. `questions` are in the order the
 * student sees them.
 *
 * The screen shows one part with all of its stations and then moves on for
 * good. So the stations of a part must stand together, show the same two
 * pictures and offer the same letters, and a station asked twice in one
 * part is a slip of the hand. Whole sentences, ready to print.
 */
export function checkParts(questions: readonly WithName[]): string[] {
  const parts = new Map<number, { tests: Set<string>; studies: Set<string>; letters: Set<number>; names: Set<string>; twice: Set<string>; apart: boolean }>();
  let before: number | null = null;
  for (const question of questions) {
    const stimulus = question.stimulus;
    if (!isMemory(stimulus)) continue;
    const known = parts.get(stimulus.group);
    const part = known ?? { tests: new Set<string>(), studies: new Set<string>(), letters: new Set<number>(), names: new Set<string>(), twice: new Set<string>(), apart: false };
    // A part that comes back after another one has begun.
    if (known && before !== stimulus.group) part.apart = true;
    before = stimulus.group;

    part.tests.add(question.imageUrl ?? "");
    part.studies.add(stimulus.study);
    part.letters.add(question.options.length);
    const name = (question.promptEn ?? "").trim();
    if (name !== "") {
      if (part.names.has(name.toUpperCase())) part.twice.add(name);
      part.names.add(name.toUpperCase());
    }
    parts.set(stimulus.group, part);
  }

  const out: string[] = [];
  for (const [group, part] of parts) {
    if (part.studies.size > 1) out.push(`Part ${group}: its questions do not all have the same Memory Screen picture.`);
    if (part.tests.size > 1) out.push(`Part ${group}: its questions do not all show the same Test Screen picture.`);
    if (part.letters.size > 1) out.push(`Part ${group}: its questions do not all offer the same letters.`);
    if (part.apart) out.push(`Part ${group}: its questions do not stand together in the list. Move them next to one another.`);
    for (const name of part.twice) out.push(`Part ${group}: the station ${name} is asked twice.`);
  }
  return out;
}

/**
 * Things worth a second look that do not stop a paper from being
 * published: on a map every station stands at a letter of its own, so two
 * stations of one part with the same letter are usually a slip.
 */
export function partNotes(questions: readonly WithName[]): string[] {
  const parts = new Map<number, Map<string, string[]>>();
  for (const question of questions) {
    const stimulus = question.stimulus;
    if (!isMemory(stimulus) || question.answer === "") continue;
    const letters = parts.get(stimulus.group) ?? new Map<string, string[]>();
    const letter = String(question.answer);
    letters.set(letter, [...(letters.get(letter) ?? []), (question.promptEn ?? "").trim() || "a station"]);
    parts.set(stimulus.group, letters);
  }
  const out: string[] = [];
  for (const [group, letters] of parts) {
    for (const [letter, names] of letters) {
      if (names.length > 1) out.push(`Part ${group}: ${names.join(" and ")} have the same letter ${letter}. On a map every station stands at a letter of its own.`);
    }
  }
  return out;
}

/**
 * Every question of a paper as one text, part after part, each part opened
 * by its "Part" line: what "Download what is saved" writes for this test,
 * and what `parse` reads back into the same questions.
 */
export function partsText(questions: readonly StoredLine[]): string {
  const parts = new Map<number, StoredLine[]>();
  for (const question of questions) {
    const stimulus = question.stimulus;
    if (!isMemory(stimulus)) continue;
    parts.set(stimulus.group, [...(parts.get(stimulus.group) ?? []), question]);
  }
  const out: string[] = [];
  for (const [group, rows] of parts) {
    const first = rows[0].stimulus;
    out.push(partHeader(group, isMemory(first) && first.study !== "" ? first.study : null, rows[0].imageUrl, rows[0].options.length));
    for (const row of rows) out.push(line(row) ?? "");
  }
  return out.join("\n");
}

export const memory: ShapeModule = {
  shape: "memory",
  layout: "D",
  paging: "group",
  computed: false,
  scored: true,
  parse,
  key,
  check,
  line,
};
