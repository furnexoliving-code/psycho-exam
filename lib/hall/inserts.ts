/**
 * The lines of an instruction text that are not printed as they stand.
 *
 * The hall's instruction screens hold more than sentences: worked examples
 * drawn as questions with the right answer already chosen, the two tables
 * of Test 4, bold headings, and one note in bold italics. A paper keeps its
 * instructions as plain paragraphs, which the owner edits like any other
 * paper's. So a paragraph can carry a small mark, and the screen answers
 * it:
 *
 *     # Test Instructions:        a heading, printed bold without the mark
 *     ! The number of ...         a note, printed bold italic without the mark
 *     {draw:example1}             the portal draws the first worked example here
 *     {draw:example2}             the second worked example
 *     {draw:solution1}            Test 4: the first example solved step by step
 *     {draw:solution2}            Test 4: the second example solved step by step
 *     {draw:table1}               Test 4: Table 1 of this paper, with its note
 *     {draw:table2}               Test 4: Table 2, the twelve figures
 *     {picture: what goes here}   a place for a picture the portal cannot draw
 *
 * A draw mark or a picture mark counts only when the English side of the
 * paragraph is exactly the mark. Inside a sentence it is ordinary text, and
 * "Check this paper" says so.
 *
 * To the instructions editor all of this is ordinary text. The editor
 * copies an English side into an empty Hindi side, so a paragraph in one
 * language is stored with the same text on both sides; paragraphOf gives
 * such a paragraph once.
 *
 * Relative imports only, and no server code: the test script compiles this
 * file with plain tsc, and the screens in the browser use it too.
 */

import type { Bilingual, InstructionBlock, OptionValue } from "../wt/types";
import type { HallShape } from "../exam/types";
import { OFFICIAL_TABLE1 } from "./types";
import type { Box, KindSettings, Stimulus } from "./types";
import { runBoxes, shapeModule } from "./shapes/index";

export type DrawName = "example1" | "example2" | "solution1" | "solution2" | "table1" | "table2";

/** What a paragraph is, for the instruction screen. */
export type Paragraph =
  | { kind: "text"; en: string; hi: string; style: "plain" | "heading" | "note"; image?: string; imageWidthPct?: number }
  | { kind: "draw"; name: string } // {draw:NAME}; `name` as typed, known or not
  | { kind: "picture"; what: string; image?: string; imageWidthPct?: number }; // {picture: WHAT}

/** A whole side that is one draw mark, and a whole side that is one picture mark. Spaces round the parts do not matter. */
const DRAW_MARK = /^\{\s*draw\s*:\s*([^{}]*?)\s*\}$/i;
const PICTURE_MARK = /^\{\s*picture\s*(?::\s*([^{}]*?)\s*)?\}$/i;
/** Either mark standing anywhere in a text: for the warning about a mark inside a sentence. */
const ANY_MARK = /\{\s*(?:draw|picture)\s*:[^{}]*\}/i;

const ALL_NAMES: readonly DrawName[] = ["example1", "example2", "solution1", "solution2", "table1", "table2"];

/** The drawing a typed name means. "Example 1" and "example-1" are taken as example1; anything else is no drawing. */
export function drawNameOf(typed: string): DrawName | null {
  const tidy = typed.toLowerCase().replace(/[\s_-]+/g, "");
  return ALL_NAMES.find((name) => name === tidy) ?? null;
}

