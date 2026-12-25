import Link from "next/link";
import { AdminNotice } from "@/components/admin/AdminNotice";
import { createSeriesAction, seriesCardAction, studentPagesAction } from "@/app/admin/(panel)/series/actions";
import type { SectionCount, SeriesCheck } from "@/lib/series/store";
import { HOLDS_LABEL, type TestSeries } from "@/lib/series/types";
import { ActForm, AskButton } from "./RowsForm";
import { Chip, SetupNotice, StatusChip, btn, btnIcon, btnPrimary, card, field, labelText } from "./ui";

/** Everything the list of series shows, read by the page and drawn here. */
export interface SeriesListData {
  tree: TestSeries[];
  /** By section id; a section with no tests is not in it. */
  counts: Record<string, SectionCount>;
  /** Every package: the series it is sold under and whether it is on sale. */
  packages: { seriesSlug: string; onSale: boolean }[];
  check: SeriesCheck | null;
  /** False on a database that has the tables but not the newest functions. */
  canEdit: boolean;
  /** How the student pages stand: reading the series (live), and whether this admin's own preview is on. */
  pages: { live: boolean; preview: boolean };
  saved?: string;
  error?: string;
}

/** The headings a new series is usually filed under, offered before any exist. */
const USUAL_HEADINGS = ["Psycho test (CBAT)", "ALP CBT-2", "GDCE (departmental)"];

const ACCENT = { live: "bg-green-500", soon: "bg-[#ff9933]", draft: "bg-gray-300" } as const;

