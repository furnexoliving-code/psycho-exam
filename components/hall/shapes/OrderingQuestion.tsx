import type { Stimulus } from "@/lib/hall/types";
import { FigureShape, figureWords } from "./Figure12";

type OrderingStimulus = Extract<Stimulus, { t: "ordering" }>;

const BOXES = ["A", "B", "C", "D"] as const;
const INK = "#111111";
const SANS = "Arial, Helvetica, sans-serif";
const SERIF = "'Times New Roman', Times, serif";

/*
 * The measures of the drawing, in its own units. At scale 1 a unit is one
 * pixel, and the sizes are the hall's: a Process box 38 wide with three
 * places of 15, an answer row of five cells.
 */
const BOX_W = 38;
const SLOT_H = 15;
const BOX_H = SLOT_H * 3;
const BOX_STEP = 64; // from the left edge of one box to the next
const CELL_W = 43;
const ROW_H = 46;
const FIGURE_BOX = 36; // the square a test figure or an answer figure stands in

/** A solid arrow head with its point at (x, y), pointing right. */
function Head({ x, y }: { x: number; y: number }): React.ReactElement {
  return <polygon points={`${x},${y} ${x - 7},${y - 3.5} ${x - 7},${y + 3.5}`} fill={INK} />;
}

/** What the drawing shows, in words, for a reader who cannot see it. */
function inWords(stimulus: OrderingStimulus): string {
  const boxes = BOXES.map((box, b) => {
    const levels = [0, 1, 2].filter((level) => stimulus.marks[b * 3 + level] === "X").map((level) => level + 1);
    return `box ${box}: ${levels.length > 0 ? `X at level ${levels.join(" and ")}` : "no X"}`;
  });
  const answers = stimulus.row.map((n, i) => `${i + 1}: ${figureWords(n)}`);
  return `Test figure: ${figureWords(stimulus.figure)}. Process boxes, ${boxes.join("; ")}. Answer figures, ${answers.join("; ")}.`;
}

/**
 * Test 4: the test figure joined to box A, the four Process boxes with
 * their three places (empty or X) and the arrows between them, and the
 * line from box D down to the row of five answer figures with the numbers
 * 1 to 5 above them.
 *
 * `captions` adds the three names the hall prints over its first worked
 * example (Test figure, Process box, Answer Option). `scale` makes the
 * whole drawing larger; the instruction screen shows its examples larger
 * than the questions, as the hall does. On a narrow screen the drawing
 * shrinks to its column and stays sharp.
 */
export function OrderingQuestion({ stimulus, captions = false, scale = 1 }: { stimulus: OrderingStimulus; captions?: boolean; scale?: number }): React.ReactElement {
  // The captions need room: a little at the left for "Test figure", a line above the boxes, a line above the answers.
  const left = captions ? 16 : 0;
  const top = captions ? 31 : 17;
  const mid = top + BOX_H / 2;
  const turn = top + BOX_H + 14;
  const rowTop = turn + (captions ? 35 : 22);
  const rowMid = rowTop + ROW_H / 2;

  const figureX = left + 22;
  const firstBox = left + 66;
  const lastRight = firstBox + BOX_STEP * 3 + BOX_W;
  const far = lastRight + 20; // where the line from box D turns down
  const near = left + 48; // where it comes down to the answer row
  const rowLeft = left + 78;
  const rowW = CELL_W * 5;

  const width = far + 6;
  const height = rowTop + ROW_H + 2;

  return (
    <svg
      width={Math.round(width * scale)}
      height={Math.round(height * scale)}
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label={inWords(stimulus)}
      className="block h-auto max-w-full shrink-0 select-none"
    >
      {captions && (
        <g fontFamily={SERIF} fontSize={10} fontWeight={700} fill={INK} textAnchor="middle">
          <text x={figureX} y={10}>
            Test figure
          </text>
          <text x={figureX} y={23}>
            टेस्ट आकृति
          </text>
          <text x={firstBox + (BOX_STEP * 3 + BOX_W) / 2} y={10}>
            Process box / प्रोसेस बॉक्स
          </text>
          <text x={rowLeft + rowW / 2} y={rowTop - 17}>
            Answer Option / उत्तर विकल्प
          </text>
        </g>
      )}

      <FigureShape n={stimulus.figure} cx={figureX} cy={mid} box={FIGURE_BOX} />
      <line x1={near} y1={mid} x2={firstBox} y2={mid} stroke={INK} strokeWidth={1} />

      {BOXES.map((box, b) => {
        const x = firstBox + b * BOX_STEP;
        return (
          <g key={box}>
            <text x={x + BOX_W / 2} y={top - 5} textAnchor="middle" fontFamily={SANS} fontSize={12.5} fontWeight={700} fill={INK}>
              {box}
            </text>
            <rect x={x + 0.5} y={top + 0.5} width={BOX_W} height={BOX_H} fill="#ffffff" stroke={INK} strokeWidth={1} />
            <line x1={x} y1={top + SLOT_H + 0.5} x2={x + BOX_W} y2={top + SLOT_H + 0.5} stroke={INK} strokeWidth={1} />
            <line x1={x} y1={top + SLOT_H * 2 + 0.5} x2={x + BOX_W} y2={top + SLOT_H * 2 + 0.5} stroke={INK} strokeWidth={1} />
            {[0, 1, 2].map((level) =>
              stimulus.marks[b * 3 + level] === "X" ? (
                <text key={level} x={x + BOX_W / 2 + 0.5} y={top + level * SLOT_H + 12.5} textAnchor="middle" fontFamily={SERIF} fontSize={13.5} fill={INK}>
                  X
                </text>
              ) : null,
            )}
            {b < 3 && (
              <>
                <line x1={x + BOX_W + 1} y1={mid} x2={x + BOX_STEP} y2={mid} stroke={INK} strokeWidth={1} />
                <Head x={x + BOX_W + 17} y={mid} />
              </>
            )}
          </g>
        );
      })}

      {/* From box D: right, down under the boxes, back to the left, and down into the answer row. */}
      <polyline
        points={`${lastRight + 1},${mid} ${far + 0.5},${mid} ${far + 0.5},${turn + 0.5} ${near + 0.5},${turn + 0.5} ${near + 0.5},${rowMid} ${rowLeft - 6},${rowMid}`}
        fill="none"
        stroke={INK}
        strokeWidth={1}
      />
      <Head x={rowLeft} y={rowMid} />

      <rect x={rowLeft + 0.5} y={rowTop + 0.5} width={rowW} height={ROW_H} fill="#ffffff" stroke={INK} strokeWidth={1} />
      {stimulus.row.map((n, i) => {
        const x = rowLeft + i * CELL_W;
        return (
          <g key={i}>
            {i > 0 && <line x1={x + 0.5} y1={rowTop} x2={x + 0.5} y2={rowTop + ROW_H} stroke={INK} strokeWidth={1} />}
            <text x={x + CELL_W / 2} y={rowTop - 4} textAnchor="middle" fontFamily={SERIF} fontSize={10.5} fontWeight={700} fill={INK}>
              {i + 1}
            </text>
            <FigureShape n={n} cx={x + CELL_W / 2 + 0.5} cy={rowMid} box={FIGURE_BOX} />
          </g>
        );
      })}
    </svg>
  );
}
