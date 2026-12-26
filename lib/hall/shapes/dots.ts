/**
 * Section Controller, Test 2, the Concentration Test: a grid of groups of
 * dots, and under it the questions "how many groups of 5 dots", "of 6",
 * "of 7". The grid is one picture; the answer of each question is a number
 * the admin types, because the portal cannot read a picture.
 *
 * The answer sheet of the official sample booklet has the circles 1 to 10
 * for this test, so those are the ten choices of every question.
 *
 * The admin gives the questions of one grid in its box, one per line: the
 * dots of the groups to count, then how many such groups the grid has.
 *
 *     5 = 10
 *     6 = 9
 *     7 = 7
 *
 * A box alone does not say which grid it belongs to or which picture the
 * grid is. The form says so in one line above the box's lines, written by
 * `gridHeader` (the admin never types it):
 *
 *     Grid 2 | https://.../grid-2.png
 *     5 = 10
 *     6 = 9
 *     7 = 7
 *
 * Several grids may follow one another in the same text, and then every
 * question must stand under the line of its grid. A text with no "Grid"
 * line at all is read as the box of one grid: grid 1, no picture yet.
 *
 * Relative imports only, and no server code: the test script compiles this
 * file with plain tsc, and the form in the browser uses it too.
 */

import type { OptionValue } from "../../wt/types";
import type { KindSettings, ParsedQuestion, Problem, ShapeModule, Stimulus, StoredLine, StoredQuestion } from "../types";
import { NO_ANSWER, isPictureAddress } from "./strip";

type DotsStimulus = Extract<Stimulus, { t: "dots" }>;

/** The sizes of group a question may ask for. The grids also hold groups of 4 and 8 dots, which are never counted. */
export const DOT_SIZES: readonly number[] = [5, 6, 7];

/** The choices of every question: the circles of the official answer sheet. */
export const DOT_CHOICES: readonly number[] = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

/** What `check` says about a row whose stored data cannot be read at all. */
const DAMAGED = "the data of this question is missing or damaged. Delete the question and add it again.";

/** The size and, when it is there, the count: "5 = 10", "5: 10", "5 dots = 10", "5 10". */
const DOTS_LINE = /^(\d{1,2})\s*(?:dots?|dot\s+groups?)?\s*(?:=|:|,|-|[\u2010-\u2015\u2212])?\s*(\d{1,3})?$/i;

/** The line that opens a grid in a text of questions. `imageUrl` null: the grid has no picture yet. */
export function gridHeader(group: number, imageUrl: string | null): string {
  return `Grid ${group} | ${imageUrl ?? ""}`;
}

/** The words of a question, as the official booklet prints them beside the grid. */
export function dotsPrompt(size: number): { en: string; hi: string } {
  return { en: `Number of ${size} dot group`, hi: `${size} बिंदु समूह की संख्या` };
}

/** The grid the lines being read belong to. */
interface OpenGrid {
  /** False while no "Grid" line has been read: the lines are then the box of one grid, which the text does not name. */
  named: boolean;
  /** Null when the "Grid" line could not be read. */
  group: number | null;
  imageUrl: string | null;
  /** False when something is wrong with the grid itself: its questions are still checked, but none is made. */
  sound: boolean;
  startLine: number;
  /** How many lines of its box have gone by, empty ones too. */
  boxLine: number;
  typed: number;
  firstQuestion: number;
  /** The sizes already asked. */
  seen: Set<number>;
}

function isDots(stimulus: Stimulus | null | undefined): stimulus is DotsStimulus {
  return !!stimulus && stimulus.t === "dots" && Number.isInteger(stimulus.group) && stimulus.group >= 1 && Number.isInteger(stimulus.size);
}

/*
 * The sentences of one question start in lower case because the caller
 * puts "Grid 2, line 1: ", "Line 1: " or "Question 3: " before them.
 */

const SIZES_IN_WORDS = "5, 6 or 7";

/** One typed question, or what is wrong with it. */
function readQuestion(text: string): { size: number; count: number } | { fault: string } {
  const found = DOTS_LINE.exec(text);
  if (!found || found[2] === undefined) return { fault: "write the dots of the group and how many such groups the grid has, like 5 = 10." };
  const size = Number(found[1]);
  if (!DOT_SIZES.includes(size)) return { fault: `only groups of ${SIZES_IN_WORDS} dots are asked. Found "${found[1]}".` };
  const count = Number(found[2]);
  if (!DOT_CHOICES.includes(count)) return { fault: `the answer must be a number from 1 to 10, the choices of this test. Found ${count}.` };
  return { size, count };
}