export function SeriesListView({ d }: { d: SeriesListData }) {
  const shown = d.tree.filter((s) => !s.archived);
  const away = d.tree.filter((s) => s.archived);
  const headings = [...new Set(shown.map((s) => s.heading || "Other"))];
  const groups = headings.map((heading) => ({ heading, series: shown.filter((s) => (s.heading || "Other") === heading) }));
  // The ends of the list as it is drawn: the arrows there have nowhere to go.
  const firstId = groups[0]?.series[0]?.id;
  const lastId = groups.at(-1)?.series.at(-1)?.id;
  const allHeadings = [...new Set([...shown.map((s) => s.heading).filter(Boolean), ...USUAL_HEADINGS])];
  const live = shown.filter((s) => s.status === "live").length;
  const t = d.check?.totals;

  return (
    <>
      <div className="flex flex-wrap items-end gap-3">
        <div className="min-w-0 flex-1">
          <h1 className="text-[22px] font-extrabold tracking-tight text-gray-900">Test Series</h1>
          <p className="mt-0.5 max-w-3xl text-[13px] text-gray-600">
            A series is what a student prepares for. It has sections, a section holds tests picked from the test bank, and a package opens sections. The same test can sit in more than one
            series, under its own name there.
          </p>
        </div>
        <Link href="/admin/bank" className={btn}>
          🗃️ Test Bank
        </Link>
      </div>

      <AdminNotice saved={d.saved} error={d.error} />
      {!d.canEdit && <SetupNotice again />}

      <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Tile label="Series" value={shown.length} note={`${live} live · ${shown.length - live} not yet`} />
        <Tile label="Practice papers placed" value={t?.papers ?? 0} />
        <Tile label="Full Mocks placed" value={t?.mocks ?? 0} />
        <Tile label="CBT tests placed" value={t?.cbt ?? 0} />
      </div>

      <StudentPagesCard d={d} />

      {d.canEdit && (
        <details className={`${card} mt-4 open:pb-4`}>
          <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 text-[13.5px] font-bold text-[#0d2a6b] marker:content-none">
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#0d2a6b] text-[15px] leading-none text-white" aria-hidden="true">
              +
            </span>
            New test series
            <span className="ml-1 text-[12px] font-normal text-gray-500">GDCE, another exam, a crash course…</span>
          </summary>
          <ActForm action={createSeriesAction} className="grid gap-3 border-t border-gray-100 px-4 pt-4 sm:grid-cols-2 lg:grid-cols-4">
            <label className="block lg:col-span-2">
              <span className={labelText}>Name</span>
              <input name="name" required maxLength={120} placeholder="ALP GDCE Psycho Test" className={field} />
            </label>
            <label className="block lg:col-span-2">
              <span className={labelText}>Name in Hindi</span>
              <input name="name_hi" maxLength={120} placeholder="एएलपी जीडीसीई साइको टेस्ट" className={field} lang="hi" />
            </label>
            <label className="block lg:col-span-2">
              <span className={labelText}>Listed under</span>
              <input name="heading" list="series-headings" maxLength={80} defaultValue={allHeadings[0]} className={field} />
              <datalist id="series-headings">
                {allHeadings.map((h) => (
                  <option key={h} value={h} />
                ))}
              </datalist>
              <span className="mt-1 block text-[11.5px] text-gray-500">Series under the same heading are shown together. Pick one from the list or type a new one.</span>
            </label>
            <fieldset className="lg:col-span-2">
              <legend className={labelText}>What it holds</legend>
              <label className="flex items-start gap-2 rounded-lg border border-gray-200 px-3 py-2 text-[13px] text-gray-800">
                <input type="radio" name="kind" value="psycho" defaultChecked className="mt-0.5 h-4 w-4" />
                <span>
                  <strong>Psycho test</strong>: practice papers and Full Mocks
                </span>
              </label>
              <label className="mt-1.5 flex items-start gap-2 rounded-lg border border-gray-200 px-3 py-2 text-[13px] text-gray-800">
                <input type="radio" name="kind" value="cbt" className="mt-0.5 h-4 w-4" />
                <span>
                  <strong>CBT</strong>: question tests, Part A and Part B
                </span>
              </label>
            </fieldset>
            <div className="flex items-center gap-3 sm:col-span-2 lg:col-span-4">
              <button type="submit" className={btnPrimary}>
                Create the series
              </button>
              <span className="text-[12px] text-gray-500">It starts as a draft: students see nothing until you make it live.</span>
            </div>
          </ActForm>
        </details>
      )}

      {groups.map(({ heading, series: group }) => {
        return (
          <section key={heading} className="mt-6">
            <h2 className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.1em] text-gray-500">
              {heading}
              <span className="h-px flex-1 bg-gray-200" aria-hidden="true" />
              <span className="font-semibold normal-case tracking-normal text-gray-400">{group.length} series</span>
            </h2>
            <div className="mt-2 space-y-3">
              {group.map((s) => (
                <SeriesCard key={s.id} series={s} d={d} first={s.id === firstId} last={s.id === lastId} />
              ))}
            </div>
          </section>
        );
      })}

      {shown.length === 0 && <p className={`${card} mt-6 px-4 py-8 text-center text-[13px] text-gray-500`}>No series yet. Create the first one above.</p>}

      {away.length > 0 && (
        <details className="mt-6">
          <summary className="cursor-pointer text-[12.5px] font-semibold text-gray-600">Put away ({away.length})</summary>
          <ul className={`${card} mt-2 divide-y divide-gray-100`}>
            {away.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center gap-3 px-4 py-2.5">
                <Link href={`/admin/series/${s.slug}`} className="min-w-0 flex-1 truncate text-[13px] font-semibold text-gray-700 hover:underline">
                  {s.name}
                </Link>
                <ActForm action={seriesCardAction} hidden={{ series: s.id, series_slug: s.slug, series_name: s.name }} className="flex flex-wrap items-center gap-2">
                  <button type="submit" name="do" value="back" className={btn}>
                    Bring back
                  </button>
                </ActForm>
              </li>
            ))}
          </ul>
          <p className="mt-1.5 text-[11.5px] text-gray-500">A series that is put away is hidden from students and from this list. Its tests, packages and results are kept, and it comes back as a draft.</p>
        </details>
      )}

      {d.check && !d.pages.live && <CheckCard check={d.check} />}
    </>
  );
}

/**
 * The one switch of this page: whether the student pages read the series
 * set here, or still work the old way. With the admin's own preview first.
 */
