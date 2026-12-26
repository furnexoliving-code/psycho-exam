import Link from "@/components/Link";
import { StudentHeader } from "@/components/StudentHeader";
import { BTN_GO, BTN_LINE, BTN_NAVY, CARD, EmptyState, LINK_GO, PAGE, PageBand, Pill, Stat, WRAP } from "@/components/student/ui";
import { formatDateTime, formatDayMonth } from "@/lib/format-time";
import type { HallListMock, HallMocks } from "@/lib/hall/lists";
import { opensOn } from "@/lib/series/student";
import type { MockResult } from "@/lib/wt/mock";

/** A scorecard's verdict as a small label: a mark and a word, never colour alone. */
export function VerdictPill({ result }: { result: MockResult }) {
  if (result.qualified === true) return <Pill tone="green">✓ Qualified</Pill>;
  if (result.qualified === false) return <Pill tone="red">✗ Not qualified</Pill>;
  return <Pill tone="amber">⏳ Pending</Pill>;
}

/**
 * The Full Mocks page of a student whose test series is of another exam
 * than ALP (Station Master): the mocks the series holds, each with what it
 * comes to, what the student has done on it, and the way in. ALP's page
 * speaks of ALP's mock (five batteries, a score out of 30) and is another
 * component, not touched by this one.
 */
export function HallMocksView({ profile, mocks }: { profile: { full_name: string; photoUrl: string | null }; mocks: HallMocks }) {
  const { exam, rows, sitting } = mocks;
  const done = rows.filter((r) => r.used > 0).length;
  const tests = exam.tests.length;
  const marked = exam.tests.filter((t) => t.scored).length;

  return (
    <div className={PAGE}>
      <StudentHeader name={profile.full_name || "Candidate"} photoUrl={profile.photoUrl} active="mocks" />
      <PageBand
        emoji="🏁"
        eyebrow={`${exam.name} · ${exam.hindi}`}
        title="Full Mock Tests"
        hindi="पूर्ण मॉक टेस्ट"
        text={
          <p>
            All {tests} tests of the {exam.short} aptitude test in one sitting, in the hall&apos;s order, with a short break between them and one scorecard at the end.
            <span className="mt-0.5 block text-blue-200" lang="hi">
              सभी {tests} परीक्षण एक ही बैठक में, हॉल के क्रम में; अंत में एक स्कोरकार्ड।
            </span>
          </p>
        }
        action={
          <div className="grid grid-cols-2 gap-2 sm:w-72 sm:gap-3">
            <Stat emoji="🗂️" value={rows.length} label={`mock${rows.length === 1 ? "" : "s"}`} />
            <Stat emoji="✅" value={done} label="completed" tone="green" />
          </div>
        }
      />

      <main className={`${WRAP} flex-1 py-5 sm:py-6`}>
        {sitting && (
          <div className="mb-4 flex flex-wrap items-center gap-3 rounded-2xl border border-brand-royal/30 bg-[#e9effd] px-4 py-3 shadow-soft">
            <p className="min-w-0 flex-1 text-[13.5px] font-semibold text-brand-ink">
              <span aria-hidden="true">⏱️</span> You are in the middle of {sitting.mock.name}: Test {sitting.step + 1} of {sitting.papers.length}.
              <span className="ml-1 font-medium text-gray-600" lang="hi">
                आपका मॉक चल रहा है।
              </span>
            </p>
            <Link href={`/mock/${sitting.mock.slug}`} className={BTN_GO}>
              Continue ▶
            </Link>
          </div>
        )}
        {mocks.offer && (
          <div className="mb-4 flex flex-wrap items-center gap-3 rounded-2xl border border-amber-200 bg-[#fffbf2] px-4 py-3 shadow-soft">
            <p className="min-w-0 flex-1 text-[13.5px] font-semibold text-brand-ink">
              <span aria-hidden="true">🔒</span> The locked Full Mocks open with {mocks.offer.name} ({mocks.offer.price}).
              <span className="ml-1 font-medium text-gray-600" lang="hi">
                ताले वाले फुल मॉक इस पैकेज से खुलते हैं।
              </span>
            </p>
            <Link href={mocks.offer.href} className={BTN_LINE}>
              See the package
            </Link>
          </div>
        )}

        {rows.length === 0 ? (
          <EmptyState emoji="🗓️" title="No Full Mock here yet" hindi="अभी कोई फुल मॉक नहीं है" text="Full Mocks of this test series will show here when the institute opens them. Until then, practise the tests one paper at a time.">
            <Link href="/practice" className={BTN_GO}>
              Go to practice
            </Link>
          </EmptyState>
        ) : (
          <ul className="grid gap-3 md:grid-cols-2">
            {rows.map((r) => (
              <MockCard key={r.mock.id} row={r} tests={tests} />
            ))}
          </ul>
        )}

        {mocks.soon.length > 0 && (
          <p className="mt-4 rounded-2xl border border-brand-line bg-brand-mist px-4 py-3 text-[13px] text-gray-700">
            <span aria-hidden="true">🗓️</span> <b className="text-brand-ink">Opening soon:</b>{" "}
            {mocks.soon.slice(0, 4).map((x, i) => (
              <span key={`${x.name}:${x.opensAt}`}>
                {i > 0 && " · "}
                {x.name} <span className="text-gray-500">({opensOn(x.opensAt)})</span>
              </span>
            ))}
          </p>
        )}

        <p className={`${CARD} mt-5 px-4 py-3 text-[12.5px] leading-relaxed text-gray-600`}>
          The scorecard shows the T-score of each of the {marked} marked tests. A T-score places you against everyone who has sat the same paper, so it shows only once enough students have sat it.
          <span className="ml-1" lang="hi">
            स्कोरकार्ड में हर अंक वाले परीक्षण का टी-स्कोर दिखता है।
          </span>
        </p>
      </main>
    </div>
  );
}

