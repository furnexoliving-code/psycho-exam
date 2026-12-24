"use client";

import { useMemo, useState } from "react";
import { RichText } from "@/components/cbt/RichText";
import { CARD, CHIP, CHIP_ON, Pill, type Tone } from "@/components/student/ui";
import { OPTION_LETTERS } from "@/lib/cbt/rules";
import { isOption, pick, sectionName } from "@/lib/cbt/score";
import type { CbtAnswers, CbtKey, CbtQuestion, CbtSection, CbtShares, Lang } from "@/lib/cbt/types";

/**
 * The answer review under a result: every question of the paper with the
 * right option, the option the student chose, and the explanation. The
 * only part of the result that needs the browser: the student narrows the
 * list to the wrong, the unanswered or the right ones, and reads it in
 * English or in Hindi, without another trip to the server.
 *
 * A right and a wrong option are never told apart by colour alone: each
 * carries a mark and its words.
 */

type Status = "right" | "wrong" | "blank";
type Show = "all" | Status;

/** The words of the review in the language it is being read in. */
const WORDS = {
  en: {
    all: "All",
    wrong: "Wrong",
    blank: "Not answered",
    right: "Right",
    rightAnswer: "Right answer",
    yourAnswer: "Your answer",
    explanation: "Explanation",
    question: "Question",
    figure: "Figure for question",
    show: "Show",
    viewIn: "View in",
    none: "No questions in this list.",
    showing: (shown: number, total: number) => `Showing ${shown} of ${total} questions`,
    gotRight: (share: number) => `${share}% of students got this right`,
    sharesOf: (students: string) => `The share who got each question right is of the ${students} students counted on this test so far.`,
  },
  hi: {
    all: "सभी",
    wrong: "गलत",
    blank: "उत्तर नहीं दिया",
    right: "सही",
    rightAnswer: "सही उत्तर",
    yourAnswer: "आपका उत्तर",
    explanation: "व्याख्या",
    question: "प्रश्न",
    figure: "प्रश्न का चित्र",
    show: "दिखाएँ",
    viewIn: "भाषा",
    none: "इस सूची में कोई प्रश्न नहीं है।",
    showing: (shown: number, total: number) => `${total} में से ${shown} प्रश्न दिख रहे हैं`,
    gotRight: (share: number) => `${share}% विद्यार्थियों ने इसका सही उत्तर दिया`,
    sharesOf: (students: string) => `हर प्रश्न पर सही उत्तर देने वालों का प्रतिशत इस टेस्ट में अब तक गिने गए ${students} विद्यार्थियों में से है।`,
  },
} as const;

/** The filter chips in the order they are shown; the first shows everything. */
const FILTERS: { id: Show; emoji: string | null }[] = [
  { id: "all", emoji: null },
  { id: "wrong", emoji: "❌" },
  { id: "blank", emoji: "⏭️" },
  { id: "right", emoji: "✅" },
];

const STATUS: Record<Status, { emoji: string; tone: Tone }> = {
  right: { emoji: "✅", tone: "green" },
  wrong: { emoji: "❌", tone: "red" },
  blank: { emoji: "⏭️", tone: "gray" },
};

/** On a phone a chip is a thumb's target, so it grows to 44 px there. */
const THUMB = "max-md:!min-h-[44px]";

