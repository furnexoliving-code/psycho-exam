import Link from "@/components/Link";
import { StudentHeader } from "@/components/StudentHeader";
import { BTN_GO, BlockTitle, CARD, CHIP, EmptyState, PAGE, PageBand, Pill, Stat, WRAP } from "@/components/student/ui";
import type { HallLists } from "@/lib/hall/lists";
import { opensOn } from "@/lib/series/student";
import { PaperCard, TPill, testEmoji } from "./parts";

/**
 * The practice page of a student whose test series is of another exam than
 * ALP (Station Master): the tests of that exam in the hall's order, and
 * under each the papers the series holds, with the student's own result on
 * each. ALP's practice page (components/student/PracticeView.tsx) is another
 * component and is not touched by this one.
 */
export function HallPracticeView({ profile, lists }: { profile: { full_name: string; photoUrl: string | null }; lists: HallLists }) {
  const { exam, tests } = lists;
  const sat = tests.reduce((n, t) => n + t.sat, 0);
  const withPapers = tests.filter((t) => t.papers.length > 0);

  return (
    <div className={PAGE}>
      <StudentHeader name={profile.full_name || "Candidate"} photoUrl={profile.photoUrl} active="practice" />
      <PageBand
        emoji="🎯"
        eyebrow={`${exam.name} · ${exam.hindi}`}
        title="Practice"
        hindi="अभ्यास"
        text={
          <p>
            The {tests.length} tests of the {exam.short} aptitude test, in the order the hall gives them. Sit a paper as often as it allows; every sitting is kept with its result.
            <span className="mt-0.5 block text-blue-200" lang="hi">
              परीक्षा के {tests.length} परीक्षण उसी क्रम में, जिस क्रम में वे हॉल में होते हैं।
            </span>
          </p>
        }
        action={
          <div className="grid grid-cols-2 gap-2 sm:w-72 sm:gap-3">
            <Stat emoji="📄" value={lists.count} label={`paper${lists.count === 1 ? "" : "s"}`} />
            <Stat emoji="✅" value={sat} label="attempted" tone="green" />
          </div>
        }
      />

      <main className={`${WRAP} flex-1 py-5 sm:py-6`}>
        {lists.offer && (
          <div className="mb-4 flex flex-wrap items-center gap-3 rounded-2xl border border-amber-200 bg-[#fffbf2] px-4 py-3 shadow-soft">
            <p className="min-w-0 flex-1 text-[13.5px] font-semibold text-brand-ink">
              <span aria-hidden="true">🔒</span> The locked papers open with {lists.offer.name} ({lists.offer.price}).
              <span className="ml-1 font-medium text-gray-600" lang="hi">
                ताले वाले पेपर इस पैकेज से खुलते हैं।
              </span>
            </p>
            <Link href={lists.offer.href} className={BTN_GO}>
              See the package
            </Link>
          </div>
        )}

        {lists.count === 0 ? (
          <EmptyState emoji="🗂️" title="Papers are being added" hindi="पेपर जोड़े जा रहे हैं" text={`The papers of ${exam.name} will show here as soon as they are placed in this test series.`} />
        ) : (
          <>
            <nav className="mb-4 flex flex-wrap gap-1.5" aria-label="Jump to a test">
              {withPapers.map(({ test, papers }) => (
                <a key={test.key} href={`#test-${test.order}`} className={`${CHIP} max-md:min-h-[44px]`}>
                  <span aria-hidden="true">{testEmoji(test)}</span> Test {test.order} · {test.title} <span className="font-semibold text-gray-400">{papers.length}</span>
                </a>
              ))}
            </nav>

            <div className="space-y-5">
              {tests.map(({ test, papers, bestT }) => (
                <section key={test.key} id={`test-${test.order}`} className={`${CARD} scroll-mt-4 p-4 sm:p-5`} aria-labelledby={`test-${test.order}-title`}>
                  <BlockTitle
                    id={`test-${test.order}-title`}
                    emoji={testEmoji(test)}
                    title={`Test ${test.order} · ${test.title}`}
                    hindi={test.hindi}
                    count={papers.length}
                    right={!test.scored ? <Pill tone="gray">Not marked</Pill> : bestT !== null ? <span className="flex items-center gap-1.5 text-[12px] font-bold text-gray-600">Your best <TPill t={bestT} /></span> : undefined}
                  />
                  {!test.scored && (
                    <p className="mt-2 text-[12.5px] text-gray-600">
                      This test has no right or wrong answers, so it is not marked. Your answers are saved with each sitting.
                      <span className="ml-1" lang="hi">
                        इस परीक्षण में सही या गलत उत्तर नहीं होते, इसलिए इसमें अंक नहीं दिए जाते।
                      </span>
                    </p>
                  )}
                  {papers.length === 0 ? (
                    <p className="mt-3 rounded-xl bg-brand-mist px-3 py-3 text-[13px] text-gray-600">
                      No paper of this test yet. <span lang="hi">इस परीक्षण का पेपर अभी नहीं है।</span>
                    </p>
                  ) : (
                    <ul className="mt-3 grid gap-3 md:grid-cols-2 lg:grid-cols-1 lg:gap-2">
                      {papers.map((p, i) => (
                        <PaperCard key={p.id} paper={p} scored={test.scored} n={i + 1} />
                      ))}
                    </ul>
                  )}
                </section>
              ))}
            </div>
          </>
        )}

        {lists.soon.length > 0 && (
          <section className={`${CARD} mt-5 p-4 sm:p-5`}>
            <BlockTitle emoji="🗓️" title="Opening soon" hindi="जल्द खुलेंगे" count={lists.soon.length} />
            <ul className="mt-3 divide-y divide-brand-line text-[13.5px]">
              {lists.soon.map((s) => (
                <li key={`${s.name}-${s.opensAt}`} className="flex flex-wrap items-center justify-between gap-2 py-2">
                  <span className="font-bold text-brand-ink">{s.name}</span>
                  <span className="text-gray-600">opens {opensOn(s.opensAt)}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        <p className="mt-6 text-center text-[13px] font-semibold text-brand-navy">
          <span aria-hidden="true">💪</span> Keep going, one paper at a time.{" "}
          <span className="font-medium text-gray-500" lang="hi">
            एक-एक पेपर करके आगे बढ़ते रहें।
          </span>
        </p>
      </main>
    </div>
  );
}
