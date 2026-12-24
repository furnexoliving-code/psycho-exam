"use client";

import { useMemo, useState } from "react";
import Link from "@/components/Link";
import { RichText } from "@/components/cbt/RichText";
import { Chip } from "@/components/admin/series/ui";
import type { ReviewQuestion } from "@/lib/cbt/review";
import { percent } from "@/lib/cbt/review-math";
import { OPTION_LETTERS } from "@/lib/cbt/rules";
import { pick, sectionName } from "@/lib/cbt/score";
import type { CbtSection, Lang } from "@/lib/cbt/types";

/**
 * Every question of the paper with how the students counted answered it,
 * in the order the reader asks for: the ones fewest got right first, the
 * ones most got wrong, the ones most left, or as the paper has them. A
 * question opens to its options, each with how many chose it.
 *
 * Right, wrong and left are never told apart by colour alone: each figure
 * carries its mark and its word.
 */

type Order = "tough" | "mistakes" | "left" | "paper";

const ORDERS: { id: Order; label: string; hint: string }[] = [
  { id: "tough", label: "Toughest first", hint: "The questions the fewest students got right" },
  { id: "mistakes", label: "Most mistakes", hint: "The questions the most students got wrong" },
  { id: "left", label: "Most left", hint: "The questions the most students did not answer" },
  { id: "paper", label: "Paper order", hint: "As the paper numbers them" },
];

/** As many as open at first; a long paper is not drawn whole until asked for. */
const FIRST = 30;

const chip = "rounded-full border px-3 py-1 text-[12px] font-bold transition";
const chipOn = `${chip} border-[#0d2a6b] bg-[#0d2a6b] text-white`;
const chipOff = `${chip} border-gray-300 bg-white text-gray-700 hover:border-[#0d2a6b] hover:text-[#0d2a6b]`;

