import Link from "@/components/Link";
import { formatDayMonth } from "@/lib/format-time";
import { StudentHeader } from "@/components/StudentHeader";
import { BTN_GO, BTN_LINE, BTN_NAVY, CHIP, CHIP_ON, PAGE, PageBand, Pill, Stat, WRAP } from "@/components/student/ui";
import { BATTERIES } from "@/lib/wt/categories";
import type { AttemptAllowance } from "@/lib/wt/attempts";
import type { Series } from "@/lib/wt/series";

/** One kind of test: its papers in order, with what the student has done on each. */
export interface PaperStat {
  sat: number;
  bestMarks: number | null;
  total: number | null;
  lastAt: string | null;
  /** The best T-score on this paper; null before one can be measured. */
  bestT: number | null;
}

export interface SeriesInput {
  profile: { full_name: string; photoUrl: string | null };
  series: Series;
  allowances: Map<string, AttemptAllowance>;
  stats: Map<string, PaperStat>;
  /** The other series of the same battery, for moving sideways. */
  siblings: { name: string; slug: string }[];
  stages: { pass: number; average: number; target: number };
  /**
   * Where the pages read the test series, what the series says of each
   * paper, by paper id: free there, newly placed, or locked for this
   * student with the package that opens it.
   */
  marks?: Map<string, PaperMark>;
}

export interface PaperMark {
  free: boolean;
  fresh: boolean;
  locked: boolean;
  offer: { name: string; price: string; href: string } | null;
}

/** The names of the four middle columns, said once for the table's head row and for the cards. */
const COLUMN = { time: "Questions · time", best: "Your best", t: "Best T-Score", used: "Attempts used" };

/** A cell that holds one figure: a soft tile on a card, a plain cell in the table. */
const FACT = "rounded-xl bg-brand-mist px-3 py-2 text-gray-700 lg:rounded-none lg:bg-transparent lg:px-4 lg:py-3.5 lg:text-gray-600";

/** The column's name above its value, on a card only: the table has its head row. */
const LABEL = "mb-0.5 block text-[11px] font-bold uppercase tracking-wide text-gray-500 lg:hidden";

/** The cell with what to do: buttons side by side on a card, the button over the link in the table. */
const ACTIONS = "flex items-center gap-2 lg:flex-col lg:items-end lg:gap-1";

/** "Result →": a full button for a thumb on a card, a plain link under the button in the table. */
const RESULT = `${BTN_LINE} flex-1 lg:min-h-0 lg:flex-none lg:rounded-none lg:border-0 lg:bg-transparent lg:p-0 lg:text-[13px] lg:text-brand-royal lg:hover:bg-transparent lg:hover:underline`;

/** A link of the trail in the band. The padding gives a thumb 44 px to land on without making the line taller. */
const CRUMB = "py-4 underline decoration-brand-gold/40 underline-offset-4 hover:text-white hover:decoration-white";

