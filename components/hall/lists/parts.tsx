import Link from "@/components/Link";
import { BTN_GO, BTN_LINE, BTN_NAVY, Pill } from "@/components/student/ui";
import type { ExamTest } from "@/lib/exam/types";
import { formatDayMonth } from "@/lib/format-time";
import type { HallListPaper } from "@/lib/hall/lists";

/** A picture for each test of the hall, by its place there. Decoration only. */
const EMOJI = ["🧠", "🔢", "🗺️", "📋", "🙂"];
export function testEmoji(test: ExamTest): string {
  return EMOJI[test.order - 1] ?? "📝";
}

/** "Not marked", said the same way on every list. */
export function NotMarked() {
  return (
    <Pill tone="gray">
      Not marked <span lang="hi">/ अंक नहीं</span>
    </Pill>
  );
}

/** A T-score as a plain figure. No colour of pass or fail: the cut-off is the paper's own, shown on its result. */
export function TPill({ t }: { t: number }) {
  return (
    <Pill tone="navy" className="tabular-nums">
      T {t.toFixed(1)}
    </Pill>
  );
}

/** A soft tile with one figure of a paper. */
const FACT = "rounded-xl bg-brand-mist px-3 py-2 text-[13px] text-gray-700";
const LABEL = "mb-0.5 block text-[10.5px] font-bold uppercase tracking-wide text-gray-500";

/**
 * One paper: what it is, what the student did on it, and the one thing to do
 * next. A card on a phone and a tablet; from a laptop up one row across the
 * page, so a test with many papers reads as a list.
 */
export function PaperCard({ paper: p, scored, n }: { paper: HallListPaper; scored: boolean; n: number }) {
  const done = p.sat > 0;
  const al = p.allowance;
  return (
    <li className="flex flex-col gap-2 rounded-2xl border border-brand-line bg-white p-3.5 shadow-soft lg:grid lg:grid-cols-[minmax(0,1.2fr)_142px_124px_minmax(0,1.3fr)_264px] lg:items-center lg:gap-3 lg:shadow-none">
      <div className="flex items-start gap-2.5">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-mist text-[12px] font-extrabold tabular-nums text-brand-navy ring-1 ring-brand-line">{n}</span>
        <div className="min-w-0">
          <div className="text-[15px] font-extrabold leading-snug text-brand-ink">
            {p.name}
            {p.free && <span className="ml-2 rounded-full bg-emerald-100 px-2 py-0.5 align-middle text-[10.5px] font-extrabold uppercase tracking-wide text-emerald-800">Free</span>}
            {p.fresh && <span className="ml-2 rounded-full bg-amber-100 px-2 py-0.5 align-middle text-[10.5px] font-extrabold uppercase tracking-wide text-amber-800">New</span>}
          </div>
          {p.last && <div className="text-[12px] text-gray-500">last attempted {formatDayMonth(p.last.at)}</div>}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 lg:contents">
        <div className={FACT}>
          <span className={LABEL}>Questions · time</span>
          {p.questions} Q · {p.minutes} min
        </div>
        <div className={FACT}>
          <span className={LABEL}>Attempts used</span>
          {al ? (al.max === null ? `${al.used} done` : `${al.used} of ${al.max}`) : "—"}
        </div>
        <div className={`${FACT} col-span-2 flex flex-wrap items-center gap-x-2 gap-y-1 lg:col-span-1`}>
          <span className={`${LABEL} mb-0 w-full`}>{scored ? "Your result" : "Your sitting"}</span>
          {!done ? (
            <span className="text-gray-400">Not attempted yet</span>
          ) : !scored ? (
            <>
              <span className="font-bold tabular-nums text-brand-ink">
                {p.last?.attempted} of {p.last?.total} answered
              </span>
              <NotMarked />
            </>
          ) : (
            <>
              <span className="font-bold tabular-nums text-brand-ink">
                Best {p.bestMarks} / {p.last?.total}
              </span>
              {p.sat > 1 && p.last && (
                <span className="tabular-nums text-gray-600">
                  · last {p.last.marks} / {p.last.total}
                </span>
              )}
              {p.bestT !== null ? (
                <TPill t={p.bestT} />
              ) : (
                <span className="text-[12px] text-gray-500" title="Too few students on this paper yet to measure a T-score">
                  <span aria-hidden="true">⏳</span> T-score not yet measured
                </span>
              )}
            </>
          )}
        </div>
      </div>

      {/* On the card's floor, so cards side by side line their buttons up. */}
      <div className="mt-auto flex items-center gap-2 pt-1 lg:mt-0 lg:pt-0">
        {p.locked ? (
          <Link href={p.offer?.href ?? "/packages"} className={`${BTN_LINE} flex-1`} title="This paper opens with a package">
            <span aria-hidden="true">🔒</span> {p.offer ? `${p.offer.name} · ${p.offer.price}` : "In a package"}
          </Link>
        ) : al?.exhausted ? (
          <Pill tone="gray">
            <span aria-hidden="true">🏁</span> All attempts used
          </Pill>
        ) : (
          <Link href={`/test/${p.slug}`} className={`${done ? BTN_NAVY : BTN_GO} flex-1`}>
            {done ? "Reattempt" : "Start"}
          </Link>
        )}
        {done && (
          <Link href={`/test/${p.slug}/result`} className={`${BTN_LINE} flex-1`}>
            Result →
          </Link>
        )}
      </div>
    </li>
  );
}