function MockCard({ row: r, tests }: { row: HallListMock; tests: number }) {
  const m = r.mock;
  const spent = m.maxAttempts !== null && r.used >= m.maxAttempts;
  return (
    <li className={`${CARD} flex flex-col gap-2.5 p-4`}>
      <div className="flex flex-wrap items-start gap-x-2 gap-y-1">
        <h2 className="min-w-0 flex-1 text-[16px] font-extrabold leading-snug text-brand-ink">{m.name}</h2>
        {r.inProgress && <Pill tone="navy">⏱️ In progress</Pill>}
        {r.free && <Pill tone="green">Free</Pill>}
        {r.fresh && <Pill tone="amber">New</Pill>}
        {r.status === "scheduled" && <Pill tone="violet">Upcoming</Pill>}
        {r.status === "closed" && <Pill tone="gray">Closed</Pill>}
      </div>
      <p className="text-[13px] text-gray-600">
        {tests} tests{r.size ? ` · ${r.size.questions} questions · about ${r.size.minutes} min` : ""}
        {m.maxAttempts !== null ? ` · ${r.used} of ${m.maxAttempts} attempts used` : r.used > 0 ? ` · sat ${r.used} time${r.used === 1 ? "" : "s"}` : ""}
      </p>
      {r.status === "scheduled" && m.opensAt && <p className="text-[12.5px] font-semibold text-violet-700">Opens {formatDateTime(m.opensAt)}</p>}
      {r.latest && (
        <p className="flex flex-wrap items-center gap-2 rounded-xl bg-brand-mist px-3 py-2 text-[13px] text-gray-700">
          <span className="font-semibold text-gray-600">Last result · {formatDayMonth(r.latest.submittedAt)}</span>
          <VerdictPill result={r.latest} />
          {r.latest.composite !== null && (
            <Pill tone="navy" className="tabular-nums">
              T {r.latest.composite.toFixed(1)}
            </Pill>
          )}
        </p>
      )}
      <div className="mt-auto flex flex-wrap items-center gap-2 pt-1">
        {r.inProgress ? (
          <Link href={`/mock/${m.slug}`} className={`${BTN_GO} flex-1`}>
            Continue ▶
          </Link>
        ) : r.locked ? (
          <Link href={r.offer?.href ?? "/packages"} className={`${BTN_LINE} flex-1`} title="This Full Mock opens with a package">
            <span aria-hidden="true">🔒</span> {r.offer ? `${r.offer.name} · ${r.offer.price}` : "In a package"}
          </Link>
        ) : r.status !== "live" ? (
          <Link href={`/mock/${m.slug}`} className={`${BTN_LINE} flex-1`}>
            See details
          </Link>
        ) : spent ? (
          <Pill tone="gray">🏁 All attempts used</Pill>
        ) : (
          <Link href={`/mock/${m.slug}`} className={`${r.used > 0 ? BTN_NAVY : BTN_GO} flex-1`}>
            {r.used > 0 ? "Sit again" : "Open"}
          </Link>
        )}
        {r.latest && (
          <Link href={`/mock/${m.slug}/result`} className={LINK_GO}>
            Scorecard →
          </Link>
        )}
      </div>
    </li>
  );
}
