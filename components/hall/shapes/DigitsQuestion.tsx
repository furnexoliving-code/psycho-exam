import type { Stimulus } from "@/lib/hall/types";

const LETTERS = ["A", "B", "C", "D", "E"] as const;

/**
 * The hall sets the row in a bold italic serif with wide gaps, so that each digit stands by itself.
 * Every digit takes the same room: the font would otherwise pull some pairs together (two 1s, say), and
 * rows of the same number of digits would come out in different widths, with their radios out of line.
 */
const DIGITS_FONT = { fontFamily: "'Times New Roman', Times, serif", fontKerning: "none", fontVariantNumeric: "tabular-nums" } as const;

/**
 * Test 2: a table of two rows. The first holds the digits on ONE line,
 * which never breaks: a row that broke in two would be another question.
 * The second holds the five numbers of A to E.
 *
 * On a screen too narrow for the line the box scrolls sideways by itself,
 * so the digits keep their size and their order.
 *
 * `small` is for the worked examples of the instruction screen, which the
 * hall shows as small copies of a question: at full size the radios would
 * not fit beside the row there.
 */
export function DigitsQuestion({ stimulus, small = false }: { stimulus: Extract<Stimulus, { t: "digits" }>; small?: boolean }): React.ReactElement {
  const digits = small ? "text-[12px] leading-[16px]" : "text-[14.5px] leading-[19px]";
  const cell = small ? "px-[6px] py-[2px] text-[11.5px] leading-[17px]" : "px-[7px] py-[3px] text-[13px] leading-[20px]";
  const number = small ? "text-[10.5px]" : "text-[12px]";
  return (
    <div className="min-w-0 max-w-full overflow-x-auto">
      <table className="border-collapse border border-[#111] bg-white text-[#111]">
        <tbody>
          <tr>
            <td colSpan={5} className="border border-[#111] py-[4px] pl-[10px] pr-[7px]">
              {/* The space between the digits is drawn, not typed, so the row stays one word that cannot break. */}
              <span className={`block select-none whitespace-nowrap font-bold italic tracking-[0.36em] ${digits}`} style={DIGITS_FONT} aria-label={`The row of digits: ${stimulus.digits.split("").join(" ")}`}>
                {stimulus.digits}
              </span>
            </td>
          </tr>
          <tr>
            {LETTERS.map((letter, i) => (
              <td key={letter} className={`w-1/5 whitespace-nowrap border border-[#111] font-exam ${cell}`}>
                {letter}. <span className={`ml-px font-bold text-[#6b6b6b] ${number}`}>{stimulus.cells[i]}</span>
              </td>
            ))}
          </tr>
        </tbody>
      </table>
    </div>
  );
}
