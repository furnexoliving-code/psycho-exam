/**
 * Table 2 of the Information Ordering Test: the twelve figures and their
 * numbers.
 *
 * The table is the same in the instructions and beside the questions, so it
 * lives here as data and is never a setting of a paper. Squares are 1 to 4,
 * circles 5 to 8, triangles (point up) 9 to 12; inside each form the order
 * is small empty, big empty, small filled, big filled. A figure's number is
 * also its value in the sums of the test.
 *
 * Relative imports only, and no server code: the test scripts compile this
 * file with plain tsc, and the drawings in the browser use it too.
 */

export type FigureForm = "square" | "circle" | "triangle";
export type FigureSize = "small" | "big";
export type FigureFill = "empty" | "filled";

/** One figure of Table 2. `n` is the number printed under it. */
export interface TableFigure {
  n: number;
  form: FigureForm;
  size: FigureSize;
  fill: FigureFill;
}

/** How many figures Table 2 holds. */
export const FIGURE_COUNT = 12;

/** Table 2 in the order it is printed: figure 1 first. */
export const FIGURES: readonly TableFigure[] = [
  { n: 1, form: "square", size: "small", fill: "empty" },
  { n: 2, form: "square", size: "big", fill: "empty" },
  { n: 3, form: "square", size: "small", fill: "filled" },
  { n: 4, form: "square", size: "big", fill: "filled" },
  { n: 5, form: "circle", size: "small", fill: "empty" },
  { n: 6, form: "circle", size: "big", fill: "empty" },
  { n: 7, form: "circle", size: "small", fill: "filled" },
  { n: 8, form: "circle", size: "big", fill: "filled" },
  { n: 9, form: "triangle", size: "small", fill: "empty" },
  { n: 10, form: "triangle", size: "big", fill: "empty" },
  { n: 11, form: "triangle", size: "small", fill: "filled" },
  { n: 12, form: "triangle", size: "big", fill: "filled" },
];

/** True for a whole number from 1 to 12: a number Table 2 has a figure for. */
export function isFigureNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= FIGURE_COUNT;
}

/** The figure with this number, or null when Table 2 has none (a total that has left 1 to 12). */
export function figureOf(n: number): TableFigure | null {
  return isFigureNumber(n) ? FIGURES[n - 1] : null;
}
