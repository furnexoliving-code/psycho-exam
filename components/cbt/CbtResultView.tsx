import type { ReactNode } from "react";
import Link from "@/components/Link";
import { StudentHeader } from "@/components/StudentHeader";
import { CbtReview } from "@/components/cbt/CbtReview";
import { PsychoBand } from "@/components/cbt/PsychoBand";
import { BlockTitle, BTN_LINE, BTN_NAVY, CARD, Meter, PAGE, PageBand, Pill, Stat, WRAP, type Tone } from "@/components/student/ui";
import { brand } from "@/lib/fonts/brand";
import { formatDateTime } from "@/lib/format-time";
import { topicMarks } from "@/lib/cbt/review-math";
import { pick, sectionName, spent } from "@/lib/cbt/score";
import type { CbtResultProps, CbtSectionMark } from "@/lib/cbt/types";

/**
 * The result of one attempt at a CBT practice test: the score first, then
 * where the marks went, how each section did, and every question with its
 * right answer. All of it is drawn from the marks the server made; nothing
 * is marked again here.
 *
 * The line under the score praises or encourages by the share of marks
 * won. It never says what the score means for the real exam: a practice
 * set has no cut-off.
 */

/** A number as it is written: a true minus sign, not a hyphen, before one below zero. */
function written(value: number): string {
  return String(value).replace("-", "−");
}

/** A part as a share of the whole, to one decimal; null when the whole is nothing. */
function shareOf(part: number, whole: number): number | null {
  return whole > 0 ? Math.round((part / whole) * 1000) / 10 : null;
}

/** The colour of a share: green from 70%, amber from 40%, red under it. */
function toneOf(share: number): Tone {
  return share >= 70 ? "green" : share >= 40 ? "amber" : "red";
}

/** The line under the score, by the share of marks won. Encouragement only: no promise in any of them. */
function cheerFor(share: number): { emoji: string; en: string; hi: string } {
  if (share >= 70) return { emoji: "🎉", en: "Excellent work!", hi: "बहुत बढ़िया!" };
  if (share >= 40) return { emoji: "👍", en: "Good going. Fix the weak spots below.", hi: "अच्छा चल रहा है। नीचे दी गई कमज़ोर जगहों को सुधारें।" };
  return { emoji: "💪", en: "Every attempt makes the next one better.", hi: "हर प्रयास अगले प्रयास को बेहतर बनाता है।" };
}

/** How a section went, said only once enough of it was attempted for the share to mean something. */
function sectionVerdict(mark: CbtSectionMark, accuracy: number | null): { tone: Tone; emoji: string | null; label: string } {
  if (accuracy === null || mark.right + mark.wrong < 3) return { tone: "gray", emoji: null, label: "Not enough attempted" };
  if (accuracy >= 70) return { tone: "green", emoji: "💪", label: "Strong" };
  if (accuracy >= 40) return { tone: "amber", emoji: "🙂", label: "Getting there" };
  return { tone: "red", emoji: "⚠️", label: "Needs work" };
}

function Verdict({ verdict }: { verdict: ReturnType<typeof sectionVerdict> }) {
  return (
    <Pill tone={verdict.tone}>
      {verdict.emoji && <span aria-hidden="true">{verdict.emoji}</span>}
      {verdict.label}
    </Pill>
  );
}

