import { FIGURES } from "@/lib/hall/figures";
import { OFFICIAL_TABLE1, type Table1 } from "@/lib/hall/types";
import { Figure12 } from "./Figure12";

const BOXES = ["A", "B", "C", "D"] as const;
const INK = "#111111";
const SERIF = "'Times New Roman', Times, serif";
const SERIF_STYLE = { fontFamily: SERIF } as const;

/** "+1", "-2", "0": a value of Table 1 as the hall prints it beside its place. */
function signed(value: number): string {
  if (typeof value !== "number" || !Number.isFinite(value)) return "?";
  return value > 0 ? `+${value}` : String(value);
}

/*
 * The measures of the drawing of Table 1, in its own units: the names of
 * the three levels at the left, then the four boxes, each with its values
 * at its right and an arrow to the next box. The boxes stand close enough
 * together that the whole table fits a phone without scrolling and can
 * still be read there.
 */
const LABELS_W = 58;
const BOX_W = 36;
const SLOT_H = 26;
const BOX_STEP = 98;
const TOP = 20;
const WIDTH = LABELS_W + 6 + BOX_STEP * 3 + BOX_W + 32;
const HEIGHT = TOP + SLOT_H * 3 + 6;

/**
 * Table 1 (the Process box) of one paper, in a frame with its title and
 * the two notes, as the hall shows it beside the questions. The values are
 * the paper's own: a paper without a table of its own has the hall's.
 */
export function Table1Drawing({ table1 }: { table1?: Table1 }): React.ReactElement {
  const table = table1 ?? OFFICIAL_TABLE1;
  const mid = TOP + (SLOT_H * 3) / 2;
  const words = BOXES.map((box) => `box ${box}: ${[0, 1, 2].map((level) => `level ${level + 1} ${signed(table[box]?.[level])}`).join(", ")}`).join("; ");
  return (
    <div className="border border-[#111] bg-white px-3 pb-3 pt-2 text-[#111] sm:px-5">
      <p className="text-center text-[16px] font-bold leading-snug" style={SERIF_STYLE}>
        <span className="italic">Process box</span> / <span lang="hi">प्रोसेस बॉक्स</span>
      </p>
      <div className="mt-1 overflow-x-auto">
        <svg width={WIDTH} height={HEIGHT} viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="img" aria-label={`Table 1, the Process box. ${words}.`} className="mx-auto block h-auto w-full min-w-[300px] max-w-[500px] select-none">
          {[0, 1, 2].map((level) => (
            <text key={level} x={LABELS_W} y={TOP + level * SLOT_H + 18} textAnchor="end" fontFamily={SERIF} fontSize={14} fontWeight={700} fill={INK}>
              Level- {level + 1}
            </text>
          ))}
          {BOXES.map((box, b) => {
            const x = LABELS_W + 6 + b * BOX_STEP;
            return (
              <g key={box}>
                <text x={x + BOX_W / 2} y={TOP - 6} textAnchor="middle" fontFamily={SERIF} fontSize={14} fontWeight={700} fill={INK}>
                  {box}
                </text>
                <rect x={x + 0.5} y={TOP + 0.5} width={BOX_W} height={SLOT_H * 3} fill="#ffffff" stroke={INK} strokeWidth={1} />
                {[0, 1, 2].map((level) => (
                  <g key={level}>
                    {level > 0 && <line x1={x} y1={TOP + level * SLOT_H + 0.5} x2={x + BOX_W} y2={TOP + level * SLOT_H + 0.5} stroke={INK} strokeWidth={1} />}
                    <text x={x + BOX_W / 2 + 0.5} y={TOP + level * SLOT_H + 18.5} textAnchor="middle" fontFamily={SERIF} fontSize={15} fill={INK}>
                      X
                    </text>
                    <text x={x + BOX_W + 7} y={TOP + level * SLOT_H + 18} fontFamily={SERIF} fontSize={14} fill={INK}>
                      {signed(table[box]?.[level])}
                    </text>
                  </g>
                ))}
                {b < 3 && (
                  <>
                    <line x1={x + BOX_W + 31} y1={mid} x2={x + BOX_STEP - 5} y2={mid} stroke={INK} strokeWidth={1.3} />
                    <polygon points={`${x + BOX_W + 50},${mid} ${x + BOX_W + 40},${mid - 4.5} ${x + BOX_W + 40},${mid + 4.5}`} fill={INK} />
                  </>
                )}
              </g>
            );
          })}
        </svg>
      </div>
      <p className="mt-2 text-[15px] leading-snug" style={SERIF_STYLE}>
        <span className="italic">Note :</span> The absence of X means no change to that aspect of the figure.
      </p>
      <p className="mt-1 text-[15px] leading-snug" lang="hi">
        टिप्पणी : गुणा का चिन्ह न होने का अर्थ है कि आकृति की दशा में कोई परिवर्तन नहीं होगा।
      </p>
    </div>
  );
}

/**
 * Table 2: the twelve figures with their numbers, under the title the
 * hall gives the table. Twelve in a row; on a narrow phone two rows of
 * six, so that no figure is drawn too small to tell big from small.
 */
export function Table2Drawing(): React.ReactElement {
  return (
    <div className="border border-[#111] bg-white text-[#111]">
      <p className="border-b border-[#111] px-2 py-1 text-center text-[15px] font-bold leading-snug" style={SERIF_STYLE}>
        Figures and their corresponding values table / <span lang="hi">आकृति तथा संबंधित मान तालिका</span>
      </p>
      {/* The dark ground shows through the gaps as the lines between the cells. */}
      <div className="grid grid-cols-6 gap-px bg-[#111] sm:grid-cols-12">
        {FIGURES.map((figure) => (
          <div key={figure.n} className="bg-white">
            <div className="flex h-[50px] items-center justify-center">
              <Figure12 n={figure.n} size={42} />
            </div>
            <p className="border-t border-[#111] px-[6px] text-[14px] leading-[20px]" style={SERIF_STYLE}>
              {figure.n}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Test 4, left pane: Table 1 drawn from this paper's own table, then Table 2, each under its name. */
export function OrderingReference({ table1 }: { table1?: Table1 }): React.ReactElement {
  return (
    <div className="max-w-[712px] text-[#111]">
      <p className="text-center text-[18px] font-bold leading-snug" style={SERIF_STYLE}>
        Table 1/<span lang="hi">तालिका 1</span>
      </p>
      <div className="mt-1.5">
        <Table1Drawing table1={table1} />
      </div>
      <p className="mt-4 text-center text-[18px] font-bold leading-snug" style={SERIF_STYLE}>
        Table 2/<span lang="hi">तालिका 2</span>
      </p>
      <div className="mt-1.5">
        <Table2Drawing />
      </div>
    </div>
  );
}