function StudentPagesCard({ d }: { d: SeriesListData }) {
  const { live, preview } = d.pages;
  const differs = (d.check?.differs ?? []).filter((x) => x.count > 0);
  const changes = differs.reduce((n, x) => n + x.count, 0);
  return (
    <section className={`${card} mt-4 overflow-hidden`} aria-labelledby="student-pages">
      <div className={`h-1 ${live ? "bg-green-500" : "bg-[#ff9933]"}`} aria-hidden="true" />
      <div className="flex flex-wrap items-start gap-x-5 gap-y-3 px-4 py-3.5">
        <div className="min-w-0 flex-1 basis-80">
          <h2 id="student-pages" className="flex flex-wrap items-center gap-2 text-[15px] font-extrabold tracking-tight text-gray-900">
            <span aria-hidden="true">🎓</span> Student pages
            <Chip tone={live ? "green" : "amber"}>{live ? "Reading the series" : "Old way"}</Chip>
            {preview && !live && <Chip tone="navy">Preview on for you</Chip>}
          </h2>
          {live ? (
            <p className="mt-1 max-w-3xl text-[12.5px] leading-relaxed text-gray-600">
              Students see the test series as set here: each live series with its own names, order, opening days and free tests, and a lock that names the package that opens it. A change made here reaches them at once. The
              website follows as well: a series that is Live and open to everyone is shown as “Available now” on the home page and on its own page, the others as “Coming soon”.
            </p>
          ) : (
            <p className="mt-1 max-w-3xl text-[12.5px] leading-relaxed text-gray-600">
              Students still see the pages the old way: every published paper and Full Mock, opened by the kind of package. Names, order, opening days, free papers and new series set here are not shown to them yet. Look at the pages
              yourself first, then move everyone. You can go back at any time; nothing is deleted either way.
            </p>
          )}
          {!live && d.check && (
            <p className={`mt-1.5 text-[12.5px] font-semibold ${changes === 0 ? "text-green-800" : "text-amber-900"}`}>
              {changes === 0 ? "✓ Nothing changes for today's students on the day you move: the series match the old pages." : `${differs.length === 1 ? "1 kind of thing" : `${differs.length} kinds of things`} will change for students when you move. The list is at the bottom of this page.`}
            </p>
          )}
        </div>
        {d.canEdit ? (
          <ActForm action={studentPagesAction} className="flex flex-wrap items-center gap-2">
            {!live && (
              <button type="submit" name="do" value="preview" className={btn} title="Opens the student dashboard reading the series, on this browser alone, for 8 hours">
                👁 See it yourself first
              </button>
            )}
            {!live && preview && (
              <button type="submit" name="do" value="preview-off" className={btn}>
                Stop my preview
              </button>
            )}
            {live ? (
              <AskButton value="back" ask="Show students the old pages again? The series, their tests and packages all stay as they are; only what the student pages read changes." className={btn}>
                Go back to the old way
              </AskButton>
            ) : (
              <AskButton
                value="live"
                ask={changes === 0 ? "Move every student's pages to the test series now? Nothing changes for today's students, and you can go back at any time." : "Move every student's pages to the test series now? The differences listed at the bottom of the page reach students at once. You can go back at any time."}
                className={btnPrimary}
              >
                Move students to the series
              </AskButton>
            )}
          </ActForm>
        ) : (
          <p className="max-w-xs text-[12px] text-gray-500">Run supabase/series.sql again to use this switch.</p>
        )}
      </div>
    </section>
  );
}

