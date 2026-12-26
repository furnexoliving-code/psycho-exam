/**
 * What the upload forms and the saving actions both need to know about a
 * box of typed lines: how much one call may carry, how a long paste is cut
 * into calls, and how the saved questions are written back as lines.
 *
 * No rule of a test lives here. Those are in lib/hall/shapes, and the form
 * in the browser and the action on the server both ask them there.
 *
 * No server code: the forms in the browser import this file.
 */

import type { HallShape } from "@/lib/exam/types";
import type { AdminHallRow } from "@/lib/hall/db";
import type { HallQuestion } from "@/lib/hall/paper";
import { gridsText, opensPart, partsText, routesText, shapeModule } from "@/lib/hall/shapes";
import type { StoredLine } from "@/lib/hall/types";

/** One call saves at most this many questions; a longer paste goes in several calls. */
export const HALL_BATCH = 50;
/** One call takes at most this many characters of typed text. */
export const HALL_TEXT_MAX = 200_000;
/** Said when a call carries more than either limit. */
export const TOO_MUCH = "This is too much text for one go. Send at most 50 questions at a time.";

function linesOf(text: string): string[] {
  return String(text ?? "").split(/\r\n|\r|\n/);
}

/** A line that holds something typed: not empty, and not a note that starts with #. */
function isTyped(line: string): boolean {
  const typed = line.trim();
  return typed !== "" && !typed.startsWith("#");
}

/**
 * The line that opens a map in a text of routes ("Map 2 | the picture | 10")
 * or a grid in a text of dot questions ("Grid 2 | the picture") or a part in a
 * text of stations ("Part 2 | its two pictures"), as the rules of the test
 * read it. No other test has such a line.
 */
function opensGroup(shape: HallShape, line: string): boolean {
  if (shape === "route") return /^map(?![a-z])/i.test(line.trim());
  if (shape === "dots") return /^grid(?![a-z])/i.test(line.trim());
  if (shape === "memory") return opensPart(line);
  return false;
}

/** How many questions a text holds, counted by its typed lines. Good for a limit, not for a promise: a line may still be wrong. */
export function typedCount(shape: HallShape, text: string): number {
  return linesOf(text).filter((line) => isTyped(line) && !opensGroup(shape, line)).length;
}

/**
 * A long paste cut into the texts of several calls, at most HALL_BATCH
 * questions in each.
 *
 * The sentences about a line name its number in the box ("Line 73: ..."),
 * so a later piece starts with as many empty lines as came before it and
 * every line keeps its own number. The routes of a map and the questions
 * of a grid are counted inside their group ("Map 2, line 1: ..."), so there
 * a map or a grid is never cut in two.
 */
export function batchesOf(shape: HallShape, text: string): string[] {
  const lines = linesOf(text);
  const out: string[] = [];

  if (shape === "route" || shape === "dots" || shape === "memory") {
    const maps: { lines: string[]; routes: number }[] = [];
    for (const line of lines) {
      if (opensGroup(shape, line) || maps.length === 0) maps.push({ lines: [], routes: 0 });
      const map = maps[maps.length - 1];
      map.lines.push(line);
      if (isTyped(line) && !opensGroup(shape, line)) map.routes += 1;
    }
    let piece: string[] = [];
    let held = 0;
    for (const map of maps) {
      if (held > 0 && held + map.routes > HALL_BATCH) {
        out.push(piece.join("\n"));
        piece = [];
        held = 0;
      }
      piece.push(...map.lines);
      held += map.routes;
    }
    if (piece.some(isTyped)) out.push(piece.join("\n"));
    return out;
  }

  let from = 0;
  let held = 0;
  const cut = (to: number) => "\n".repeat(from) + lines.slice(from, to).join("\n");
  lines.forEach((line, i) => {
    if (!isTyped(line)) return;
    if (held === HALL_BATCH) {
      out.push(cut(i));
      from = i;
      held = 0;
    }
    held += 1;
  });
  if (held > 0) out.push(cut(lines.length));
  return out;
}

/** A stored row as the shape rules read it when they write a question back as its line. */
export function storedLine(row: AdminHallRow): StoredLine {
  return { position: row.position, options: row.options, answer: row.answer, imageUrl: row.imageUrl, stimulus: row.stimulus, promptEn: row.promptEn, promptHi: row.promptHi };
}

/**
 * The saved questions as the lines the admin would type for them: what
 * "Edit all" puts into the box and "Download what is saved" writes. A
 * question whose data is damaged has no line and is left out.
 */
export function savedText(shape: HallShape, rows: readonly AdminHallRow[]): string {
  if (shape === "route") return routesText(rows.map(storedLine));
  if (shape === "dots") return gridsText(rows.map(storedLine));
  if (shape === "memory") return partsText(rows.map(storedLine));
  const rules = shapeModule(shape);
  return rows
    .flatMap((row) => {
      const line = row.stimulus ? rules.line(storedLine(row)) : null;
      return line === null ? [] : [line];
    })
    .join("\n");
}

/** A stored row as the drawings take a question. Null: its data is damaged and it cannot be drawn. */
export function asQuestion(row: AdminHallRow): HallQuestion | null {
  if (!row.stimulus) return null;
  return {
    id: row.id,
    tableIndex: 0,
    prompt: { en: row.promptEn, hi: row.promptHi },
    options: row.options,
    answer: row.answer,
    working: { en: "", hi: "" },
    topic: "",
    ...(row.imageUrl ? { image: row.imageUrl } : {}),
    stimulus: row.stimulus,
  };
}

/**
 * A sentence about the one line of a row's own editor, without the words
 * that say which line: "Line 1: only the digits ..." becomes "Only the
 * digits ...". In a box of one line they tell the admin nothing.
 */
export function withoutLine(message: string): string {
  const said = message.replace(/^(?:Line \d+|(?:Map|Grid|Part) \d+, line \d+): /, "");
  return said === message ? message : said.charAt(0).toUpperCase() + said.slice(1);
}
