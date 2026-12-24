import { HOLDS_LABEL, KIND_OF_SERIES, STATUS_LABEL, type SeriesStatus, type TestSeries } from "@/lib/series/types";
import type { SectionCount, SeriesCheck } from "@/lib/series/store";

/** Everything the page shows, read by the page and drawn here. */
export interface SeriesOverviewData {
  tree: TestSeries[];
  /** By section id; a section with no tests is not in it. */
  counts: Record<string, SectionCount>;
  /** The packages that open each section, by section id. */
  openedBy: Record<string, { name: string; onSale: boolean }[]>;
  check: SeriesCheck;
}

const STATUS_TONE: Record<SeriesStatus, string> = {
  live: "border-green-300 bg-green-50 text-green-800",
  soon: "border-amber-300 bg-amber-50 text-amber-900",
  draft: "border-gray-300 bg-gray-100 text-gray-700",
};

export function SeriesOverview({ d }: { d: SeriesOverviewData }) {
  const live = d.tree.filter((s) => !s.archived);
  const headings = [...new Set(live.map((s) => s.heading || "Other"))];
  const t = d.check.totals;
  return (
    <>
      <h1 className="text-[22px] font-extrabold tracking-tight text-gray-900">Test Series</h1>
      <p className="mt-0.5 max-w-3xl text-[13px] text-gray-600">
        A series is what a student prepares for. It has sections, a section holds tests picked from the test bank, and a package opens sections.
        The same test can sit in more than one series.
      </p>

      <CheckCard check={d.check} />

      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Tile label="Series" value={t.series} note={`${t.sections} sections · ${t.packages} packages`} />
        <Tile label="Practice papers placed" value={t.papers} />
        <Tile label="Full Mocks placed" value={t.mocks} />
        <Tile label="CBT tests placed" value={t.cbt} />
      </div>

      {headings.map((heading) => (
        <section key={heading} className="mt-6">
          <h2 className="text-[11px] font-bold uppercase tracking-[0.08em] text-gray-500">{heading}</h2>
          <div className="mt-2 space-y-3">
            {live
              .filter((s) => (s.heading || "Other") === heading)
              .map((s) => (
                <SeriesCard key={s.id} series={s} counts={d.counts} openedBy={d.openedBy} />
              ))}
          </div>
        </section>
      ))}

      <p className="mt-6 max-w-3xl rounded-xl border border-[#c7d2fe] bg-[#eef2ff] px-4 py-3 text-[12.5px] leading-relaxed text-[#1e3a8a]">
        This page only shows the new structure for now. Papers, Full Mocks, CBT tests and packages are still managed on their own pages, and this page follows them by itself.
        Adding a series, placing tests in it and choosing what each package opens comes here in the next step.
      </p>
    </>
  );
}

function CheckCard({ check }: { check: SeriesCheck }) {
  if (check.clean) {
    return (
      <div className="mt-4 rounded-xl border border-green-300 bg-green-50 px-4 py-3">
        <div className="text-[14px] font-bold text-green-900">✓ Old way and new structure agree</div>
        <p className="mt-0.5 text-[12.5px] text-green-800">
          Every test sits where the student pages offer it today, and every package opens exactly what it opens today, for all {check.totals.activeEnrollments.toLocaleString("en-IN")} running
          enrollments.
        </p>
      </div>
    );
  }
  return (
    <div className="mt-4 rounded-xl border border-red-300 bg-red-50 px-4 py-3" role="alert">
      <div className="text-[14px] font-bold text-red-900">✕ The new structure differs from what students get today</div>
      <p className="mt-0.5 text-[12.5px] text-red-800">Nothing a student sees depends on it yet, but each of these should be 0 before it does.</p>
      <ul className="mt-2 space-y-0.5 text-[13px] text-red-900">
        {check.differs
          .filter((r) => r.count > 0)
          .map((r) => (
            <li key={r.label}>
              <span className="mr-2 inline-block w-[6ch] text-right font-bold tabular-nums">{r.count.toLocaleString("en-IN")}</span>
              {r.label}
            </li>
          ))}
      </ul>
    </div>
  );
}