export function CbtReview({
  questions,
  answerKey,
  answers,
  sections,
  lang: firstLang,
  shares = null,
}: {
  questions: CbtQuestion[];
  answerKey: CbtKey;
  answers: CbtAnswers;
  sections: CbtSection[];
  /** The language the attempt was sat in: the review opens in it. */
  lang: Lang;
  /** How the test's students did on each question; null while too few have been counted. */
  shares?: CbtShares | null;
}) {
  const [show, setShow] = useState<Show>("all");
  const [lang, setLang] = useState<Lang>(firstLang);
  const t = WORDS[lang];

  // As the marking does: a question the key does not hold is not part of the paper, and an answer that is not 0 to 3 is no answer.
  const rows = useMemo(
    () =>
      questions.flatMap((q, i) => {
        const entry = answerKey[q.id];
        if (!entry) return [];
        const given = answers[q.id];
        const chosen = isOption(given) ? given : null;
        const status: Status = chosen === null ? "blank" : chosen === entry.answer ? "right" : "wrong";
        return [{ q, n: i + 1, entry, chosen, status }];
      }),
    [questions, answerKey, answers],
  );
  const count = (id: Show) => (id === "all" ? rows.length : rows.filter((r) => r.status === id).length);
  const shown = show === "all" ? rows : rows.filter((r) => r.status === show);

  return (
    <div lang={lang}>
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-wrap gap-2" role="group" aria-label={t.show}>
          {FILTERS.map((f) => {
            const on = show === f.id;
            return (
              <button key={f.id} type="button" aria-pressed={on} onClick={() => setShow(f.id)} className={`${on ? CHIP_ON : CHIP} ${THUMB}`}>
                {f.emoji && <span aria-hidden="true">{f.emoji}</span>}
                {t[f.id]}
                <span className={`tabular-nums ${on ? "text-white/75" : "text-gray-400"}`}>{count(f.id)}</span>
              </button>
            );
          })}
        </div>
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label={t.viewIn}>
          <span className="text-[12px] font-bold text-gray-500" aria-hidden="true">
            {t.viewIn}
          </span>
          <button type="button" lang="en" aria-pressed={lang === "en"} onClick={() => setLang("en")} className={`${lang === "en" ? CHIP_ON : CHIP} ${THUMB}`}>
            English
          </button>
          <button type="button" lang="hi" aria-pressed={lang === "hi"} onClick={() => setLang("hi")} className={`${lang === "hi" ? CHIP_ON : CHIP} ${THUMB}`}>
            हिन्दी
          </button>
        </div>
      </div>

      <p className="mt-3 text-[12.5px] text-gray-500" aria-live="polite">
        {t.showing(shown.length, rows.length)}
        {shares && <span className="block sm:ml-2 sm:inline">{t.sharesOf(shares.students.toLocaleString("en-IN"))}</span>}
      </p>

      {shown.length === 0 ? (
        <p className={`${CARD} mt-3 px-4 py-8 text-center text-[13.5px] text-gray-500`}>{t.none}</p>
      ) : (
        <ol className="mt-3 space-y-3">
          {shown.map(({ q, n, entry, chosen, status }) => {
            const section = [q.section ? sectionName(sections, q.section, lang) : "", entry.topic ?? ""].filter(Boolean).join(" · ");
            const explanation = pick(lang, entry.explainEn, entry.explainHi);
            const share = shares?.right[q.id];
            return (
              <li key={q.id} className={`${CARD} p-4 [overflow-wrap:anywhere] sm:p-5`}>
                <div className="flex items-start gap-2.5">
                  <span className="inline-flex h-7 min-w-[28px] shrink-0 items-center justify-center rounded-lg bg-brand-navy px-2 text-[12.5px] font-extrabold tabular-nums text-white">
                    <span className="sr-only">{t.question} </span>
                    {n}
                  </span>
                  {/* A long section name wraps in its own column, so the status stays on the first row. */}
                  <span className="min-w-0 flex-1 pt-1 text-[12px] font-semibold leading-snug text-gray-500">{section}</span>
                  <Pill tone={STATUS[status].tone} className="mt-0.5 shrink-0">
                    <span aria-hidden="true">{STATUS[status].emoji}</span> {t[status]}
                  </Pill>
                </div>
                <p className="mt-3 text-[15px] font-semibold leading-relaxed text-brand-ink">
                  <RichText text={pick(lang, q.qEn, q.qHi)} />
                </p>
                {q.image && (
                  // A plain picture: the question's own file, wherever the panel keeps it.
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={q.image} alt={`${t.figure} ${n}`} loading="lazy" decoding="async" className="mt-3 max-h-[360px] max-w-full rounded-lg border border-brand-line bg-white" />
                )}
                <ol className="mt-3 space-y-2">
                  {OPTION_LETTERS.map((letter, i) => {
                    const isRight = i === entry.answer;
                    const isChosen = i === chosen;
                    return (
                      <li
                        key={letter}
                        className={`flex gap-2.5 rounded-xl border px-3 py-2 text-[14px] leading-relaxed ${
                          isRight ? "border-emerald-300 bg-emerald-50" : isChosen ? "border-rose-300 bg-rose-50" : "border-brand-line bg-white"
                        }`}
                      >
                        <span className="font-bold text-gray-500">{letter}.</span>
                        <span className="min-w-0 flex-1 text-brand-ink">
                          <RichText text={pick(lang, q.optionsEn[i] ?? "", q.optionsHi[i] ?? "")} />
                          {isRight && (
                            <span className="block text-[12px] font-bold text-emerald-700 sm:ml-3 sm:inline">
                              <span aria-hidden="true">✓</span> {t.rightAnswer}
                              {isChosen && ` · ${t.yourAnswer}`}
                            </span>
                          )}
                          {isChosen && !isRight && (
                            <span className="block text-[12px] font-bold text-rose-700 sm:ml-3 sm:inline">
                              <span aria-hidden="true">✗</span> {t.yourAnswer}
                            </span>
                          )}
                        </span>
                      </li>
                    );
                  })}
                </ol>
                {share !== undefined && (
                  <p className="mt-3 flex items-center gap-2 text-[12.5px] font-semibold text-gray-600">
                    <span aria-hidden="true">📊</span>
                    <span>{t.gotRight(share)}</span>
                    <span className="h-1.5 w-20 overflow-hidden rounded-full bg-[#e8edf7]" aria-hidden="true">
                      <span className="block h-full rounded-full bg-emerald-500" style={{ width: `${Math.max(0, Math.min(100, share))}%` }} />
                    </span>
                  </p>
                )}
                {explanation.trim() && (
                  <p className="mt-3 rounded-xl bg-brand-mist px-3 py-2.5 text-[13.5px] leading-relaxed text-gray-700 ring-1 ring-brand-line">
                    <b className="text-brand-navy">{t.explanation}: </b>
                    <RichText text={explanation} />
                  </p>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
