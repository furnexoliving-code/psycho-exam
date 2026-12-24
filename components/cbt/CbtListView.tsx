import Link from "@/components/Link";
import { StudentHeader } from "@/components/StudentHeader";
import { PsychoBand } from "@/components/cbt/PsychoBand";
import { BlockTitle, BTN_GO, BTN_LINE, BTN_NAVY, CARD, EmptyState, LINK_GO, Meter, PAGE, PageBand, Pill, Stat, StatRow, WRAP, type Tone } from "@/components/student/ui";
import { brand } from "@/lib/fonts/brand";
import { formatDate } from "@/lib/format-time";
import { negativeLabel, pick } from "@/lib/cbt/score";
import type { CbtListItem, CbtListProps } from "@/lib/cbt/types";

/**
 * The list of CBT practice tests at /cbt: every published test on a card
 * of its own, under the group it belongs to, with the one thing to do next
 * on it (start, resume, practise again, or see the packages when it is a
 * paid test this student cannot open yet).
 *
 * Every number on the page is counted from the items handed in; the page
 * that loads them decides what is locked and what is running.
 */

/** A number as it is written: a true minus sign, not a hyphen, before one below zero. */
function written(value: number): string {
  return String(value).replace("-", "−");
}

/** A score as a share of the most it could be, to one decimal; null when there are no marks to win. */
function percentOf(score: number, maxScore: number): number | null {
  return maxScore > 0 ? Math.round((score / maxScore) * 1000) / 10 : null;
}

/** The colour of a share: green from 70%, amber from 40%, red under it. */
function toneOf(percent: number): Tone {
  return percent >= 70 ? "green" : percent >= 40 ? "amber" : "red";
}

/** The tests under each group label, the groups in the order their first test arrives. */
function grouped(items: CbtListItem[]): { name: string; items: CbtListItem[] }[] {
  const groups = new Map<string, CbtListItem[]>();
  for (const item of items) {
    const name = item.test.group.trim();
    const list = groups.get(name);
    if (list) list.push(item);
    else groups.set(name, [item]);
  }
  return [...groups].map(([name, list]) => ({ name, items: list }));
}

export function CbtListView({ student, items, heading, soon = [] }: CbtListProps) {
  const attempted = items.filter((i) => i.attempts > 0).length;
  const shares = items.map((i) => (i.best ? percentOf(i.best.score, i.best.maxScore) : null)).filter((p): p is number => p !== null);
  const bestShare = shares.length ? Math.max(...shares) : null;

  return (
    <div className={`${brand.variable} ${PAGE}`}>
      <StudentHeader name={student.name} photoUrl={student.photoUrl} active="cbt" />
      <PageBand
        emoji="📘"
        title={heading?.title ?? "ALP CBT-2 Practice"}
        hindi={heading ? heading.hindi : "ALP CBT-2 अभ्यास"}
        text={
          <>
            <p>Practice sets in English and Hindi on a screen like the real exam: question palette, Mark for Review, and marks cut for wrong answers.</p>
            <p className="mt-1 text-[13px] text-blue-200" lang="hi">
              अंग्रेज़ी और हिन्दी में अभ्यास सेट, असली परीक्षा जैसी स्क्रीन पर: प्रश्न पैलेट, Mark for Review, और गलत उत्तरों पर अंकों की कटौती।
            </p>
          </>
        }
      >
        {/* No tiles over an empty list: two zeros say nothing. */}
        {items.length > 0 &&
          (bestShare !== null ? (
            <StatRow count={3}>
              <Stat emoji="📚" value={items.length} label="Tests available" hindi="उपलब्ध टेस्ट" />
              <Stat emoji="✍️" value={attempted} label="Attempted by you" hindi="आपने दिए" tone="green" />
              <Stat emoji="🌟" value={`${written(bestShare)}%`} label="Your best score" hindi="आपका सर्वश्रेष्ठ" tone="amber" />
            </StatRow>
          ) : (
            // StatRow has no row of two: two across on a phone, and the width of a three-tile row from a tablet up.
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3">
              <Stat emoji="📚" value={items.length} label="Tests available" hindi="उपलब्ध टेस्ट" />
              <Stat emoji="✍️" value={attempted} label="Attempted by you" hindi="आपने दिए" tone="green" />
            </div>
          ))}
      </PageBand>

      <main className={`${WRAP} flex-1 py-6 sm:py-8`}>
        {items.length === 0 ? (
          <EmptyState
            emoji="📘"
            title="CBT-2 practice sets are being added"
            hindi="CBT-2 के अभ्यास सेट जोड़े जा रहे हैं"
            text={
              <>
                Please look in again soon. Till then, keep your psycho test practice going.
                <span className="mt-1 block text-[13px] text-gray-500" lang="hi">
                  कृपया जल्द ही दोबारा देखें। तब तक साइको टेस्ट का अभ्यास जारी रखें।
                </span>
              </>
            }
          >
            <Link href="/practice" className={BTN_NAVY}>
              Go to Practice <span aria-hidden="true">→</span>
            </Link>
          </EmptyState>
        ) : (
          <div className="space-y-8">
            {soon.length > 0 && (
              <p className="rounded-2xl border border-brand-line bg-brand-mist px-4 py-3 text-[13px] text-gray-700">
                <span aria-hidden="true">🗓️</span> <b className="text-brand-ink">Opening soon:</b>{" "}
                {soon.slice(0, 4).map((x, i) => (
                  <span key={`${x.name}:${x.opensAt}`}>
                    {i > 0 && " · "}
                    {x.name} <span className="text-gray-500">({new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }).format(new Date(x.opensAt))})</span>
                  </span>
                ))}
                {soon.length > 4 && ` · and ${soon.length - 4} more`}
              </p>
            )}
            {grouped(items).map((group) => (
              <section key={group.name}>
                <BlockTitle emoji="🗂️" title={group.name || "Practice tests"} hindi={group.name ? undefined : "अभ्यास टेस्ट"} count={group.items.length} />
                <ul className="mt-3 grid gap-4 md:grid-cols-2">
                  {group.items.map((item) => (
                    <TestCard key={item.test.id} item={item} />
                  ))}
                </ul>
              </section>
            ))}
          </div>
        )}

        <PsychoBand className="mt-8" />
      </main>
    </div>
  );
}

