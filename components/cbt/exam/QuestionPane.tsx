"use client";

import { RichText } from "@/components/cbt/RichText";
import { OPTION_LETTERS } from "@/lib/cbt/rules";
import { pick } from "@/lib/cbt/score";
import type { CbtQuestion, Lang } from "@/lib/cbt/types";

/**
 * One question: its text, its picture when it has one, and its four
 * options as real radio buttons. Each option's whole row is its label, so
 * a thumb does not have to find the small circle.
 *
 * Both languages came with the page, so "View in" changes the text with
 * no request. A language left blank shows the other one. The line height
 * is the same for both and generous, because Devanagari carries marks
 * above and below the line that a tight line cuts off.
 */
export function QuestionPane({
  question,
  lang,
  chosen,
  disabled,
  onChoose,
}: {
  question: CbtQuestion;
  lang: Lang;
  /** The option chosen so far (0 to 3), or null. */
  chosen: number | null;
  disabled: boolean;
  onChoose: (option: number) => void;
}) {
  return (
    <div className="px-3 pb-6 pt-4 text-[16px] leading-[1.7] text-[#111827] lg:px-6 lg:text-[17px]" lang={lang}>
      <p className="break-words">
        <RichText text={pick(lang, question.qEn, question.qHi)} />
      </p>

      {question.image && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={question.image} alt="Figure for this question" loading="lazy" decoding="async" className="mt-3 h-auto max-w-full" />
      )}

      {/* Keyed by the question, so the browser never carries one question's chosen circle over to the next.
          min-w-0: a fieldset by itself never gets narrower than its longest word, so one option with a long number or
          formula typed without a space would make the whole page wider than a phone. */}
      <fieldset key={question.id} className="mt-4 min-w-0 space-y-2.5">
        <legend className="sr-only">Options</legend>
        {OPTION_LETTERS.map((letter, i) => (
          <label
            key={letter}
            className={`flex min-h-[48px] cursor-pointer items-start gap-3 rounded-[4px] border px-3 py-2.5 has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-1 has-[:focus-visible]:outline-[#0d2a6b] ${
              chosen === i ? "border-rrb-banner bg-[#e8f1fb]" : "border-[#d3d9e1] bg-white hover:bg-[#f5f8fb]"
            }`}
          >
            <input
              type="radio"
              name={`option-${question.id}`}
              value={i}
              checked={chosen === i}
              disabled={disabled}
              onChange={() => onChoose(i)}
              className="mt-[5px] h-[18px] w-[18px] shrink-0 accent-rrb-banner lg:mt-[6px]"
            />
            <span className="shrink-0 font-bold">{letter}.</span>
            <span className="min-w-0 flex-1 break-words">
              <RichText text={pick(lang, question.optionsEn[i] ?? "", question.optionsHi[i] ?? "")} />
            </span>
          </label>
        ))}
      </fieldset>
    </div>
  );
}