/** Reads a "Grid" line. Whatever is wrong with it is added to `problems`. */
function openGrid(line: { n: number; text: string }, taken: Set<number>, problems: Problem[]): OpenGrid {
  const grid: OpenGrid = { named: true, group: null, imageUrl: null, sound: false, startLine: line.n, boxLine: 0, typed: 0, firstQuestion: 0, seen: new Set() };
  const parts = line.text.split("|").map((part) => part.trim());
  const name = /^grid\s*(\d{1,3})$/i.exec(parts[0]);
  if (!name || Number(name[1]) < 1 || parts.length > 2) {
    problems.push({ line: line.n, message: `Line ${line.n}: a grid starts with a line like "Grid 2 | the address of its picture".` });
    return grid;
  }

  const group = Number(name[1]);
  let sound = true;
  const say = (message: string) => {
    problems.push({ line: line.n, message });
    sound = false;
  };
  if (taken.has(group)) say(`Grid ${group} is in the text twice.`);
  taken.add(group);

  const address = parts[1] ?? "";
  if (address === "") say(`Grid ${group} has no picture.`);
  else if (!isPictureAddress(address)) say(`Grid ${group}: the address of the picture is not a link. It must start with https://.`);

  return { ...grid, group, imageUrl: sound ? address : null, sound };
}

function parse(text: string, _settings: KindSettings): { questions: ParsedQuestion[]; problems: Problem[] } {
  const questions: ParsedQuestion[] = [];
  const problems: Problem[] = [];
  const taken = new Set<number>();
  let grid: OpenGrid = { named: false, group: 1, imageUrl: null, sound: true, startLine: 1, boxLine: 0, typed: 0, firstQuestion: 0, seen: new Set() };

  /** A grid that was named but got no question is a mistake; an empty box that names no grid is just nothing to add. */
  const close = (done: OpenGrid) => {
    if (done.named && done.group !== null && done.typed === 0) problems.push({ line: done.startLine, message: `Grid ${done.group} has no question. Type at least one.` });
  };

  String(text ?? "")
    .split(/\r\n|\r|\n/)
    .forEach((raw, i) => {
      const line = { n: i + 1, text: raw.trim() };
      if (/^grid(?![a-z])/i.test(line.text)) {
        // Only a text that names no grid at all may leave the "Grid" line out: nobody can say whose these questions are.
        if (!grid.named && grid.typed > 0) {
          problems.push({ line: grid.firstQuestion, message: `Line ${grid.firstQuestion}: this question stands above the first grid. Every question belongs under the line of its grid.` });
          questions.length = 0;
        }
        close(grid);
        grid = openGrid(line, taken, problems);
        return;
      }
      if (grid.named) grid.boxLine += 1;
      if (line.text === "" || line.text.startsWith("#")) return;

      grid.typed += 1;
      if (grid.typed === 1) grid.firstQuestion = line.n;
      const where = grid.named && grid.group !== null ? `Grid ${grid.group}, line ${grid.boxLine}: ` : `Line ${line.n}: `;
      const read = readQuestion(line.text);
      if ("fault" in read) {
        problems.push({ line: line.n, message: where + read.fault });
        return;
      }
      if (grid.seen.has(read.size)) {
        problems.push({ line: line.n, message: `${where}the groups of ${read.size} dots are already asked on this grid.` });
        return;
      }
      grid.seen.add(read.size);
      if (!grid.sound || grid.group === null) return;

      const prompt = dotsPrompt(read.size);
      questions.push({
        promptEn: prompt.en,
        promptHi: prompt.hi,
        options: [...DOT_CHOICES],
        stimulus: { v: 1, t: "dots", group: grid.group, size: read.size },
        imageUrl: grid.imageUrl,
        typedAnswer: read.count,
      });
    });
  close(grid);
  // Given in the order of their lines, not in the order they were found.
  problems.sort((a, b) => (a.line ?? 0) - (b.line ?? 0));
  return { questions, problems };
}

/** The count of a grid is typed by the admin. It is never worked out here. */
function key(_stimulus: Stimulus, _settings: KindSettings): OptionValue | null {
  return null;
}