export function SeriesView({ profile, series, allowances, stats, siblings, stages, marks }: SeriesInput) {
  const battery = BATTERIES.find((b) => b.id === series.battery);
  const sat = series.papers.filter((p) => (stats.get(p.id)?.sat ?? 0) > 0).length;

  return (
    <div className={PAGE}>
      <StudentHeader name={profile.full_name || "Candidate"} photoUrl={profile.photoUrl} active="practice" />
      <PageBand
        emoji="📝"
        eyebrow={
          // The band draws its eyebrow in a paragraph, where a <nav> may not sit, so the trail is a span given the same part to play.
          <span role="navigation" aria-label="Where you are">
            <Link href="/practice" className={CRUMB}>Practice</Link>
            <span className="mx-1.5 text-white/50">›</span>
            <Link href={`/practice#battery-${series.battery}`} className={CRUMB}>Test {series.battery} · {battery?.title}</Link>
            <span className="mx-1.5 text-white/50">›</span>
            <span className="text-white/80">{series.name}</span>
          </span>
        }
        title={series.name}
        text={
          <p>
            Test {series.battery} · {battery?.title} <span className="text-blue-200" lang="hi">/ {battery?.hindi}</span>
          </p>
        }
        action={
          <div className="grid grid-cols-2 gap-2 sm:w-72 sm:gap-3">
            <Stat emoji="📄" value={series.papers.length} label={`paper${series.papers.length === 1 ? "" : "s"}`} />
            <Stat emoji="✅" value={sat} label="attempted" tone="green" />
          </div>
        }
      />

      <main className={`${WRAP} flex-1 py-5 sm:py-6`}>
        {siblings.length > 1 && (
          <div className="mb-4 flex flex-wrap gap-1.5">
            {siblings.map((s) => (
              <Link key={s.slug} href={`/practice/${series.battery}/${s.slug}`} className={`${s.slug === series.slug ? CHIP_ON : CHIP} max-md:min-h-[44px]`}>
                {s.name}
              </Link>
            ))}
          </div>
        )}

        <p className="flex flex-wrap items-center gap-1.5 text-[12.5px] font-bold text-gray-600">
          Best T-Score:{" "}
          <Pill tone="red">
            <span aria-hidden="true">🔻</span> below {stages.pass}
          </Pill>{" "}
          <Pill tone="amber">
            <span aria-hidden="true">✅</span> {stages.pass} to {stages.target - 1} · passed
          </Pill>{" "}
          <Pill tone="green">
            <span aria-hidden="true">🎯</span> {stages.target}+ · target
          </Pill>
        </p>
        {/*
          The papers are one table. From a laptop up it is drawn as a table;
          on a phone or a tablet its seven columns do not fit, so each row is
          drawn as a card of its own (two across on a tablet), with the
          column's name written above each value.
        */}
        <div className="mt-3 lg:overflow-hidden lg:rounded-2xl lg:border lg:border-brand-line lg:bg-white lg:shadow-soft">
          <table className="block w-full border-collapse text-[13.5px] lg:table">
            <thead className="hidden lg:table-header-group">
              <tr className="bg-brand-mist text-left text-[11px] uppercase tracking-wide text-gray-500">
                <th className="px-4 py-3 font-bold">#</th>
                <th className="px-4 py-3 font-bold">Paper</th>
                <th className="px-4 py-3 font-bold">{COLUMN.time}</th>
                <th className="px-4 py-3 font-bold">{COLUMN.best}</th>
                <th className="px-4 py-3 font-bold">{COLUMN.t}</th>
                <th className="px-4 py-3 font-bold">{COLUMN.used}</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="grid gap-3 md:grid-cols-2 lg:table-row-group">
              {series.papers.map((p, i) => {
                const st = stats.get(p.id);
                const al = allowances.get(p.slug);
                const done = (st?.sat ?? 0) > 0;
                const mark = marks?.get(p.id);
                return (
                  <tr key={p.id} className="grid grid-cols-2 grid-rows-[auto_auto_auto_1fr] gap-2 rounded-2xl border border-brand-line bg-white p-3.5 shadow-soft lg:table-row lg:rounded-none lg:border-x-0 lg:border-b-0 lg:shadow-none">
                    <td className="hidden px-4 py-3.5 tabular-nums text-gray-500 lg:table-cell">{i + 1}</td>
                    <td className="col-span-2 lg:px-4 lg:py-3.5">
                      <div className="flex items-start gap-2.5">
                        {/* The row's number, which the table keeps in a column of its own. */}
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-mist text-[12px] font-extrabold tabular-nums text-brand-navy ring-1 ring-brand-line lg:hidden">{i + 1}</span>
                        <div className="min-w-0">
                          <div className="text-[15px] font-extrabold leading-snug text-brand-ink lg:text-[13.5px] lg:font-bold">
                            {p.displayName}
                            {mark?.free && <span className="ml-2 rounded-full bg-emerald-100 px-2 py-0.5 align-middle text-[10.5px] font-extrabold uppercase tracking-wide text-emerald-800">Free</span>}
                            {mark?.fresh && <span className="ml-2 rounded-full bg-amber-100 px-2 py-0.5 align-middle text-[10.5px] font-extrabold uppercase tracking-wide text-amber-800">New</span>}
                          </div>
                          {st?.lastAt && <div className="text-[12px] text-gray-500">last attempted {formatDayMonth(st.lastAt)}</div>}
                        </div>
                      </div>
                    </td>
                    <td className={FACT}>
                      <span className={LABEL}>{COLUMN.time}</span>
                      {p.questionCount} Q · {p.timeLimitMin} min
                    </td>
                    <td className={FACT}>
                      <span className={LABEL}>{COLUMN.best}</span>
                      {done && st?.bestMarks !== null && st?.bestMarks !== undefined ? (
                        <span className="font-bold tabular-nums text-brand-ink">{st.bestMarks} / {st.total}</span>
                      ) : (
                        <span className="text-gray-400">—</span>
                      )}
                    </td>
                    <td className={FACT}>
                      <span className={LABEL}>{COLUMN.t}</span>
                      {st?.bestT !== null && st?.bestT !== undefined ? (
                        <Pill tone={st.bestT >= stages.target ? "green" : st.bestT >= stages.pass ? "amber" : "red"} className="tabular-nums">
                          {st.bestT.toFixed(1)}
                        </Pill>
                      ) : done ? (
                        <span className="text-[12px] text-gray-500" title="Too few students on this paper yet to measure a T-score">
                          <span aria-hidden="true">⏳</span> not yet measured
                        </span>
                      ) : (
                        <span className="text-gray-400">—</span>
                      )}
                    </td>
                    <td className={FACT}>
                      <span className={LABEL}>{COLUMN.used}</span>
                      {al ? (al.max === null ? `${al.used} done` : `${al.used} of ${al.max}`) : "—"}
                    </td>
                    {/* On the card's floor, so two cards side by side line their buttons up. */}
                    <td className="col-span-2 self-end lg:px-4 lg:py-3.5">
                      {mark?.locked ? (
                        <span className={ACTIONS}>
                          <Link href={mark.offer?.href ?? "/packages"} className={`${BTN_LINE} flex-1 lg:flex-none`} title="This paper opens with a package">
                            <span aria-hidden="true">🔒</span> {mark.offer ? `${mark.offer.name} · ${mark.offer.price}` : "In a package"}
                          </Link>
                          {done && <Link href={`/test/${p.slug}/result`} className={RESULT}>Result →</Link>}
                        </span>
                      ) : al?.exhausted ? (
                        <span className={ACTIONS}>
                          <Pill tone="gray">
                            <span aria-hidden="true">🏁</span> All attempts used
                          </Pill>
                          <Link href={`/test/${p.slug}/result`} className={RESULT}>Result →</Link>
                        </span>
                      ) : (
                        <span className={ACTIONS}>
                          <Link href={`/test/${p.slug}`} className={`${done ? BTN_NAVY : BTN_GO} flex-1 lg:flex-none`}>
                            {done ? "Reattempt" : "Start"}
                          </Link>
                          {done && <Link href={`/test/${p.slug}/result`} className={RESULT}>Result →</Link>}
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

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