function sideOf(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

/** One side without its "# " or "! " in front, and what that mark makes of it. */
function styledSide(text: string): { text: string; style: "plain" | "heading" | "note" } {
  const mark = /^([#!])\s+/.exec(text);
  if (!mark) return { text, style: "plain" };
  return { text: text.slice(mark[0].length).trim(), style: mark[1] === "#" ? "heading" : "note" };
}

/** The paragraph's own picture, when it has one. */
function pictureOf(block: InstructionBlock): { image?: string; imageWidthPct?: number } {
  const image = sideOf(block.image);
  if (!image) return {};
  return typeof block.imageWidthPct === "number" && Number.isFinite(block.imageWidthPct) ? { image, imageWidthPct: block.imageWidthPct } : { image };
}

/** Reads one stored paragraph. A mark counts only when the English text is exactly the mark. */
export function paragraphOf(block: InstructionBlock): Paragraph {
  const en = sideOf(block?.en);
  const hi = sideOf(block?.hi);
  const picture = pictureOf(block ?? { en: "", hi: "" });

  const draw = DRAW_MARK.exec(en);
  if (draw) {
    // A picture the owner put on a draw line is his own drawing of that place: it is shown instead of the portal's.
    return picture.image ? { kind: "picture", what: "", ...picture } : { kind: "draw", name: draw[1] };
  }
  const place = PICTURE_MARK.exec(en);
  if (place) return { kind: "picture", what: place[1] ?? "", ...picture };

  // Each side loses its own mark. The paragraph is printed in the style of the first side that has one.
  const english = styledSide(en);
  const hindi = styledSide(hi);
  const style = english.style !== "plain" ? english.style : hindi.style;
  // The same text on both sides is a paragraph in one language: it is given once.
  return { kind: "text", en: english.text, hi: hindi.text === english.text ? "" : hindi.text, style, ...picture };
}

const DRAWABLE: Readonly<Record<HallShape, readonly DrawName[]>> = {
  strip: ["example1", "example2"],
  digits: ["example1", "example2"],
  route: [],
  ordering: ["table1", "table2", "example1", "solution1", "example2", "solution2"],
  statement: [],
  dots: [],
  yesno: [],
  memory: [],
};

/** The names the portal can draw for a kind, in the order the help box lists them. */
export function drawable(shape: HallShape): readonly DrawName[] {
  return DRAWABLE[shape] ?? [];
}

/**
 * The two worked rows of the hall's own Test 2 instructions, and its two
 * worked questions of Test 4. They are questions like any other, so the
 * right choice is never written here: the shape's own key gives it (D and
 * B; 5 and 2 under the hall's Table 1).
 */
const EXAMPLES: Readonly<Partial<Record<HallShape, Readonly<Record<"example1" | "example2", { stimulus: Stimulus; options: (number | string)[] }>>>>> = {
  digits: {
    example1: {
      stimulus: { v: 1, t: "digits", digits: "26142654262432642641426326426324262142624524212624", cells: [25, 37, 19, 23, 28] },
      options: ["A", "B", "C", "D", "E"],
    },
    example2: {
      stimulus: { v: 1, t: "digits", digits: "42624243262432426124252624232426241262526324214261", cells: [18, 26, 34, 29, 25] },
      options: ["A", "B", "C", "D", "E"],
    },
  },
  ordering: {
    example1: { stimulus: { v: 1, t: "ordering", figure: 6, marks: "XXX-XXXX-X-X", row: [8, 6, 2, 7, 3] }, options: [1, 2, 3, 4, 5] },
    example2: { stimulus: { v: 1, t: "ordering", figure: 4, marks: "X-XX-XXXXXX-", row: [3, 8, 2, 7, 4] }, options: [1, 2, 3, 4, 5] },
  },
};

/**
 * The worked example of a kind as data; null when the kind has none by that name as data.
 * digits and ordering: the stimulus and its choices; the right choice is the shape's own key(stimulus, settings).
 * strip: null here. Its two examples are drawings of the portal's own (a component of the screen job), with
 * the fixed right choices 2 and 4 (STRIP_EXAMPLE_ANSWERS below).
 */
export function exampleOf(shape: HallShape, name: "example1" | "example2"): { stimulus: Stimulus; options: (number | string)[] } | null {
  const example = name === "example1" || name === "example2" ? EXAMPLES[shape]?.[name] : undefined;
  if (!example) return null;
  // A fresh copy each time, so a caller may change what it gets.
  return JSON.parse(JSON.stringify(example)) as { stimulus: Stimulus; options: (number | string)[] };
}

/** The right choices of the two strip examples: the figures the instruction sentences name. */
export const STRIP_EXAMPLE_ANSWERS: { example1: 2; example2: 4 } = { example1: 2, example2: 4 };

/** "{draw:example1} and {draw:example2}": the marks a kind knows, for a sentence. */
function marksList(names: readonly DrawName[]): string {
  const marks = names.map((name) => `{draw:${name}}`);
  return marks.length <= 1 ? marks.join("") : `${marks.slice(0, -1).join(", ")} and ${marks[marks.length - 1]}`;
}

/** Everything `Check this paper` should warn about in the instruction paragraphs. Plain sentences, each starting "Instructions, line N: ". */
export function insertWarnings(blocks: readonly InstructionBlock[], shape: HallShape, settings: KindSettings): string[] {
  const out: string[] = [];
  const known = drawable(shape);

  (Array.isArray(blocks) ? blocks : []).forEach((block, i) => {
    // The editor shows one paragraph on each line, so the line is the paragraph's place counted from 1.
    const where = `Instructions, line ${i + 1}: `;
    const paragraph = paragraphOf(block);

    if (paragraph.kind === "picture") {
      if (!paragraph.image) {
        out.push(`${where}a picture belongs here${paragraph.what ? ` (${paragraph.what})` : ""}. Add its link on this line, or remove this line and the sentences that speak of it.`);
      }
      return;
    }

    if (paragraph.kind === "text") {
      // A mark inside a sentence is not answered: the student would read the mark itself.
      const stray = ANY_MARK.exec(paragraph.en) ?? ANY_MARK.exec(paragraph.hi);
      if (stray) out.push(`${where}the mark ${stray[0]} works only when it stands alone on its line. Here the student would read the mark itself. Give it a line of its own.`);
      return;
    }

    const name = drawNameOf(paragraph.name);
    if (!name || !known.includes(name)) {
      out.push(
        known.length === 0
          ? `${where}the portal has no drawing for this test, so the mark {draw:${paragraph.name}} shows nothing to the student. Remove this line.`
          : `${where}the portal has no drawing called "${paragraph.name}" for this test, so this line shows nothing to the student. Here it can draw ${marksList(known)}.`,
      );
      return;
    }

    // An example is a real question: under a Table 1 the owner changed it may have no single right answer.
    const which = name === "example1" || name === "solution1" ? "example1" : name === "example2" || name === "solution2" ? "example2" : null;
    const example = which ? exampleOf(shape, which) : null;
    if (which && example && shapeModule(shape).key(example.stimulus, settings ?? {}) === null) {
      const number = which === "example1" ? 1 : 2;
      out.push(
        name === which
          ? `${where}with this paper's own Table 1, Example ${number} has no single right answer, so it is not drawn for the student. Remove this line and the sentences that speak of it, or change Table 1.`
          : `${where}with this paper's own Table 1, Example ${number} has no single right answer, so its solution is not shown to the student. Remove this line and the sentences that speak of it, or change Table 1.`,
      );
    }
  });

  return out;
}

/** One Process box of a solved example: what stands at each of its three levels. A sum where the level has an X, null where it has none. */
export interface SolvedBox {
  box: Box;
  levels: (string | null)[];
}

/** A worked example of Test 4 solved step by step, as the hall draws it under "Step wise solved example". */
export interface Solution {
  /** The test figure. Its number in Table 2 is the value the sums start from. */
  figure: number;
  /** The boxes A to D, each level with its sum ("6 + 1 = 7") or null. */
  boxes: SolvedBox[];
  /** The value after box D: the number of the answer figure in Table 2. */
  result: number;
  /** The place of that figure among the five answer figures. */
  answer: OptionValue;
  /** The sentence the hall ends every solved example with, with the answer in it. */
  closing: Bilingual;
}

const BOXES: readonly Box[] = ["A", "B", "C", "D"];

/**
 * An example of Test 4 solved under this paper's own Table 1; null for a
 * kind without solved examples, and null when the example has no single
 * right answer under that table (then nothing is drawn, and "Check this
 * paper" says so).
 *
 * The sums are the ones the shape's own `explain` puts into its lines, laid
 * out level by level for the drawing. The closing sentence is taken from
 * `explain`, so the two can never disagree on the answer.
 */
export function solutionOf(shape: HallShape, name: "example1" | "example2", settings: KindSettings): Solution | null {
  const example = exampleOf(shape, name);
  if (!example || example.stimulus.t !== "ordering") return null;
  const rules = shapeModule(shape);
  const answer = rules.key(example.stimulus, settings ?? {});
  const lines = rules.explain ? rules.explain(example.stimulus, settings ?? {}) : [];
  if (answer === null || lines.length === 0) return null;

  // A key was found, so the paper's table is whole, or it has none and the official one counts.
  const table = settings?.table1 ?? OFFICIAL_TABLE1;
  const { figure, marks } = example.stimulus;
  const { final, steps } = runBoxes(figure, marks, table);
  const boxes = BOXES.map((box, b) => {
    let value = b === 0 ? figure : steps[b - 1];
    const levels = [0, 1, 2].map((level) => {
      if (marks[b * 3 + level] !== "X") return null;
      const change = table[box][level];
      const sum = `${value} ${change < 0 ? "-" : "+"} ${Math.abs(change)} = ${value + change}`;
      value += change;
      return sum;
    });
    return { box, levels };
  });
  return { figure, boxes, result: final, answer, closing: lines[lines.length - 1] };
}