export function ReviewQuestions({
  testId,
  questions,
  sections,
  students,
  topStudents,
}: {
  testId: string;
  questions: ReviewQuestion[];
  sections: CbtSection[];
  /** Students whose answers are counted. */
  students: number;
  /** How many of the best students were looked at; 0 when none were. */
  topStudents: number;
}) {
  const [order, setOrder] = useState<Order>("tough");
  const [lang, setLang] = useState<Lang>("en");
  const [all, setAll] = useState(false);

  const sorted = useMemo(() => {
    const list = [...questions];
    const f = (q: ReviewQuestion) => q.figures;
    if (order === "tough") list.sort((a, b) => f(a).rightPct - f(b).rightPct || f(b).wrongPct - f(a).wrongPct || a.n - b.n);
    else if (order === "mistakes") list.sort((a, b) => f(b).wrongPct - f(a).wrongPct || f(a).rightPct - f(b).rightPct || a.n - b.n);
    else if (order === "left") list.sort((a, b) => f(b).skippedPct - f(a).skippedPct || f(a).rightPct - f(b).rightPct || a.n - b.n);
    else list.sort((a, b) => a.n - b.n);
    return list;
  }, [questions, order]);
  const shown = all ? sorted : sorted.slice(0, FIRST);

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Order of the questions">
          {ORDERS.map((o) => (
            <button key={o.id} type="button" title={o.hint} aria-pressed={order === o.id} onClick={() => setOrder(o.id)} className={order === o.id ? chipOn : chipOff}>
              {o.label}
            </button>
          ))}
        </div>
        <div className="ml-auto flex items-center gap-1.5" role="group" aria-label="Language of the questions">
          <button type="button" aria-pressed={lang === "en"} onClick={() => setLang("en")} className={lang === "en" ? chipOn : chipOff}>
            English
          </button>
          <button type="button" lang="hi" aria-pressed={lang === "hi"} onClick={() => setLang("hi")} className={lang === "hi" ? chipOn : chipOff}>
            हिन्दी
          </button>
        </div>
      </div>

      <ol className="mt-3 space-y-2">
        {shown.map((q) => {
          const text = pick(lang, q.qEn, q.qHi).replace(/\s+/g, " ").trim() || "(no question text)";
          const f = q.figures;
          const of = Math.max(students, f.answered);
          return (
            <li key={q.id} className="rounded-xl border border-gray-200 bg-white shadow-sm">
              <details className="group">
                <summary className="flex cursor-pointer list-none flex-wrap items-center gap-x-3 gap-y-1.5 px-3 py-2.5 [&::-webkit-details-marker]:hidden">
                  <span className="inline-flex h-7 min-w-[30px] shrink-0 items-center justify-center rounded-lg bg-[#0d2a6b] px-1.5 text-[12px] font-extrabold tabular-nums text-white">
                    <span className="sr-only">Question </span>
                    {q.n}
                  </span>
                  {q.topic && <Chip tone="navy">{q.topic}</Chip>}
                  {q.doubt && <Chip tone="amber">⚠ Check the answer</Chip>}
                  <span className="min-w-0 flex-1 basis-[220px] truncate text-[13px] text-gray-900" lang={lang === "hi" && q.qHi.trim() ? "hi" : undefined}>
                    {text}
                  </span>
                  <span className="flex shrink-0 items-center gap-3">
                    <Shares rightPct={f.rightPct} wrongPct={f.wrongPct} skippedPct={f.skippedPct} />
                    <Bar right={f.right} wrong={f.wrong} skipped={f.skipped} />
                    <span className="text-[11px] text-gray-400 transition group-open:rotate-180" aria-hidden="true">
                      ▼
                    </span>
                  </span>
                </summary>

                <div className="border-t border-gray-100 px-3 py-3 sm:px-4" lang={lang === "hi" && q.qHi.trim() ? "hi" : undefined}>
                  <p className="flex flex-wrap items-center gap-2 text-[11.5px] text-gray-500">
                    {q.section && <span className="font-semibold">{sectionName(sections, q.section, "en")}</span>}
                    <span>
                      {f.answered.toLocaleString("en-IN")} of {of.toLocaleString("en-IN")} students answered it
                    </span>
                  </p>
                  <p className="mt-2 text-[14px] font-semibold leading-relaxed text-gray-900 [overflow-wrap:anywhere]">
                    <RichText text={pick(lang, q.qEn, q.qHi)} />
                  </p>
                  {q.image && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={q.image} alt={`Figure of question ${q.n}`} loading="lazy" className="mt-2 max-h-56 max-w-full rounded border border-gray-200 bg-white" />
                  )}
                  <ol className="mt-3 space-y-1.5">
                    {OPTION_LETTERS.map((letter, i) => {
                      const isKey = i === q.answer;
                      const chose = q.picks[i];
                      const share = percent(chose, of);
                      return (
                        <li key={letter} className={`rounded-lg border px-3 py-2 ${isKey ? "border-green-300 bg-green-50" : "border-gray-200 bg-white"}`}>
                          <div className="flex items-baseline gap-2 text-[13px]">
                            <span className="font-bold text-gray-600">{letter}.</span>
                            <span className="min-w-0 flex-1 text-gray-900 [overflow-wrap:anywhere]">
                              <RichText text={pick(lang, q.optionsEn[i] ?? "", q.optionsHi[i] ?? "")} />
                              {isKey && <span className="ml-2 whitespace-nowrap text-[11.5px] font-bold text-green-700">✓ Right answer</span>}
                            </span>
                            <span className="shrink-0 whitespace-nowrap text-[12px] tabular-nums text-gray-700">
                              <b>{share}%</b> <span className="text-gray-500">({chose.toLocaleString("en-IN")})</span>
                            </span>
                          </div>
                          <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-gray-100" aria-hidden="true">
                            <div className={`h-full rounded-full ${isKey ? "bg-green-600" : "bg-rose-400"}`} style={{ width: `${Math.min(100, share)}%` }} />
                          </div>
                        </li>
                      );
                    })}
                  </ol>
                  <p className="mt-2 text-[12px] text-gray-600">
                    Left unanswered: <b className="tabular-nums">{f.skippedPct}%</b> ({f.skipped.toLocaleString("en-IN")}).
                    {q.top && topStudents > 0 && (
                      <>
                        {" "}
                        The best {topStudents.toLocaleString("en-IN")} students chose: {OPTION_LETTERS.map((letter, i) => `${letter} ${q.top?.[i] ?? 0}`).join(" · ")}.
                      </>
                    )}
                  </p>
                  <p className="mt-2">
                    <Link href={`/admin/cbt/${testId}?edit=${q.id}#question-form`} className="text-[12.5px] font-semibold text-[#0d2a6b] hover:underline">
                      ✏️ Open question {q.n} in the editor →
                    </Link>
                  </p>
                </div>
              </details>
            </li>
          );
        })}
      </ol>

      {!all && sorted.length > FIRST && (
        <p className="mt-3">
          <button type="button" onClick={() => setAll(true)} className={chipOff}>
            Show all {sorted.length} questions
          </button>
        </p>
      )}
    </div>
  );
}

/** The three shares in words and marks. */
export function Shares({ rightPct, wrongPct, skippedPct }: { rightPct: number; wrongPct: number; skippedPct: number }) {
  return (
    <span className="whitespace-nowrap text-[12px] tabular-nums">
      <span className="font-bold text-green-700" title="Got it right">
        ✓ {rightPct}%
      </span>
      <span className="text-gray-300">{" · "}</span>
      <span className="font-semibold text-rose-700" title="Got it wrong">
        ✗ {wrongPct}%
      </span>
      <span className="text-gray-300">{" · "}</span>
      <span className="text-gray-500" title="Left it unanswered">
        – {skippedPct}%
      </span>
    </span>
  );
}

/** Right, wrong and left as parts of one bar. Drawn from the counts, so the parts always fill it. */
export function Bar({ right, wrong, skipped, wide = false }: { right: number; wrong: number; skipped: number; wide?: boolean }) {
  const of = right + wrong + skipped;
  if (of <= 0) return <span className={`inline-block h-2 rounded-full bg-gray-100 ${wide ? "w-full" : "w-24"}`} aria-hidden="true" />;
  return (
    <span className={`inline-flex h-2 gap-px overflow-hidden rounded-full bg-gray-100 ${wide ? "w-full" : "w-24"}`} aria-hidden="true">
      {right > 0 && <span className="bg-green-600" style={{ width: `${(right / of) * 100}%` }} />}
      {wrong > 0 && <span className="bg-rose-500" style={{ width: `${(wrong / of) * 100}%` }} />}
      {skipped > 0 && <span className="bg-gray-300" style={{ width: `${(skipped / of) * 100}%` }} />}
    </span>
  );
}