function check(question: StoredQuestion, _settings: KindSettings): string[] {
  const stimulus = question.stimulus;
  if (!isDots(stimulus)) return [DAMAGED];

  const out: string[] = [];
  if (!DOT_SIZES.includes(stimulus.size)) out.push(`only groups of ${SIZES_IN_WORDS} dots are asked. This question asks for groups of ${stimulus.size}.`);
  if (!question.imageUrl) out.push(`grid ${stimulus.group} has no picture.`);
  else if (!isPictureAddress(question.imageUrl)) out.push(`the address of the picture of grid ${stimulus.group} is not a link.`);

  const inOrder = question.options.length === DOT_CHOICES.length && DOT_CHOICES.every((choice, i) => question.options[i] === choice);
  if (!inOrder) out.push("the choices of this question are not the numbers 1 to 10. Add the question again.");

  if (question.answer === "") out.push(NO_ANSWER);
  else if (inOrder && !question.options.includes(question.answer)) out.push(`the answer ${question.answer} is not one of the choices 1 to 10.`);
  return out;
}

/**
 * The question as the admin types it: "5 = 10". The grid's picture is not
 * part of the line. A question whose answer is not set yet is written
 * without a number, and `parse` then asks for it in words.
 */
function line(question: StoredLine): string | null {
  const stimulus = question.stimulus;
  if (!isDots(stimulus)) return null;
  return question.answer === "" ? String(stimulus.size) : `${stimulus.size} = ${question.answer}`;
}

/**
 * What is wrong with the grids of a paper as a whole: `check` sees one
 * question at a time and cannot tell. `questions` are in the order the
 * student sees them.
 *
 * The screen shows one grid with all of its questions and then moves on
 * for good. So the questions of a grid must stand together and show the
 * same picture, and a size asked twice on one grid is a slip of the hand.
 * Whole sentences, ready to print.
 */
export function checkGrids(questions: readonly StoredQuestion[]): string[] {
  const grids = new Map<number, { pictures: Set<string>; sizes: Set<number>; twice: Set<number>; apart: boolean }>();
  let before: number | null = null;
  for (const question of questions) {
    const stimulus = question.stimulus;
    if (!isDots(stimulus)) continue;
    const known = grids.get(stimulus.group);
    const grid = known ?? { pictures: new Set<string>(), sizes: new Set<number>(), twice: new Set<number>(), apart: false };
    // A grid that comes back after another one has begun.
    if (known && before !== stimulus.group) grid.apart = true;
    before = stimulus.group;

    grid.pictures.add(question.imageUrl ?? "");
    if (grid.sizes.has(stimulus.size)) grid.twice.add(stimulus.size);
    grid.sizes.add(stimulus.size);
    grids.set(stimulus.group, grid);
  }

  const out: string[] = [];
  for (const [group, grid] of grids) {
    if (grid.pictures.size > 1) out.push(`Grid ${group}: its questions do not all show the same picture.`);
    if (grid.apart) out.push(`Grid ${group}: its questions do not stand together in the list. Move them next to one another.`);
    for (const size of grid.twice) out.push(`Grid ${group}: the groups of ${size} dots are asked twice.`);
  }
  return out;
}

/**
 * Things worth a second look that do not stop a paper from being
 * published: the exam asks all three sizes of every grid, so a grid with
 * fewer questions has usually lost one.
 */
export function gridNotes(questions: readonly StoredQuestion[]): string[] {
  const sizes = new Map<number, Set<number>>();
  for (const question of questions) {
    const stimulus = question.stimulus;
    if (!isDots(stimulus)) continue;
    sizes.set(stimulus.group, (sizes.get(stimulus.group) ?? new Set<number>()).add(stimulus.size));
  }
  const out: string[] = [];
  for (const [group, asked] of sizes) {
    const missing = DOT_SIZES.filter((size) => !asked.has(size));
    if (missing.length > 0) out.push(`Grid ${group} does not ask for the groups of ${missing.join(" and ")} dots. The exam asks all three (5, 6 and 7) of every grid.`);
  }
  return out;
}

/**
 * Every question of a paper as one text, grid after grid, each grid opened
 * by its "Grid" line: what "Download what is saved" writes for this test,
 * and what `parse` reads back into the same questions.
 */
export function gridsText(questions: readonly StoredLine[]): string {
  const grids = new Map<number, StoredLine[]>();
  for (const question of questions) {
    const stimulus = question.stimulus;
    if (!isDots(stimulus)) continue;
    grids.set(stimulus.group, [...(grids.get(stimulus.group) ?? []), question]);
  }
  const out: string[] = [];
  for (const [group, rows] of grids) {
    out.push(gridHeader(group, rows[0].imageUrl));
    for (const row of rows) out.push(line(row) ?? "");
  }
  return out.join("\n");
}

export const dots: ShapeModule = {
  shape: "dots",
  layout: "D",
  paging: "group",
  computed: false,
  scored: true,
  parse,
  key,
  check,
  line,
};
