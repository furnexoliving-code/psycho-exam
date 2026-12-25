import type { HallQuestion } from "@/lib/hall/paper";

const LETTERS = ["A", "B", "C"] as const;
const SERIF_STYLE = { fontFamily: "'Times New Roman', Times, serif" } as const;

/**
 * Test 5: the statement and its three choices in two columns, English at
 * the left and Hindi at the right, in the serif letters of the hall. Each
 * column holds the statement, an empty line, and "A) ...", "B) ...",
 * "C) ...". On a narrow phone the Hindi column stands under the English.
 */
export function StatementQuestion({ question }: { question: HallQuestion }): React.ReactElement | null {
  const stimulus = question.stimulus;
  if (stimulus.t !== "statement") return null;
  return (
    <div className="grid min-w-0 max-w-[830px] flex-1 grid-cols-1 gap-x-10 gap-y-4 text-[17px] leading-[1.3] text-[#111] sm:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] sm:text-[19px]" style={SERIF_STYLE}>
      {(["en", "hi"] as const).map((lang) => (
        <div key={lang} lang={lang} className="min-w-0 break-words">
          <p>{question.prompt[lang]}</p>
          <div className="mt-[1.3em]">
            {LETTERS.map((letter, i) => (
              <p key={letter}>
                {letter}) {stimulus[lang][i]}
              </p>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