function SeriesCard({ series: s, d, first, last }: { series: TestSeries; d: SeriesListData; first: boolean; last: boolean }) {
  const sections = s.sections.filter((x) => !x.archived);
  const packages = d.packages.filter((p) => p.seriesSlug === s.slug);
  const onSale = packages.filter((p) => p.onSale).length;
  const total = sections.reduce((n, x) => n + (d.counts[x.id]?.tests ?? 0), 0);
  const hidden = { series: s.id, series_slug: s.slug, series_name: s.name };

  return (
    <article className={`${card} relative overflow-hidden pl-1.5`}>
      <span className={`absolute inset-y-0 left-0 w-1.5 ${ACCENT[s.status]}`} aria-hidden="true" />
      <div className="flex flex-wrap items-start gap-x-4 gap-y-3 px-4 py-3.5">
        <div className="min-w-0 flex-1 basis-64">
          <div className="flex flex-wrap items-center gap-2">
            <Link href={`/admin/series/${s.slug}`} className="text-[16px] font-extrabold leading-tight tracking-tight text-gray-900 hover:text-[#0d2a6b] hover:underline">
              {s.name}
            </Link>
            <StatusChip status={s.status} />
            {s.audience === "own" && (
              <Chip tone="navy" title="Only a student holding one of its packages sees this series">
                Only its students
              </Chip>
            )}
          </div>
          {s.nameHi && (
            <p className="mt-0.5 text-[12.5px] text-gray-500" lang="hi">
              {s.nameHi}
            </p>
          )}
          <ul className="mt-2.5 flex flex-wrap gap-1.5">
            {sections.map((x) => {
              const c = d.counts[x.id];
              return (
                <li key={x.id}>
                  <Link
                    href={`/admin/series/${s.slug}?sec=${x.slug}`}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-gray-50 px-2.5 py-1 text-[12px] text-gray-700 transition hover:border-[#0d2a6b] hover:bg-white"
                    title={HOLDS_LABEL[x.holds]}
                  >
                    <span className="font-semibold text-gray-900">{x.name}</span>
                    <span className="tabular-nums text-gray-500">{(c?.tests ?? 0).toLocaleString("en-IN")}</span>
                    {x.isFree ? <span className="font-semibold text-green-700">all free</span> : (c?.free ?? 0) > 0 && <span className="font-semibold text-green-700">{c?.free} free</span>}
                  </Link>
                </li>
              );
            })}
            {sections.length === 0 && <li className="text-[12px] text-gray-500">No sections</li>}
          </ul>
        </div>

        <div className="flex shrink-0 flex-col items-end gap-2">
          <div className="flex items-center gap-1.5">
            {d.canEdit && (
              <ActForm action={seriesCardAction} hidden={hidden} quiet className="flex items-center gap-1">
                <button type="submit" name="do" value="up" disabled={first} className={btnIcon} title="Move up" aria-label={`Move ${s.name} up`}>
                  ↑
                </button>
                <button type="submit" name="do" value="down" disabled={last} className={btnIcon} title="Move down" aria-label={`Move ${s.name} down`}>
                  ↓
                </button>
              </ActForm>
            )}
            <Link href={`/admin/series/${s.slug}`} className={btnPrimary}>
              Open →
            </Link>
          </div>
          <p className="text-right text-[12px] text-gray-500">
            <span className="font-semibold tabular-nums text-gray-800">{total.toLocaleString("en-IN")}</span> tests ·{" "}
            <Link href={`/admin/series/${s.slug}?tab=packages`} className="font-semibold text-[#0d2a6b] hover:underline">
              {packages.length} {packages.length === 1 ? "package" : "packages"}
            </Link>
            {packages.length > 0 && ` (${onSale} on sale)`}
          </p>
        </div>
      </div>

      {d.canEdit && (
        <details className="border-t border-gray-100 bg-gray-50/60 px-4 py-2 text-[12.5px]">
          <summary className="cursor-pointer font-semibold text-gray-600">Copy or put away</summary>
          <div className="mt-2 flex flex-wrap items-start gap-x-6 gap-y-3 pb-1">
            <ActForm action={seriesCardAction} hidden={hidden} className="flex flex-wrap items-end gap-2">
              <label className="block">
                <span className={labelText}>Name of the copy</span>
                <input name="copy_name" required maxLength={120} defaultValue={`${s.name} (copy)`} className={`${field} w-72 max-w-full`} />
              </label>
              <button type="submit" name="do" value="copy" className={btn}>
                Make a copy
              </button>
              <p className="basis-full text-[11.5px] text-gray-500">Sections and their tests are copied, with names, order and free marks. Opening days and packages are not.</p>
            </ActForm>
            <ActForm action={seriesCardAction} hidden={hidden} className="flex flex-wrap items-end gap-2">
              <AskButton value="away" ask={`Put "${s.name}" away? Students will no longer see it. Its tests, packages and results are kept, and you can bring it back.`} className={btn}>
                Put away
              </AskButton>
            </ActForm>
          </div>
        </details>
      )}
    </article>
  );
}

function Tile({ label, value, note }: { label: string; value: number; note?: string }) {
  return (
    <div className={`${card} px-4 py-3`}>
      <div className="text-[11px] font-bold uppercase tracking-wide text-gray-500">{label}</div>
      <div className="mt-0.5 text-[24px] font-extrabold tabular-nums leading-tight text-[#0d2a6b]">{value.toLocaleString("en-IN")}</div>
      {note && <div className="text-[11.5px] text-gray-500">{note}</div>}
    </div>
  );
}

/**
 * Whether the tests and packages as the student pages offer them today
 * match these tables. Students still get the old way, so a difference is
 * something that will change for them when the pages move over.
 */
function CheckCard({ check }: { check: SeriesCheck }) {
  if (check.clean) {
    return (
      <div className="mt-8 rounded-xl border border-green-300 bg-green-50 px-4 py-3">
        <div className="text-[13.5px] font-bold text-green-900">✓ Old way and new structure agree</div>
        <p className="mt-0.5 text-[12.5px] text-green-800">
          Every test sits where the student pages offer it today, and every package opens exactly what it opens today, for{" "}
          {check.totals.activeEnrollments === 1 ? "the 1 running enrollment" : `all ${check.totals.activeEnrollments.toLocaleString("en-IN")} running enrollments`}.
        </p>
      </div>
    );
  }
  const differs = check.differs.filter((x) => x.count > 0);
  return (
    <div className="mt-8 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3">
      <div className="text-[13.5px] font-bold text-amber-950">The series differ from what students get today</div>
      <p className="mt-0.5 text-[12.5px] text-amber-900">Student pages still work the old way. These are the things that will change for students when they move to the series set here:</p>
      <table className="mt-2 w-full max-w-2xl table-fixed text-[12.5px] text-amber-950">
        <colgroup>
          <col />
          <col className="w-20" />
        </colgroup>
        <tbody>
          {differs.map((x) => (
            <tr key={x.label} className="border-t border-amber-200">
              <td className="py-1 pr-3">{x.label}</td>
              <td className="py-1 text-right font-bold tabular-nums">{x.count.toLocaleString("en-IN")}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
