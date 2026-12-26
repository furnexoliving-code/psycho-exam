import type { HallQuestion } from "@/lib/hall/paper";

const SERIF_STYLE = { fontFamily: "'Times New Roman', Times, serif" } as const;

/**
 * Section Controller, Test 5: the statement in two columns, English at the
 * left and Hindi at the right, in the serif letters of the hall. The two
 * radios Y and N follow it. On a narrow phone the Hindi stands under the
 * English.
 */
export function YesNoQuestion({ question }: { question: HallQuestion }): React.ReactElement {
  return (
    <div className="grid min-w-0 max-w-[830px] flex-1 grid-cols-1 gap-x-10 gap-y-2 text-[17px] leading-[1.3] text-[#111] sm:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] sm:text-[19px]" style={SERIF_STYLE}>
      {(["en", "hi"] as const).map((lang) => (
        <p key={lang} lang={lang} className="min-w-0 break-words">
          {question.prompt[lang]}
        </p>
      ))}
    </div>
  );
}
