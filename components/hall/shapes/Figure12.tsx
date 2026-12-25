import { figureOf } from "@/lib/hall/figures";

/**
 * The twelve figures of Table 2 of the Information Ordering Test, drawn
 * by their number: squares 1 to 4, circles 5 to 8, triangles (point up) 9
 * to 12; in each form small empty, big empty, small filled, big filled.
 *
 * They are drawn as SVG so that they stay sharp at any size, and the same
 * few lines draw them everywhere: in Table 2, as the test figure of a
 * question and among its five answer figures.
 */

/** The side of a big and of a small figure, as a share of the square it stands in. */
const BIG = 0.58;
const SMALL = 0.33;

const INK = "#111111";

/**
 * One figure as plain SVG shapes round a centre, for use inside a larger
 * drawing. `box` is the side of the square the figure stands in. A number
 * Table 2 has no figure for draws nothing.
 */
export function FigureShape({ n, cx, cy, box }: { n: number; cx: number; cy: number; box: number }): React.ReactElement | null {
  const figure = figureOf(n);
  if (!figure) return null;
  const side = box * (figure.size === "big" ? BIG : SMALL);
  const half = side / 2;
  // A small empty figure keeps a line that can be told from a filled one at a glance.
  const line = Math.max(1.25, box * 0.045);
  const paint = { fill: figure.fill === "filled" ? INK : "none", stroke: INK, strokeWidth: line };
  if (figure.form === "square") return <rect x={cx - half} y={cy - half} width={side} height={side} {...paint} />;
  if (figure.form === "circle") return <circle cx={cx} cy={cy} r={half} {...paint} />;
  // The point is at the top. The base is a little wider than the height, as in the hall's table.
  const reach = half * 1.12;
  return <polygon points={`${cx},${cy - half} ${cx + reach},${cy + half} ${cx - reach},${cy + half}`} strokeLinejoin="miter" {...paint} />;
}

/** In words, for a reader who cannot see the drawing. */
export function figureWords(n: number): string {
  const figure = figureOf(n);
  return figure ? `figure ${n} (${figure.size} ${figure.fill} ${figure.form})` : "no figure";
}

/** One figure of Table 2 as a small picture of its own. A number without a figure leaves an empty place of the same size. */
export function Figure12({ n, size = 44 }: { n: number; size?: number }): React.ReactElement {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" role="img" aria-label={figureWords(n)} className="inline-block shrink-0">
      <FigureShape n={n} cx={24} cy={24} box={48} />
    </svg>
  );
}
