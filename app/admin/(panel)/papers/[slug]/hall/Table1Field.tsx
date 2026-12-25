"use client";

import { useState } from "react";
import { OFFICIAL_TABLE1, type Table1 } from "@/lib/hall/types";
import { saveTable1 } from "../../hall-actions";
import { amberBox, hint, lead, plain, primary } from "./look";
import { Said } from "./Said";
import { useRun } from "./useRun";

const BOXES = ["A", "B", "C", "D"] as const;
const LEVELS = [0, 1, 2] as const;
type Typed = Record<(typeof BOXES)[number], [string, string, string]>;

/** A number as the paper prints it in Table 1: with its sign. */
function signed(n: number): string {
  return n > 0 ? `+${n}` : String(n);
}

function typedOf(table: Table1): Typed {
  return { A: [signed(table.A[0]), signed(table.A[1]), signed(table.A[2])], B: [signed(table.B[0]), signed(table.B[1]), signed(table.B[2])], C: [signed(table.C[0]), signed(table.C[1]), signed(table.C[2])], D: [signed(table.D[0]), signed(table.D[1]), signed(table.D[2])] };
}

/** What a box holds as a number; null while it is not a whole number from -9 to 9. */
function numberOf(text: string): number | null {
  const typed = text.trim();
  return /^[+-]?[0-9]$/.test(typed) ? Number(typed) : null;
}

/**
 * Table 1 of an Information Ordering paper: what each cross of the boxes A
 * to D adds to the figure, level by level. Twelve whole numbers.
 *
 * The answer of every question of the paper depends on it, so saving it
 * works all of them out again on the server. A table that would leave a
 * question without a right answer is not saved, and the questions are named.
 */
export function Table1Field({ slug, saved, questions }: { slug: string; saved: Table1 | undefined; questions: number }) {
  const [typed, setTyped] = useState<Typed>(() => typedOf(saved ?? OFFICIAL_TABLE1));
  const { busy, outcome, setOutcome, run } = useRun();

  const numbers = BOXES.map((box) => LEVELS.map((level) => numberOf(typed[box][level])));
  const complete = numbers.every((box) => box.every((n) => n !== null));
  const changed = !saved || BOXES.some((box, b) => LEVELS.some((level) => numbers[b][level] !== saved[box][level]));
  const sample = BOXES.every((box, b) => LEVELS.every((level) => numbers[b][level] === OFFICIAL_TABLE1[box][level]));

  const set = (box: (typeof BOXES)[number], level: number, value: string) => {
    setOutcome(null);
    setTyped((now) => {
      const next: Typed = { A: [...now.A], B: [...now.B], C: [...now.C], D: [...now.D] };
      next[box][level] = value;
      return next;
    });
  };

  const save = async () => {
    // Sent as plain numbers. The server tests the value once more before it makes anything of it.
    const table = Object.fromEntries(BOXES.map((box, b) => [box, numbers[b]]));
    await run(() => saveTable1(slug, table));
  };

  return (
    <div className="min-w-0">
      <h3 className="text-[13px] font-bold text-gray-900">Table 1 (Process box)</h3>
      <p className={lead}>
        What a cross adds to the number of the figure: one number for each box A to D at each of its three levels. A whole number from -9 to 9; type -2 to take two away.
      </p>

      {!saved && (
        <p className={`mt-3 ${amberBox}`}>Table 1 of this paper is not complete. The boxes below hold the sample paper&apos;s table: check them and press Save Table 1.</p>
      )}

      <div className="mt-3 overflow-x-auto">
        <table className="border-collapse text-[13px]">
          <thead>
            <tr>
              <th className="border border-gray-300 bg-gray-50 px-2 py-2 sm:px-3" />
              {BOXES.map((box) => (
                <th key={box} scope="col" className="border border-gray-300 bg-gray-50 px-2 py-2 text-center font-bold text-gray-900 sm:px-3">
                  {box}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {LEVELS.map((level) => (
              <tr key={level}>
                <th scope="row" className="whitespace-nowrap border border-gray-300 bg-gray-50 px-2 py-2 text-left font-semibold text-gray-800 sm:px-3">
                  Level-{level + 1}
                </th>
                {BOXES.map((box, b) => {
                  const bad = numbers[b][level] === null;
                  return (
                    <td key={box} className="border border-gray-300 px-1 py-1.5 sm:px-2">
                      <input
                        value={typed[box][level]}
                        onChange={(e) => set(box, level, e.target.value)}
                        onFocus={(e) => e.target.select()}
                        disabled={busy}
                        inputMode="text"
                        maxLength={3}
                        aria-label={`Box ${box}, Level-${level + 1}`}
                        aria-invalid={bad}
                        className={`w-[46px] rounded border px-1 py-1.5 text-center font-mono text-[14px] sm:w-[64px] sm:px-2 ${bad ? "border-red-500 bg-red-50 text-red-800" : "border-gray-400"}`}
                      />
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {!complete && (
        <p role="alert" className="mt-2 text-[12px] font-semibold text-red-700">
          Table 1 needs twelve whole numbers, each from -9 to 9. Check the boxes marked red.
        </p>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-3">
        <button type="button" onClick={save} disabled={!complete || busy || !changed} className={primary}>
          {busy ? "Saving…" : "Save Table 1"}
        </button>
        <button
          type="button"
          disabled={busy || sample}
          onClick={() => {
            setOutcome(null);
            setTyped(typedOf(OFFICIAL_TABLE1));
          }}
          className={plain}
        >
          Use the sample paper&apos;s table
        </button>
        {complete && changed && saved && <span className="text-[12px] font-semibold text-amber-800">Changed, not saved yet.</span>}
        {complete && !changed && !outcome && <span className="text-[12px] text-gray-500">This is the saved table{sample ? ", the same as the sample paper's" : ""}.</span>}
      </div>
      <span className={hint}>
        {questions === 0
          ? "The portal works out the answer of every question of this paper with this table."
          : `The portal works out the answer of every question with this table. When you save a changed table, the answers of all ${questions} question${questions === 1 ? "" : "s"} are worked out again. If a question would be left without a right answer, nothing is changed and the question is named.`}
      </span>
      <Said outcome={outcome} className="mt-3" />
    </div>
  );
}
