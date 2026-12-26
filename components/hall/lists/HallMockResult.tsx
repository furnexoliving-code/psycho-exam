import Link from "@/components/Link";
import { BTN_LINE, BTN_NAVY, CARD, LINK_GO, PageBand, Pill, Stat, StatRow, WRAP } from "@/components/student/ui";
import { otherTest } from "@/lib/exam/others";
import type { ExamSpec } from "@/lib/exam/types";
import type { MockResult } from "@/lib/wt/mock";

/**
 * The scorecard of a Full Mock of an exam other than ALP (Station Master):
 * one row per test with its marks and T-score and whether it reached the
 * cut-off, and the verdict over the marked tests. A test that is not
 * marked reads "Taken · not marked" and stands outside both. There is no
 * mark out of 30: that is ALP's. ALP's scorecard is another component.
 */
export function HallMockResult({
  exam,
  mockName,
  mockSlug,
  candidate,
  when,
  cutOffT,
  result,
  standing,
}: {
  exam: ExamSpec;
  mockName: string;
  mockSlug: string;
  candidate: string;
  when: string;
  cutOffT: number;
  result: MockResult;
  standing: { rank: number; outOf: number; percentile: number } | null;
}) {
  const rows = result.tests.map((t) => ({ t, test: otherTest(t.battery) })).sort((a, b) => (a.test?.order ?? 99) - (b.test?.order ?? 99));
  const counted = rows.filter((r) => r.t.counted !== false);
  const cleared = counted.filter((r) => r.t.cleared === true).length;
  const pending = counted.some((r) => r.t.tScore === null);
  const verdict = result.qualified === true ? { word: "Qualified", hindi: "उत्तीर्ण", mark: "✅", tone: "green" as const } : result.qualified === false ? { word: "Not qualified", hindi: "अनुत्तीर्ण", mark: "❌", tone: "red" as const } : { word: "Pending", hindi: "प्रतीक्षा में", mark: "⏳", tone: "amber" as const };
  const cell = "px-4 py-3";

  return (
    <>
      <PageBand
        emoji="🏁"
        eyebrow={`Scorecard · ${exam.name}`}
        title={mockName}
        text={
          <p>
            {candidate} · {when}
          </p>
        }
      >
        <StatRow count={3}>
          <Stat emoji={verdict.mark} value={verdict.word} label="result" hindi={verdict.hindi} tone={verdict.tone} />
          <Stat emoji="📈" value={result.composite === null ? "—" : result.composite.toFixed(1)} label="average T-score" hindi="औसत टी-स्कोर" />
          <Stat emoji="🎯" value={cleared} of={counted.length} label={`tests at T ${cutOffT} or more`} tone="violet" />
        </StatRow>
      </PageBand>

      <main className={`${WRAP} flex-1 py-5 sm:py-6`}>
        <div className="lg:overflow-hidden lg:rounded-2xl lg:border lg:border-brand-line lg:bg-white lg:shadow-soft">
          <table className="block w-full border-collapse text-[13.5px] lg:table">
            <thead className="hidden lg:table-header-group">
              <tr className="bg-brand-mist text-left text-[11px] uppercase tracking-wide text-gray-500">
                <th className={`${cell} font-bold`}>Test</th>
                <th className={`${cell} font-bold`}>Marks</th>
                <th className={`${cell} font-bold`}>T-Score</th>
                <th className={`${cell} font-bold`}>Status</th>
                <th className={cell} />
              </tr>
            </thead>
            <tbody className="grid gap-3 md:grid-cols-2 lg:table-row-group">
              {rows.map(({ t, test }) => {
                const marked = t.counted !== false;
                return (
                  <tr key={t.paperId} className="grid grid-cols-2 gap-x-3 gap-y-1.5 rounded-2xl border border-brand-line bg-white p-3.5 shadow-soft lg:table-row lg:rounded-none lg:border-x-0 lg:border-b-0 lg:shadow-none">
                    <td className="col-span-2 lg:px-4 lg:py-3">
                      <span className="block text-[15px] font-extrabold text-brand-ink lg:text-[13.5px] lg:font-bold">
                        Test {test?.order ?? ""} · {test?.title ?? t.name}
                      </span>
                      <span className="block text-[12px] text-gray-500" lang="hi">
                        {test?.hindi}
                      </span>
                    </td>
                    <td className="lg:px-4 lg:py-3">
                      {marked ? (
                        <span className="font-bold tabular-nums text-brand-ink">
                          {t.marks} / {t.total}
                        </span>
                      ) : (
                        <span className="tabular-nums text-gray-600">
                          {t.attempted} of {t.total} answered
                        </span>
                      )}
                    </td>
                    <td className="lg:px-4 lg:py-3">{!marked ? <span className="text-gray-400">—</span> : t.tScore === null ? <span className="text-[12.5px] text-gray-500">⏳ not yet measured</span> : <span className="font-extrabold tabular-nums text-brand-royal">{t.tScore.toFixed(1)}</span>}</td>
                    <td className="lg:px-4 lg:py-3">
                      {!marked ? <Pill tone="gray">Taken · not marked</Pill> : t.cleared === true ? <Pill tone="green">✓ Cleared</Pill> : t.cleared === false ? <Pill tone="red">✗ Not cleared</Pill> : <Pill tone="amber">⏳ Pending</Pill>}
                    </td>
                    <td className="col-span-2 lg:px-4 lg:py-3 lg:text-right">
                      <Link href={`/test/${t.slug}/result`} className={LINK_GO}>
                        {marked ? "Solutions →" : "Your answers →"}
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className={`${CARD} mt-4 space-y-1.5 px-4 py-3 text-[13px] leading-relaxed text-gray-700`}>
          <p>
            <b className="text-brand-ink">
              T-score {cutOffT} is needed in each of the {counted.length} marked tests.
            </b>{" "}
            <span lang="hi">हर अंक वाले परीक्षण में टी-स्कोर {cutOffT} चाहिए।</span>
          </p>
          {pending && <p>A T-score places you against everyone who has sat the same paper, so it shows only once enough students have sat it. Until then the result stays Pending.</p>}
          {rows.some((r) => r.t.counted === false) && <p>A test that is not marked is taken and saved. It is not counted in the average or in the result.</p>}
          {standing && result.composite !== null && (
            <p>
              Your place by average T-score: <b className="tabular-nums text-brand-ink">{standing.rank}</b> of <span className="tabular-nums">{standing.outOf}</span> who have sat this mock.
            </p>
          )}
        </div>

        <div className="mt-5 flex flex-wrap gap-2">
          <Link href="/mocks" className={BTN_NAVY}>
            All Full Mocks
          </Link>
          <Link href={`/mock/${mockSlug}`} className={BTN_LINE}>
            This mock&apos;s page
          </Link>
          <Link href="/practice" className={BTN_LINE}>
            Practise the tests
          </Link>
        </div>
      </main>
    </>
  );
}