export function CbtResultView({ student, test, questions, answerKey, attempt, marks, standing, standingNote, shares = null }: CbtResultProps) {
  const title = pick("en", test.titleEn, test.titleHi);
  const hindi = test.titleHi.trim() !== title.trim() ? test.titleHi.trim() : "";
  const door = `/cbt/${encodeURIComponent(test.slug)}`;
  const share = shareOf(marks.score, marks.maxScore);
  const cheer = cheerFor(share ?? 0);
  const accuracy = shareOf(marks.right, marks.right + marks.wrong);
  // What the wrong answers cost: each one takes the test's part of a mark.
  const lost = test.negNum > 0 && test.negDen > 0 ? (marks.wrong * test.negNum) / test.negDen : 0;
  // "1 h 12 min" may break between the hours and the minutes on a narrow tile, never inside either.
  const time = attempt.secondsUsed === null ? "—" : spent(attempt.secondsUsed).replace(/(\d) /g, "$1\u00a0");

  const sections = marks.sections.map((mark) => {
    const en = sectionName(test.sections, mark.key, "en");
    const hi = sectionName(test.sections, mark.key, "hi");
    const accuracyOf = shareOf(mark.right, mark.right + mark.wrong);
    return { mark, en, hi: hi.trim() !== en.trim() ? hi : "", accuracy: accuracyOf, verdict: sectionVerdict(mark, accuracyOf), max: mark.total * test.marksRight };
  });

  // The student's own answers by topic, the weakest topic first: where to work next. One topic alone is the whole paper again, and says nothing.
  const topics = topicMarks(questions, answerKey, attempt.answers)
    .map((mark) => ({ mark, accuracy: shareOf(mark.right, mark.right + mark.wrong), won: shareOf(mark.right, mark.total) ?? 0 }))
    .sort((a, b) => a.won - b.won || b.mark.total - a.mark.total);

  return (
    <div className={`${brand.variable} ${PAGE}`}>
      <StudentHeader name={student.name} photoUrl={student.photoUrl} active="cbt" />
      <PageBand
        emoji="📊"
        eyebrow={attempt.submittedAt ? `Your result · ${formatDateTime(attempt.submittedAt)}` : "Your result"}
        title={title}
        // A test's title is a long one: its Hindi goes on a line of its own under it, not beside it.
        text={
          hindi && (
            <p className="text-[15px] font-medium leading-snug text-blue-200 sm:text-[17px]" lang="hi">
              {hindi}
            </p>
          )
        }
      >
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between lg:gap-8">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-6">
            <div className="rounded-2xl bg-white/10 px-5 py-4 ring-1 ring-white/20">
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-blue-200">
                Your score{" "}
                <span className="font-semibold normal-case tracking-normal" lang="hi">
                  · आपके अंक
                </span>
              </p>
              <p className="mt-1.5 flex flex-wrap items-baseline gap-x-2 gap-y-1 tabular-nums">
                <span className="text-[46px] font-extrabold leading-none tracking-tight text-white sm:text-[54px]">{written(marks.score)}</span>
                <span className="text-[20px] font-bold text-blue-200">/ {marks.maxScore}</span>
                {share !== null && <span className="ml-1 rounded-full bg-gradient-to-b from-brand-gold to-brand-flame px-2.5 py-0.5 text-[14px] font-extrabold text-brand-ink">{written(share)}%</span>}
              </p>
            </div>
            <div className="min-w-0">
              <p className="text-[18px] font-extrabold leading-snug text-white sm:text-[20px]">
                <span className="mr-1.5" aria-hidden="true">
                  {cheer.emoji}
                </span>
                {cheer.en}
              </p>
              <p className="mt-0.5 text-[14px] leading-snug text-blue-200" lang="hi">
                {cheer.hi}
              </p>
              {attempt.late && (
                <p className="mt-2">
                  <Pill tone="amber">
                    <span aria-hidden="true">⏰</span> Submitted after time
                  </Pill>
                </p>
              )}
              {/* The page writes the note in the language the attempt was sat in. */}
              {!standing && standingNote && (
                <p className="mt-2 max-w-md text-[12.5px] leading-relaxed text-blue-200" lang={attempt.lang}>
                  {standingNote}
                </p>
              )}
            </div>
          </div>
          {standing && (
            <div className="grid grid-cols-2 gap-2 sm:gap-3 lg:w-[380px] lg:shrink-0">
              <Stat
                emoji="🏅"
                value={
                  <>
                    {standing.rank} <span className="text-[12px] font-semibold text-gray-400">of {standing.outOf}</span>
                  </>
                }
                label="Rank"
                hindi="रैंक"
                tone="amber"
              />
              <Stat emoji="📈" value={standing.percentile} label="Percentile" hindi="पर्सेंटाइल" tone="violet" />
            </div>
          )}
        </div>

        {/* Not StatRow: six across is too narrow for a percentage or a time until the screen is wide, so three across holds up to there. */}
        <div className="mt-4 grid grid-cols-3 gap-2 sm:gap-3 lg:grid-cols-6">
          <Stat emoji="✅" value={marks.right} label="Right" hindi="सही" tone="green" />
          <Stat emoji="❌" value={marks.wrong} label="Wrong" hindi="गलत" tone="red" />
          <Stat emoji="⏭️" value={marks.blank} label="Not answered" hindi="उत्तर नहीं दिया" tone="gray" />
          <Stat emoji="🎯" value={accuracy === null ? "—" : `${accuracy}%`} label="Accuracy" hindi="सटीकता" />
          <Stat emoji="⏱️" value={<Small>{time}</Small>} label="Time taken" hindi="लगा समय" tone="teal" />
          <Stat emoji="➖" value={lost.toFixed(2)} label="Marks lost to wrong answers" hindi="गलत उत्तरों पर कटे अंक" tone="amber" />
        </div>
      </PageBand>

      <main className={`${WRAP} flex-1 space-y-8 py-6 sm:py-8`}>
        {sections.length > 1 && (
          <section aria-labelledby="cbt-sections">
            <BlockTitle id="cbt-sections" emoji="🧩" title="Section by section" hindi="खंडवार परिणाम" />

            {/* A phone has no room for seven columns: each section is a card of label and value pairs there. */}
            <ul className="mt-3 space-y-3 md:hidden">
              {sections.map(({ mark, en, hi, accuracy: acc, verdict, max }) => (
                <li key={mark.key} className={`${CARD} p-4`}>
                  <div className="flex items-start justify-between gap-3">
                    <p className="min-w-0 leading-snug">
                      <span className="block text-[14.5px] font-extrabold text-brand-ink">{en}</span>
                      {hi && (
                        <span className="block text-[12.5px] text-gray-500" lang="hi">
                          {hi}
                        </span>
                      )}
                    </p>
                    <Verdict verdict={verdict} />
                  </div>
                  <dl className="mt-3 grid grid-cols-4 gap-2 text-center">
                    <Pair label="Right" value={mark.right} ink="text-emerald-700" />
                    <Pair label="Wrong" value={mark.wrong} ink="text-rose-700" />
                    <Pair label="Not answered" value={mark.blank} ink="text-gray-700" />
                    <Pair
                      label="Score"
                      value={
                        <>
                          {written(mark.score)}
                          <span className="text-[11px] font-semibold text-gray-500"> / {max}</span>
                        </>
                      }
                      ink="text-brand-royal"
                    />
                  </dl>
                  <div className="mt-3 flex items-center gap-3">
                    <span className="text-[11px] font-bold uppercase tracking-wide text-gray-500">Accuracy</span>
                    <Meter percent={acc ?? 0} tone={acc === null ? "gray" : toneOf(acc)} className="flex-1" />
                    <span className="text-[13px] font-extrabold tabular-nums text-brand-ink">{acc === null ? "—" : `${acc}%`}</span>
                  </div>
                </li>
              ))}
            </ul>

            <div className={`${CARD} mt-3 hidden overflow-hidden md:block`}>
              <table className="w-full text-left text-[13.5px]">
                <thead className="bg-brand-mist text-[11px] font-bold uppercase tracking-wide text-gray-600">
                  <tr>
                    <th scope="col" className="px-5 py-3">
                      Section
                    </th>
                    <th scope="col" className="px-3 py-3 text-center">
                      Right
                    </th>
                    <th scope="col" className="px-3 py-3 text-center">
                      Wrong
                    </th>
                    <th scope="col" className="px-3 py-3 text-center">
                      Not answered
                    </th>
                    <th scope="col" className="px-3 py-3 text-center">
                      Score
                    </th>
                    <th scope="col" className="w-[24%] px-3 py-3">
                      Accuracy
                    </th>
                    <th scope="col" className="px-5 py-3">
                      <span className="sr-only">How it went</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-brand-line">
                  {sections.map(({ mark, en, hi, accuracy: acc, verdict, max }) => (
                    <tr key={mark.key}>
                      <th scope="row" className="px-5 py-3 font-normal leading-snug">
                        <span className="block text-[14px] font-extrabold text-brand-ink">{en}</span>
                        {hi && (
                          <span className="block text-[12.5px] text-gray-500" lang="hi">
                            {hi}
                          </span>
                        )}
                      </th>
                      <td className="px-3 py-3 text-center text-[15px] font-extrabold tabular-nums text-emerald-700">{mark.right}</td>
                      <td className="px-3 py-3 text-center text-[15px] font-extrabold tabular-nums text-rose-700">{mark.wrong}</td>
                      <td className="px-3 py-3 text-center text-[15px] font-extrabold tabular-nums text-gray-700">{mark.blank}</td>
                      <td className="whitespace-nowrap px-3 py-3 text-center tabular-nums">
                        <span className="text-[15px] font-extrabold text-brand-royal">{written(mark.score)}</span>
                        <span className="text-[12px] font-semibold text-gray-500"> / {max}</span>
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex items-center gap-3">
                          <Meter percent={acc ?? 0} tone={acc === null ? "gray" : toneOf(acc)} className="flex-1" />
                          <span className="w-[52px] text-right text-[13px] font-extrabold tabular-nums text-brand-ink">{acc === null ? "—" : `${acc}%`}</span>
                        </div>
                      </td>
                      <td className="px-5 py-3 text-right">
                        <Verdict verdict={verdict} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {topics.length > 1 && (
          <section aria-labelledby="cbt-topics">
            <BlockTitle id="cbt-topics" emoji="🎯" title="Topic by topic" hindi="टॉपिक के अनुसार" />
            <p className="mt-1.5 text-[12.5px] leading-relaxed text-gray-500">
              Your weakest topic comes first: that is where practice pays most.{" "}
              <span lang="hi">सबसे कमज़ोर टॉपिक सबसे ऊपर है: अभ्यास वहीं से शुरू करें।</span>
            </p>
            <ul className="mt-3 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {topics.map(({ mark, accuracy: acc, won }) => (
                <li key={mark.topic} className={`${CARD} p-3.5`}>
                  <div className="flex items-start justify-between gap-2">
                    <p className="min-w-0 text-[14px] font-extrabold leading-snug text-brand-ink [overflow-wrap:anywhere]">{mark.topic}</p>
                    <span className="shrink-0 whitespace-nowrap text-[13px] font-extrabold tabular-nums text-brand-royal">
                      {mark.right}
                      <span className="text-[11px] font-semibold text-gray-500"> / {mark.total}</span>
                    </span>
                  </div>
                  <div className="mt-2 flex items-center gap-2.5">
                    <Meter percent={won} tone={toneOf(won)} className="flex-1" />
                    <span className="w-[42px] text-right text-[12.5px] font-extrabold tabular-nums text-brand-ink">{Math.round(won)}%</span>
                  </div>
                  <p className="mt-2 flex flex-wrap gap-x-3 gap-y-0.5 text-[12px] font-semibold tabular-nums">
                    <span className="text-emerald-700">
                      <span aria-hidden="true">✓</span> {mark.right} right
                    </span>
                    <span className="text-rose-700">
                      <span aria-hidden="true">✗</span> {mark.wrong} wrong
                    </span>
                    <span className="text-gray-500">{mark.blank} not answered</span>
                    {acc !== null && mark.right + mark.wrong >= 3 && <span className="text-gray-500">accuracy {acc}%</span>}
                  </p>
                </li>
              ))}
            </ul>
          </section>
        )}

        <PsychoBand />

        <div className="flex flex-col gap-2 sm:flex-row">
          <Link href={door} className={BTN_NAVY}>
            Practise again <span aria-hidden="true">→</span>
          </Link>
          <Link href="/cbt" className={BTN_LINE}>
            All CBT-2 tests
          </Link>
        </div>

        <section aria-labelledby="cbt-review">
          <BlockTitle id="cbt-review" emoji="📝" title="Answer review" hindi="उत्तरों की समीक्षा" />
          <div className="mt-3">
            <CbtReview questions={questions} answerKey={answerKey} answers={attempt.answers} sections={test.sections} lang={attempt.lang} shares={shares} />
          </div>
        </section>
      </main>
    </div>
  );
}

/** A value too long for a tile's big figures (a time), set smaller so it stays in one piece. */
function Small({ children }: { children: ReactNode }) {
  return <span className="text-[15px] leading-tight sm:text-[20px]">{children}</span>;
}

/** One label and its value on a section's phone card. The label comes first for a screen reader; the value is drawn above it. */
function Pair({ label, value, ink }: { label: string; value: ReactNode; ink: string }) {
  return (
    <div className="flex flex-col-reverse justify-end gap-1 rounded-lg bg-brand-mist px-1 py-2 ring-1 ring-brand-line">
      <dt className="text-[9.5px] font-bold uppercase leading-tight tracking-wide text-gray-500">{label}</dt>
      <dd className={`text-[16px] font-extrabold leading-none tabular-nums ${ink}`}>{value}</dd>
    </div>
  );
}