function Tile({ label, value, note }: { label: string; value: number; note?: string }) {
  return (
    <div className="rounded-xl border border-gray-200 bg-white px-4 py-3 shadow-sm">
      <div className="text-[10.5px] font-bold uppercase tracking-wide text-gray-500">{label}</div>
      <div className="mt-0.5 text-[24px] font-extrabold tabular-nums leading-tight text-[#0d2a6b]">{value.toLocaleString("en-IN")}</div>
      {note && <div className="text-[11.5px] text-gray-500">{note}</div>}
    </div>
  );
}

function SeriesCard({ series, counts, openedBy }: { series: TestSeries; counts: SeriesOverviewData["counts"]; openedBy: SeriesOverviewData["openedBy"] }) {
  const sections = series.sections.filter((s) => !s.archived);
  return (
    <article className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
      <header className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-gray-200 bg-gray-50 px-4 py-2.5">
        <div className="min-w-0">
          <h3 className="text-[15px] font-bold text-gray-900">{series.name}</h3>
          {series.nameHi && series.nameHi !== series.name && <div className="text-[12px] text-gray-600">{series.nameHi}</div>}
        </div>
        <div className="ml-auto flex flex-wrap items-center gap-1.5 text-[11px] font-semibold">
          <span className={`rounded-full border px-2 py-0.5 ${STATUS_TONE[series.status]}`}>{STATUS_LABEL[series.status]}</span>
          <span className="rounded-full border border-gray-300 bg-white px-2 py-0.5 text-gray-700">{KIND_OF_SERIES[series.kind]}</span>
          {series.audience === "own" && <span className="rounded-full border border-gray-300 bg-white px-2 py-0.5 text-gray-700">Only its students</span>}
        </div>
      </header>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[620px] table-fixed border-collapse text-[13px]">
          <colgroup>
            <col className="w-[32%]" />
            <col className="w-[17%]" />
            <col className="w-[11%]" />
            <col className="w-[8%]" />
            <col className="w-[32%]" />
          </colgroup>
          <thead>
            <tr className="text-left text-[11px] uppercase tracking-wide text-gray-500">
              <th className="px-4 py-2 font-semibold">Section</th>
              <th className="px-3 py-2 font-semibold">Holds</th>
              <th className="px-3 py-2 text-right font-semibold">Tests</th>
              <th className="px-3 py-2 text-right font-semibold">Free</th>
              <th className="px-4 py-2 font-semibold">Opened by</th>
            </tr>
          </thead>
          <tbody>
            {sections.length === 0 && (
              <tr>
                <td colSpan={5} className="border-t border-gray-100 px-4 py-3 text-gray-500">
                  No sections yet.
                </td>
              </tr>
            )}
            {sections.map((section) => {
              const c = counts[section.id] ?? { tests: 0, free: 0, later: 0 };
              const packages = openedBy[section.id] ?? [];
              return (
                <tr key={section.id} className="border-t border-gray-100">
                  <td className="px-4 py-2 font-semibold text-gray-900">
                    {section.name}
                    {section.nameHi && <span className="ml-2 font-normal text-gray-500">{section.nameHi}</span>}
                  </td>
                  <td className="px-3 py-2 text-gray-700">{HOLDS_LABEL[section.holds]}</td>
                  <td className="px-3 py-2 text-right tabular-nums text-gray-900">
                    {c.tests === 0 ? <span className="text-gray-400">none yet</span> : c.tests.toLocaleString("en-IN")}
                    {c.later > 0 && <span className="ml-1 text-[11.5px] text-gray-500">({c.later} to open)</span>}
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums text-gray-900">{section.isFree ? "all" : c.free > 0 ? c.free.toLocaleString("en-IN") : <span className="text-gray-400">0</span>}</td>
                  <td className="px-4 py-2 text-gray-700">
                    {packages.length === 0 ? (
                      <span className="text-gray-400">{section.isFree ? "free for all" : "no package"}</span>
                    ) : (
                      <span className="flex flex-wrap gap-1">
                        {packages.map((p) => (
                          <span key={p.name} className={`rounded border px-1.5 py-0.5 text-[11.5px] ${p.onSale ? "border-[#c7d2fe] bg-[#eef2ff] text-[#1e3a8a]" : "border-gray-300 bg-gray-50 text-gray-600"}`}>
                            {p.name}
                            {!p.onSale && " (not on sale)"}
                          </span>
                        ))}
                      </span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </article>
  );
}
