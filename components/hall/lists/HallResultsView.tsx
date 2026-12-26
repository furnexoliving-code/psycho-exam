import Link from "@/components/Link";
import { StudentHeader } from "@/components/StudentHeader";
import { BTN_GO, CARD, EmptyState, LINK_GO, PAGE, PageBand, Stat, WRAP } from "@/components/student/ui";
import { formatDateTime } from "@/lib/format-time";
import type { HallLists, HallMocks } from "@/lib/hall/lists";
import { HallMockResultsBlock } from "./HallMockBlocks";
import { NotMarked, TPill } from "./parts";

/**
 * "My results" of a student whose test series is of another exam than ALP
 * (Station Master): every sitting of the series' papers, newest first. A
 * test that is not marked says so; it never shows marks or a T-score.
 * ALP's results page is another component and is not touched by this one.
 */
export function HallResultsView({ profile, lists, mocks }: { profile: { full_name: string; photoUrl: string | null }; lists: HallLists; mocks?: HallMocks }) {
  const { exam, attempts } = lists;
  const papers = new Set(attempts.map((a) => a.slug)).size;
  const row = "px-4 py-3";

  return (
    <div className={PAGE}>
      <StudentHeader name={profile.full_name || "Candidate"} photoUrl={profile.photoUrl} active="results" />
      <PageBand
        emoji="📊"
        eyebrow={`${exam.name} · ${exam.hindi}`}
        title="My results"
        hindi="मेरे परिणाम"
        text={<p>Every paper you have sat, newest first. Open a result to see that sitting again.</p>}
        action={
          <div className="grid grid-cols-2 gap-2 sm:w-72 sm:gap-3">
            <Stat emoji="📝" value={attempts.length} label={`sitting${attempts.length === 1 ? "" : "s"}`} />
            <Stat emoji="📄" value={papers} label={`paper${papers === 1 ? "" : "s"}`} tone="green" />
          </div>
        }
      />

      <main className={`${WRAP} flex-1 py-5 sm:py-6`}>
        {mocks && <HallMockResultsBlock mocks={mocks} />}
        {attempts.length === 0 ? (
          <EmptyState emoji="📭" title="No results yet" hindi="अभी कोई परिणाम नहीं" text="Sit a paper and its result shows here, with the review of every question.">
            <Link href="/practice" className={BTN_GO}>
              Go to practice
            </Link>
          </EmptyState>
        ) : (
          <div className="lg:overflow-hidden lg:rounded-2xl lg:border lg:border-brand-line lg:bg-white lg:shadow-soft">
            <table className="block w-full border-collapse text-[13.5px] lg:table">
              <thead className="hidden lg:table-header-group">
                <tr className="bg-brand-mist text-left text-[11px] uppercase tracking-wide text-gray-500">
                  <th className={`${row} font-bold`}>Submitted</th>
                  <th className={`${row} font-bold`}>Paper</th>
                  <th className={`${row} font-bold`}>Test</th>
                  <th className={`${row} font-bold`}>Marks</th>
                  <th className={`${row} font-bold`}>T-Score</th>
                  <th className={row} />
                </tr>
              </thead>
              <tbody className="grid gap-3 md:grid-cols-2 lg:table-row-group">
                {attempts.map((a) => {
                  const marked = a.test?.scored !== false;
                  return (
                    <tr key={a.id} className="grid grid-cols-2 gap-x-3 gap-y-1.5 rounded-2xl border border-brand-line bg-white p-3.5 shadow-soft lg:table-row lg:rounded-none lg:border-x-0 lg:border-b-0 lg:shadow-none">
                      <td className="col-span-2 text-[12px] text-gray-500 lg:px-4 lg:py-3 lg:text-[13px]">{formatDateTime(a.at)}</td>
                      <td className="col-span-2 text-[15px] font-extrabold text-brand-ink lg:px-4 lg:py-3 lg:text-[13.5px] lg:font-bold">{a.name}</td>
                      <td className="col-span-2 text-[12.5px] text-gray-600 lg:px-4 lg:py-3">{a.test ? `Test ${a.test.order} · ${a.test.title}` : "—"}</td>
                      <td className="lg:px-4 lg:py-3">
                        {marked ? (
                          <span className="font-bold tabular-nums text-brand-ink">
                            {a.marks} / {a.total}
                          </span>
                        ) : (
                          <NotMarked />
                        )}
                      </td>
                      <td className="lg:px-4 lg:py-3">
                        {!marked ? (
                          <span className="text-gray-400">—</span>
                        ) : a.t !== null ? (
                          <TPill t={a.t} />
                        ) : (
                          <span className="text-[12px] text-gray-500" title="Too few students on this paper yet to measure a T-score">
                            <span aria-hidden="true">⏳</span> not yet measured
                          </span>
                        )}
                      </td>
                      <td className="col-span-2 lg:px-4 lg:py-3 lg:text-right">
                        <Link href={`/test/${a.slug}/result`} className={LINK_GO}>
                          Result →
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <p className={`${CARD} mt-5 px-4 py-3 text-[12.5px] text-gray-600`}>
          A T-score places you against everyone who has sat the same paper, so it shows only once enough students have sat it.
          <span className="ml-1" lang="hi">
            टी-स्कोर तभी दिखता है जब उसी पेपर को पर्याप्त विद्यार्थी दे चुके हों।
          </span>
        </p>
      </main>
    </div>
  );
}