/** One test: what it is, what it costs in time and marks, how the student has done, and the one button. */
function TestCard({ item }: { item: CbtListItem }) {
  const { test, locked, open, attempts, best, students, offer } = item;
  const title = pick("en", test.titleEn, test.titleHi);
  const hindi = test.titleHi.trim();
  const neg = negativeLabel(test);
  const door = `/cbt/${encodeURIComponent(test.slug)}`;
  const share = best ? percentOf(best.score, best.maxScore) : null;

  return (
    <li className={`${CARD} flex flex-col p-4 transition hover:-translate-y-0.5 hover:shadow-lift sm:p-5`}>
      <div className="flex items-start justify-between gap-3">
        <h3 className="min-w-0 text-[16px] font-extrabold leading-snug text-brand-ink sm:text-[17px]">{title}</h3>
        {open && !locked && (
          <Pill tone="amber" className="mt-0.5 shrink-0">
            <span aria-hidden="true">⏳</span> In progress
          </Pill>
        )}
      </div>
      {hindi && hindi !== title.trim() && (
        <p className="mt-0.5 text-[13.5px] leading-snug text-gray-500" lang="hi">
          {hindi}
        </p>
      )}
      {(test.noteEn.trim() || test.noteHi.trim()) && (
        <p className="mt-2 text-[13px] leading-relaxed text-gray-600">
          {test.noteEn}
          {test.noteHi.trim() && test.noteHi.trim() !== test.noteEn.trim() && (
            <span className={`text-[12.5px] text-gray-500 ${test.noteEn.trim() ? "block" : ""}`} lang="hi">
              {test.noteHi}
            </span>
          )}
        </p>
      )}

      <div className="mt-3 flex flex-wrap gap-1.5">
        <Pill>
          {test.questionCount} {test.questionCount === 1 ? "question" : "questions"}
        </Pill>
        <Pill>{test.durationMin} min</Pill>
        <Pill tone="gray">{neg ? `+${test.marksRight} / −${neg}` : "No negative marking"}</Pill>
        {test.access === "free" ? (
          <Pill tone="green">
            <span aria-hidden="true">🆓</span> Free
          </Pill>
        ) : offer !== undefined ? (
          // By series: a paid test opens with a package that opens its section.
          <Pill tone={locked ? "amber" : "green"}>
            <span aria-hidden="true">{locked ? "🔒" : "✓"}</span> {locked ? "In a package" : "In your package"}
          </Pill>
        ) : (
          <Pill tone="amber">
            <span aria-hidden="true">🔒</span> With any package
          </Pill>
        )}
      </div>

      {students !== null && (
        <p className="mt-3 text-[12.5px] text-gray-500">
          <span aria-hidden="true">👥</span> {students.toLocaleString("en-IN")} {students === 1 ? "student has" : "students have"} taken this test
        </p>
      )}

      {best && (
        <div className="mt-3 rounded-xl bg-brand-mist px-3.5 py-2.5 ring-1 ring-brand-line">
          <div className="flex flex-wrap items-center justify-between gap-x-3">
            <div className="min-w-0">
              <p className="text-[10.5px] font-bold uppercase tracking-wide text-gray-500">
                Your best{" "}
                <span className="font-semibold normal-case tracking-normal" lang="hi">
                  · आपका सर्वश्रेष्ठ
                </span>{" "}
                <span className="font-semibold normal-case tracking-normal">· {formatDate(best.at)}</span>
              </p>
              <p className="mt-0.5 tabular-nums text-brand-ink">
                <span className="text-[21px] font-extrabold leading-none">{written(best.score)}</span>
                <span className="text-[13px] font-semibold text-gray-500"> / {best.maxScore}</span>
                {share !== null && <span className="ml-2 text-[13px] font-bold text-brand-royal">{written(share)}%</span>}
              </p>
            </div>
            <Link href={`${door}/result?a=${encodeURIComponent(best.attemptId)}`} className={`${LINK_GO} max-md:min-h-[44px]`}>
              See result <span aria-hidden="true">→</span>
            </Link>
          </div>
          {share !== null && <Meter percent={share} tone={toneOf(share)} className="mt-2" />}
        </div>
      )}

      {/* The button sits on the card's floor, so a row of cards lines its buttons up. */}
      <div className="mt-auto pt-4">
        {locked ? (
          <Link href={offer?.href ?? "/packages"} className={`${BTN_LINE} w-full`}>
            {offer ? `🔒 ${offer.name} · ${offer.price}` : "See packages"} <span aria-hidden="true">→</span>
          </Link>
        ) : open ? (
          <Link href={door} className={`${BTN_GO} w-full`}>
            Resume test <span aria-hidden="true">→</span>
          </Link>
        ) : attempts === 0 ? (
          <Link href={door} className={`${BTN_GO} w-full`}>
            Start practice <span aria-hidden="true">→</span>
          </Link>
        ) : (
          <Link href={door} className={`${BTN_NAVY} w-full`}>
            Practise again <span aria-hidden="true">→</span>
          </Link>
        )}
      </div>
    </li>
  );
}
