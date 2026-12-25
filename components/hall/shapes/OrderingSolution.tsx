import type { Solution } from "@/lib/hall/inserts";
import { Figure12 } from "./Figure12";

const INK = "#111111";

/** A short arrow that points right, level with the middle of the boxes. */
function Arrow(): React.ReactElement {
  return (
    <svg width={22} height={10} viewBox="0 0 22 10" aria-hidden="true" className="shrink-0">
      <line x1={0} y1={5} x2={15} y2={5} stroke={INK} strokeWidth={1.2} />
      <polygon points="22,5 14,1.2 14,8.8" fill={INK} />
    </svg>
  );
}

/** The words the hall writes under the figure a value is read from, and under the figure the result stands for. */
function FromTable(): React.ReactElement {
  return (
    <p className="mt-1 text-center text-[11px] leading-[1.35] text-[#333]">
      (From Table 2)
      <br />
      <span lang="hi">तालिका 2 से</span>
    </p>
  );
}

/**
 * Test 4, instructions: a worked example solved step by step, as the hall
 * draws it. At the left the test figure and its value from Table 2; then
 * the boxes A to D with the sum of each level that has an X, and a short
 * stroke where a level has none; at the right the result and the figure of
 * Table 2 it stands for. Under the drawing, the sentence the hall ends
 * every solved example with.
 *
 * The parts stand in one row and fold onto a second row on a narrow phone,
 * each box still behind its arrow, so nothing is drawn too small to read.
 */
export function OrderingSolution({ solution }: { solution: Solution }): React.ReactElement {
  return (
    <div className="text-[#111]">
      <div className="flex flex-wrap items-start gap-x-2 gap-y-4">
        <div className="shrink-0">
          <div className="h-[20px]" />
          <div className="flex h-[90px] items-center gap-1.5">
            <Figure12 n={solution.figure} size={34} />
            <Arrow />
            <span className="text-[15px] font-bold">{solution.figure}</span>
          </div>
          <FromTable />
        </div>

        {solution.boxes.map((box) => (
          <div key={box.box} className="flex shrink-0 gap-2">
            <div className="pt-[20px]">
              <div className="flex h-[90px] items-center">
                <Arrow />
              </div>
            </div>
            <div>
              <p className="h-[20px] text-center text-[13px] font-bold leading-[18px]">{box.box}</p>
              <div className="w-[88px] border border-[#111] bg-white">
                {box.levels.map((sum, level) => (
                  <div key={level} className={`relative flex h-[29px] items-center justify-center whitespace-nowrap text-[13px] ${level > 0 ? "border-t border-[#111]" : ""}`}>
                    {sum ?? (
                      <>
                        <span className="block h-px w-4 bg-[#111]" aria-hidden="true" />
                        <span className="sr-only">no X</span>
                      </>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        ))}

        <div className="shrink-0">
          <div className="h-[20px]" />
          <div className="flex h-[90px] items-center gap-1.5">
            <Arrow />
            <span className="text-[15px] font-bold">{solution.result}</span>
            <Arrow />
            <Figure12 n={solution.result} size={34} />
          </div>
          <FromTable />
        </div>
      </div>

      <p className="mt-3 text-[15px]">{solution.closing.en}</p>
      <p className="text-[15px]" lang="hi">
        {solution.closing.hi}
      </p>
    </div>
  );
}
