/**
 * The two worked examples of the Intelligence Test, in the portal's own
 * drawing: a strip of five boxed figures numbered 1 to 5, like a question.
 *
 * They are made to fit the sentences the instructions say about them, and
 * they are not the hall's artwork. In the first, every figure is a V over
 * a short line with a dot between its arms, and in figure 2 the V stands
 * upside down. In the second, every figure holds two circles that touch
 * somewhere, and in figure 4 they stand apart.
 */

const INK = "#111111";
const CELL = 96;
const HEIGHT = 100;

/** The centre of the drawing inside figure i (0 to 4). The number is printed under it. */
function centre(i: number): { x: number; y: number } {
  return { x: i * CELL + CELL / 2, y: 44 };
}

/** Example 1: a V, a base line under it and a dot inside it. `upsideDown` turns the V only. */
function Vee({ i, upsideDown }: { i: number; upsideDown: boolean }): React.ReactElement {
  const { x, y } = centre(i);
  const open = y - 20; // the open end of an upright V
  const point = y + 14; // its point
  const tips = upsideDown ? { ends: point, tip: open } : { ends: open, tip: point };
  return (
    <g stroke={INK} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" fill="none">
      <polyline points={`${x - 19},${tips.ends} ${x},${tips.tip} ${x + 19},${tips.ends}`} />
      <line x1={x - 22} y1={y + 22} x2={x + 22} y2={y + 22} />
      <circle cx={x} cy={y - 3} r={2.6} fill={INK} stroke="none" />
    </g>
  );
}

/** Example 2: where the two circles of each figure stand, from the centre of the figure. In figure 4 a gap is left between them. */
const CIRCLES: readonly [{ dx: number; dy: number; r: number }, { dx: number; dy: number; r: number }][] = [
  [{ dx: -13, dy: 0, r: 13 }, { dx: 13, dy: 0, r: 13 }], // side by side
  [{ dx: 0, dy: -13, r: 9 }, { dx: 0, dy: 9, r: 13 }], // a small one on a big one
  [{ dx: -9.2, dy: -9.2, r: 13 }, { dx: 9.2, dy: 9.2, r: 13 }], // corner to corner
  [{ dx: -18, dy: -5, r: 11 }, { dx: 17, dy: 6, r: 11 }], // apart: these two do not touch
  [{ dx: -15, dy: 7, r: 9 }, { dx: 9, dy: -2, r: 16.6 }], // a small one beside a big one
];

function Circles({ i }: { i: number }): React.ReactElement {
  const { x, y } = centre(i);
  return (
    <g stroke={INK} strokeWidth={2.2} fill="none">
      {CIRCLES[i].map((circle, c) => (
        <circle key={c} cx={x + circle.dx} cy={y + circle.dy} r={circle.r} />
      ))}
    </g>
  );
}

const WORDS = {
  example1: "Example 1: five figures numbered 1 to 5. Each is a V over a short line. In figure 2 the V is upside down.",
  example2: "Example 2: five figures numbered 1 to 5. Each holds two circles. They touch in figures 1, 2, 3 and 5, and stand apart in figure 4.",
} as const;

export function StripExample({ name }: { name: "example1" | "example2" }): React.ReactElement {
  return (
    <svg width={362} height={75} viewBox={`0 0 ${CELL * 5 + 3} ${HEIGHT}`} role="img" aria-label={WORDS[name]} className="block h-auto max-w-full shrink-0 select-none">
      <g transform="translate(1.5 0)">
        <rect x={0} y={1.5} width={CELL * 5} height={HEIGHT - 3} fill="#ffffff" stroke={INK} strokeWidth={3} />
        {[1, 2, 3, 4].map((i) => (
          <line key={i} x1={i * CELL} y1={1.5} x2={i * CELL} y2={HEIGHT - 1.5} stroke={INK} strokeWidth={2.4} />
        ))}
        {[0, 1, 2, 3, 4].map((i) => (
          <g key={i}>
            {name === "example1" ? <Vee i={i} upsideDown={i === 1} /> : <Circles i={i} />}
            <text x={i * CELL + CELL / 2} y={HEIGHT - 9} textAnchor="middle" fontFamily="Arial, Helvetica, sans-serif" fontSize={10} fontWeight={700} fill={INK}>
              {i + 1}
            </text>
          </g>
        ))}
      </g>
    </svg>
  );
}
