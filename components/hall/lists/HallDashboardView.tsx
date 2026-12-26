import Link from "@/components/Link";
import { NoticeBoard } from "@/components/dashboard/NoticeBoard";
import { StudentHeader } from "@/components/StudentHeader";
import { BTN_GO, BTN_LINE, BlockTitle, CARD, EmptyState, LINK_GO, PAGE, PageBand, Pill, Stat, StatRow, WRAP } from "@/components/student/ui";
import { formatDayMonth } from "@/lib/format-time";
import type { HallLists, HallMocks } from "@/lib/hall/lists";
import { HallMockContinue, HallMocksBlock } from "./HallMockBlocks";
import type { Notice } from "@/lib/notices";
import { NotMarked, TPill, testEmoji } from "./parts";

/**
 * The dashboard of a student whose test series is of another exam than ALP
 * (Station Master): the notices, the tests of the exam with what the
 * student has done on each, the next paper to sit, and the latest results.
 * ALP's dashboard is another component and is not touched by this one.
 */
export function HallDashboardView({ profile, lists, notices, mocks }: { profile: { full_name: string; photoUrl: string | null }; lists: HallLists; notices: Notice[]; mocks?: HallMocks }) {
  const { exam, tests } = lists;
  const sat = tests.reduce((n, t) => n + t.sat, 0);
  const practised = tests.filter((t) => t.sat > 0).length;
  // The next paper: the first one, in the hall's order, that may be sat and has not been.
  const next = tests.flatMap((t) => t.papers.map((p) => ({ p, test: t.test }))).find(({ p }) => p.sat === 0 && !p.locked && !p.allowance?.exhausted) ?? null;
  const latest = lists.attempts.slice(0, 5);
  const first = (profile.full_name || "Candidate").trim().split(/\s+/)[0];

  return (
    <div className={PAGE}>
      <StudentHeader name={profile.full_name || "Candidate"} photoUrl={profile.photoUrl} active="dashboard" />
      <PageBand
        emoji="👋"
        eyebrow={`${exam.name} · ${exam.hindi}`}
        title={`Welcome, ${first}`}
        text={
          <p>
            Your practice for the {exam.short} aptitude test: {tests.length} tests, sat one paper at a time.
            <span className="mt-0.5 block text-blue-200" lang="hi">
              {exam.hindi} की तैयारी: एक-एक पेपर करके।
            </span>
          </p>
        }
        action={
          next ? (
            <Link href={`/test/${next.p.slug}`} className={BTN_GO}>
              <span aria-hidden="true">▶</span> Start: {next.p.name}
            </Link>
          ) : (
            <Link href="/practice" className={BTN_GO}>
              <span aria-hidden="true">🎯</span> Go to practice
            </Link>
          )
        }
      >
        <StatRow count={3}>
          <Stat emoji="📄" value={lists.count} label="papers" hindi="पेपर" />
          <Stat emoji="✅" value={sat} of={lists.count} label="papers attempted" hindi="दिए गए" tone="green" />
          <Stat emoji="🧩" value={practised} of={tests.length} label="tests practised" hindi="परीक्षण" tone="violet" />
        </StatRow>
      </PageBand>

      <main className={`${WRAP} flex-1 py-5 sm:py-6`}>
        <NoticeBoard notices={notices} />
        {mocks && <HallMockContinue mocks={mocks} />}

        {lists.count === 0 ? (
          <EmptyState emoji="🗂️" title="Papers are being added" hindi="पेपर जोड़े जा रहे हैं" text={`The papers of ${exam.name} will show here as soon as they are placed in this test series.`} />
        ) : (
          <section aria-labelledby="hall-tests">
            <BlockTitle id="hall-tests" emoji="🧩" title="Your tests" hindi="आपके परीक्षण" right={<Link href="/practice" className={LINK_GO}>All papers →</Link>} />
            <ul className="mt-3 grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-5">
              {tests.map(({ test, papers, sat: done, bestT }) => (
                <li key={test.key}>
                  <Link href={`/practice#test-${test.order}`} className={`${CARD} flex h-full flex-col gap-2 p-3.5 transition hover:-translate-y-0.5 hover:shadow-lift sm:p-4`}>
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-mist text-[20px] ring-1 ring-brand-line" aria-hidden="true">
                      {testEmoji(test)}
                    </span>
                    <span className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-brand-royal">Test {test.order}</span>
                    <span className="text-[15px] font-extrabold leading-snug text-brand-ink">{test.title}</span>
                    <span className="text-[12px] leading-snug text-gray-500" lang="hi">
                      {test.hindi}
                    </span>
                    <span className="mt-auto flex flex-wrap items-center gap-1.5 pt-1 text-[12px] font-semibold text-gray-600">
                      {done} of {papers.length} done
                      {!test.scored ? <NotMarked /> : bestT !== null ? <TPill t={bestT} /> : null}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        {lists.offer && (
          <div className="mt-5 flex flex-wrap items-center gap-3 rounded-2xl border border-amber-200 bg-[#fffbf2] px-4 py-3 shadow-soft">
            <p className="min-w-0 flex-1 text-[13.5px] font-semibold text-brand-ink">
              <span aria-hidden="true">🔒</span> The locked papers open with {lists.offer.name} ({lists.offer.price}).
              <span className="ml-1 font-medium text-gray-600" lang="hi">
                ताले वाले पेपर इस पैकेज से खुलते हैं।
              </span>
            </p>
            <Link href={lists.offer.href} className={BTN_LINE}>
              See the package
            </Link>
          </div>
        )}

        {mocks && <HallMocksBlock mocks={mocks} />}

        <section className="mt-6" aria-labelledby="hall-latest">
          <BlockTitle id="hall-latest" emoji="📊" title="Latest results" hindi="हाल के परिणाम" right={latest.length > 0 ? <Link href="/results" className={LINK_GO}>All results →</Link> : undefined} />
          {latest.length === 0 ? (
            <p className={`${CARD} mt-3 px-4 py-4 text-[13.5px] text-gray-600`}>
              No paper sat yet. Your results show here after the first one. <span lang="hi">पहला पेपर देने के बाद परिणाम यहाँ दिखेंगे।</span>
            </p>
          ) : (
            <ul className={`${CARD} mt-3 divide-y divide-brand-line`}>
              {latest.map((a) => (
                <li key={a.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3">
                  <div className="min-w-0 flex-1 basis-56">
                    <div className="truncate text-[14px] font-bold text-brand-ink">{a.name}</div>
                    <div className="text-[12px] text-gray-500">
                      {a.test ? `Test ${a.test.order} · ${a.test.title} · ` : ""}
                      {formatDayMonth(a.at)}
                    </div>
                  </div>
                  {a.test?.scored === false ? (
                    <NotMarked />
                  ) : (
                    <>
                      <Pill tone="green" className="tabular-nums">
                        {a.marks} / {a.total}
                      </Pill>
                      {a.t !== null && <TPill t={a.t} />}
                    </>
                  )}
                  <Link href={`/test/${a.slug}/result`} className={LINK_GO}>
                    Result →
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
    </div>
  );
}
