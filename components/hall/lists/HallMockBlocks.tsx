import Link from "@/components/Link";
import { BTN_GO, BlockTitle, CARD, LINK_GO, Pill } from "@/components/student/ui";
import { formatDayMonth } from "@/lib/format-time";
import type { HallMocks } from "@/lib/hall/lists";
import { VerdictPill } from "./HallMocksView";

/** On the dashboard: the mock the student is in the middle of, with the way back into it. */
export function HallMockContinue({ mocks }: { mocks: HallMocks }) {
  const { sitting } = mocks;
  if (!sitting) return null;
  return (
    <div className="mb-5 flex flex-wrap items-center gap-3 rounded-2xl border border-brand-royal/30 bg-[#e9effd] px-4 py-3 shadow-soft">
      <p className="min-w-0 flex-1 text-[13.5px] font-semibold text-brand-ink">
        <span aria-hidden="true">⏱️</span> Continue your Full Mock: {sitting.mock.name}, Test {sitting.step + 1} of {sitting.papers.length}.
        <span className="ml-1 font-medium text-gray-600" lang="hi">
          अपना फुल मॉक जारी रखें।
        </span>
      </p>
      <Link href={`/mock/${sitting.mock.slug}`} className={BTN_GO}>
        Continue ▶
      </Link>
    </div>
  );
}

/** On the dashboard: the first Full Mocks of the series, each with its last result or the way in. */
export function HallMocksBlock({ mocks }: { mocks: HallMocks }) {
  if (mocks.rows.length === 0) return null;
  return (
    <section className="mt-6" aria-labelledby="hall-mocks">
      <BlockTitle id="hall-mocks" emoji="🏁" title="Full Mocks" hindi="फुल मॉक" right={<Link href="/mocks" className={LINK_GO}>All Full Mocks →</Link>} />
      <ul className={`${CARD} mt-3 divide-y divide-brand-line`}>
        {mocks.rows.slice(0, 3).map((r) => (
          <li key={r.mock.id} className="flex flex-wrap items-center gap-x-3 gap-y-1.5 px-4 py-3">
            <div className="min-w-0 flex-1 basis-56">
              <div className="truncate text-[14px] font-bold text-brand-ink">{r.mock.name}</div>
              <div className="text-[12px] text-gray-500">
                {mocks.exam.tests.length} tests in one sitting{r.size ? ` · about ${r.size.minutes} min` : ""}
              </div>
            </div>
            {r.latest ? <VerdictPill result={r.latest} /> : r.locked ? <Pill tone="amber">🔒 In a package</Pill> : r.status === "scheduled" ? <Pill tone="violet">Upcoming</Pill> : r.status === "closed" ? <Pill tone="gray">Closed</Pill> : r.free ? <Pill tone="green">Free</Pill> : null}
            <Link href={r.latest && !r.inProgress ? `/mock/${r.mock.slug}/result` : `/mock/${r.mock.slug}`} className={LINK_GO}>
              {r.inProgress ? "Continue →" : r.latest ? "Scorecard →" : "Open →"}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** On the Results page: every Full Mock scorecard of this exam, newest first. */
export function HallMockResultsBlock({ mocks }: { mocks: HallMocks }) {
  if (mocks.results.length === 0) return null;
  return (
    <section className="mb-6" aria-labelledby="hall-mock-results">
      <BlockTitle id="hall-mock-results" emoji="🏁" title="Full Mock results" hindi="फुल मॉक के परिणाम" />
      <ul className={`${CARD} mt-3 divide-y divide-brand-line`}>
        {mocks.results.map((r) => (
          <li key={r.id} className="flex flex-wrap items-center gap-x-3 gap-y-1.5 px-4 py-3">
            <div className="min-w-0 flex-1 basis-56">
              <div className="truncate text-[14px] font-bold text-brand-ink">{r.mockName}</div>
              <div className="text-[12px] text-gray-500">{formatDayMonth(r.submittedAt)}</div>
            </div>
            <VerdictPill result={r} />
            {r.composite !== null && (
              <Pill tone="navy" className="tabular-nums">
                Average T {r.composite.toFixed(1)}
              </Pill>
            )}
            {r.mockSlug && (
              <Link href={`/mock/${r.mockSlug}/result`} className={LINK_GO}>
                Scorecard →
              </Link>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
