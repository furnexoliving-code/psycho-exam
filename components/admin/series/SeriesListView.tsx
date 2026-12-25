import Link from "next/link";
import { AdminNotice } from "@/components/admin/AdminNotice";
import { createSeriesAction, seriesCardAction, studentPagesAction } from "@/app/admin/(panel)/series/actions";
import { LAUNCH } from "@/lib/launch";
import type { MoveCheck } from "@/lib/series/move-check";
import type { SectionCount, SeriesCheck } from "@/lib/series/store";
import { HOLDS_LABEL, type TestSeries } from "@/lib/series/types";
import { ActForm, AskButton } from "./RowsForm";
import { Chip, SetupNotice, StatusChip, btn, btnIcon, btnPrimary, card, field, labelText, putAwayAsk } from "./ui";

/** Everything the list of series shows, read by the page and drawn here. */
export interface SeriesListData {
  tree: TestSeries[];
  /** By section id; a section with no tests is not in it. */
  counts: Record<string, SectionCount>;
  /** Every package: the series it is sold under and whether it is on sale. */
  packages: { seriesSlug: string; onSale: boolean }[];
  check: SeriesCheck | null;
  /** What moving the student pages would change; null once they have moved, and when it could not be worked out. */
  move: MoveCheck | null;
  /** What the two checks found, in short: the Move button sends it back, and the press is refused once they find something else. */
  mark: string;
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
              <span className="text-[12px] text-gray-500">
                {d.pages.live ? "It starts as a draft: students see nothing of it until you make it live." : "It starts as a draft: students see nothing of it until you make it live and move the student pages to the series."}
              </span>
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
          <p className="mt-1.5 text-[11.5px] text-gray-500">
            A series that is put away is off this list{d.pages.live ? " and hidden from students" : ", and hidden from students once their pages read the series"}. Its tests, packages and results are kept, and it comes back as a draft.
          </p>
        </details>
      )}

      {!d.pages.live && (d.check || d.move) && <CheckCard d={d} />}
    </>
  );
}

/**
 * The one switch of this page: whether the student pages read the series
 * set here, or still work the old way. With the admin's own preview first.
 */
function StudentPagesCard({ d }: { d: SeriesListData }) {
  const { live, preview } = d.pages;
  const found = readiness(d);
  // The one CBT series where a Free tick also changes the test's own mark today (supabase/series.sql, series_set_free).
  const cbtHome = d.tree.find((s) => s.slug === "alp-cbt-2")?.name ?? null;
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
            <>
              <p className="mt-1 max-w-3xl text-[12.5px] leading-relaxed text-gray-600">
                Students still see the pages the old way: every published practice paper{LAUNCH.cbt ? ", Full Mock and CBT test" : " and Full Mock"}, opened by the kind of package a student holds
                {LAUNCH.cbt ? "" : " (published CBT tests too, at the address /cbt, which no menu or link leads to yet)"}. Names, order, opening days, free practice papers, a series’ status and new series set here are not shown
                to them yet. Look at the pages yourself first, then move everyone. You can go back at any time; nothing is deleted either way.
              </p>
              <p className="mt-1.5 max-w-3xl text-[12.5px] leading-relaxed text-gray-600">
                <strong className="font-semibold text-gray-800">Three things set here reach students today, before any move:</strong> a Free tick on a Full Mock (in the series of its own exam){cbtHome ? ` or on a CBT test (in “${cbtHome}”)` : ""}, anything saved on a package (its name, price, On sale and last day on the packages page, and what it opens: on the old pages by exam, not section by section, as its Packages tab says), and
                putting a series or a section away where a package marked “Selected sections” opens it.
              </p>
            </>
          )}
          {/* A database that needs the file run again says so at the top of the page and beside the button, not here. */}
          {!live && (found.known || (d.canEdit && (d.check || d.move))) && (
            <p className={`mt-1.5 text-[12.5px] font-semibold ${found.clean ? "text-green-800" : "text-amber-900"}`}>
              {!found.known
                ? "What the move would change could not be worked out just now, so the move is held back. Open this page again in a minute."
                : found.clean
                  ? "✓ Checked just now: if you move now, every student sees and can take the same tests as today. What changes is the look; it is described at the bottom of this page."
                  : found.rows > 0
                    ? `${things(found.rows)} would change for students if you moved now${found.setup > 0 ? `; the series’ set-up also differs from the old columns in ${found.setup === 1 ? "1 way" : `${found.setup} ways`}` : ""}. The list is at the bottom of this page${found.choice ? ", with what it does not cover" : ""}.`
                    : `Checked just now: if you move now, ${found.choice ? "a student with no package, and a holder of any one package, sees and can take the same tests as today, on the series their pages open on. More than one series would be open to the same student, so students holding more than one package were not checked together" : "every student sees and can take the same tests as today"}.${found.setup > 0 ? ` ${found.setup === 1 ? "1 difference is" : `${found.setup} differences are`} left in the set-up of the series.` : ""} The details are at the bottom of this page.`}
            </p>
          )}
        </div>
        {d.canEdit ? (
          <ActForm action={studentPagesAction} hidden={{ seen: d.mark }} className="flex flex-wrap items-center gap-2">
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
            ) : found.known ? (
              <AskButton
                value="live"
                ask={
                  found.rows > 0
                    ? `Move every student's pages to the test series now? The ${things(found.rows)} listed at the bottom of this page will change for students within a minute. You can go back at any time.`
                    : `Move every student's pages to the test series now? Checked just now: ${found.choice ? "a student with no package, and a holder of any one package, keeps the tests they see and can take today, on the series their pages open on; students holding more than one package were not checked together" : "every student keeps the tests they see and can take today"}. The names, order and packages set here start to show within a minute.${found.setup > 0 ? ` The ${found.setup === 1 ? "1 set-up difference" : `${found.setup} set-up differences`} listed at the bottom of this page ${found.setup === 1 ? "stays" : "stay"} as ${found.setup === 1 ? "it is" : "they are"}.` : ""} You can go back at any time.`
                }
                className={btnPrimary}
              >
                Move students to the series
              </AskButton>
            ) : (
              <span className="max-w-[13rem] text-[12px] leading-snug text-gray-500">The move is held back until the check can be made.</span>
            )}
          </ActForm>
        ) : (
          <p className="max-w-xs text-[12px] text-gray-500">Run supabase/series.sql again to use this switch.</p>
        )}
      </div>
    </section>
  );
}

/**
 * What the two checks found, put together: `known` only when both could be
 * made, `rows` the things students would notice, `setup` the kinds of
 * difference the database counts in the series' set-up (they reach
 * students only when they are also among the rows), `clean` when there is
 * neither.
 */
function readiness(d: SeriesListData): { known: boolean; clean: boolean; rows: number; setup: number; choice: boolean } {
  const known = d.check !== null && d.move !== null;
  const rows = d.move?.rows.length ?? 0;
  const setup = (d.check?.differs ?? []).filter((x) => x.count > 0).length;
  const choice = d.move?.choice === true;
  // More than one series open to the same student: the check then speaks for a holder of one package only, so no tick.
  return { known, clean: known && rows === 0 && setup === 0 && !choice, rows, setup, choice };
}

const things = (n: number) => (n === 1 ? "1 thing" : `${n} things`);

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
              <AskButton value="away" ask={putAwayAsk("series", s.name, d.pages.live)} className={btn}>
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
 * What moving the student pages would change, in full. Two lists: what
 * students would notice (worked out with the rules their pages use), and
 * where the series' set-up differs from the old columns (counted by the
 * database). Green only when both are empty and both could be made.
 */
function CheckCard({ d }: { d: SeriesListData }) {
  const found = readiness(d);
  const setup = (d.check?.differs ?? []).filter((x) => x.count > 0);
  const rows = d.move?.rows ?? [];
  const enrollments = d.check?.totals.activeEnrollments ?? 0;
  // The sign-up question is asked once more than one series is on offer to everyone; the check says so, and the Move button's mark carries it.
  const asked = d.move?.asked === true;

  if (found.clean && d.move) {
    const held = d.move.heldPackages;
    return (
      <div className="mt-8 rounded-xl border border-green-300 bg-green-50 px-4 py-3" id="move-check">
        <div className="text-[13.5px] font-bold text-green-900">✓ The move takes nothing away and adds nothing</div>
        <p className="mt-0.5 max-w-3xl text-[12.5px] leading-relaxed text-green-800">
          Worked out just now with the rules the student pages use, for a student with no package{held === 0 ? " (nobody holds a package now, so no holder was looked at)" : held === 1 ? " and for a holder of the 1 package somebody holds" : ` and for a holder of each of the ${held} packages somebody holds`}
          {enrollments > 0 && ` (${enrollments.toLocaleString("en-IN")} running ${enrollments === 1 ? "enrollment" : "enrollments"})`}: every practice paper, Full Mock and CBT test on the student pages today stays on the same
          student’s lists, and opens for the same students. The packages page lists the same packages{LAUNCH.freeMock ? " and keeps its free Full Mock box" : ""}, and the website says what it says today.
        </p>
        <p className="mt-1.5 max-w-3xl text-[12.5px] leading-relaxed text-green-800">
          <strong className="font-semibold">What does change is the look:</strong> tests take the names and order set here, a test added in the last 7 days carries a “New” tag, a lock names the package that opens it, packages are listed
          series by series, and a package of selected sections names the sections it opens{asked ? "; students are asked at sign-up, and on their profile, which exam they are preparing for." : "."}
        </p>
      </div>
    );
  }

  return (
    <div className="mt-8 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3" id="move-check">
      <div className="text-[13.5px] font-bold text-amber-950">{d.move ? "If you moved the student pages now" : "What the move would change could not be worked out"}</div>
      {!d.move && (
        <p className="mt-0.5 max-w-3xl text-[12.5px] leading-relaxed text-amber-900">
          The tests and packages could not all be read just now, so nothing is said here about what students would notice. Open this page again in a minute; the move is held back until this list shows.
        </p>
      )}
      {d.move && rows.length > 0 && (
        <>
          <p className="mt-0.5 max-w-3xl text-[12.5px] leading-relaxed text-amber-900">
            Student pages still work the old way. Worked out just now with the rules those pages use, these are the things students would notice on the day you move:
          </p>
          <ul className="mt-2 max-w-3xl divide-y divide-amber-200 border-t border-amber-200 text-[12.5px] text-amber-950">
            {rows.map((x) => (
              <li key={x.key} className="flex items-start gap-3 py-1.5">
                <div className="min-w-0 flex-1">
                  <div className="font-semibold">{x.label}</div>
                  {x.what && (
                    <div className="text-amber-900">
                      {x.what}
                      {x.examples.length > 0 && `: ${x.examples.map((name) => `“${name}”`).join(", ")}`}
                      {x.count !== null && x.count > x.examples.length && ` and ${(x.count - x.examples.length).toLocaleString("en-IN")} more`}
                    </div>
                  )}
                  {x.note && <div className="text-amber-800">{x.note}</div>}
                </div>
                {x.count !== null && <div className="shrink-0 pt-px text-right font-bold tabular-nums">{x.count.toLocaleString("en-IN")}</div>}
              </li>
            ))}
          </ul>
        </>
      )}
      {d.move && rows.length === 0 && (setup.length > 0 || d.move.choice) && (
        <p className="mt-0.5 max-w-3xl text-[12.5px] leading-relaxed text-amber-900">
          {d.move.choice
            ? "Worked out just now with the rules the student pages use: a student with no package, and a holder of any one package, would see and take the same tests as today, on the series their pages open on."
            : "Students would see and take the same tests as today."}
          {setup.length > 0 &&
            (setup.some((x) => x.key === "packages_differ" || x.key === "students_differ")
              ? " What is left is in the set-up of the series, below. No test changes for anyone on the day you move. But a package whose ticked sections differ from its kind goes by its ticks from that day: the lines on the dashboard, the Full Mocks page and the Full Mock scorecard that speak of packages follow the ticks at once, and so does the next paid test published in such a section. The rest can show later: when such a test is published, when a series that is not Live today is made Live, or when a kind of test hidden from students today is opened."
              : " What is left is in the set-up of the series, below. None of it shows on the day you move; it can show later: when such a test is published, when a series that is not Live today is made Live, or when a kind of test hidden from students today is opened.")}
        </p>
      )}
      {d.move?.choice && (
        <p className="mt-1.5 max-w-3xl text-[12.5px] leading-relaxed text-amber-900">
          <strong className="font-semibold text-amber-950">More than one series would be open to the same student.</strong> Their pages open on one of them (the series of their own package first), and that is the series this check
          looked at; another psycho-test series is one tap away at the top of their pages, and the CBT page shows one series only. A student who picked another series during an earlier move would open on that one. Two things are
          not covered here: a student holding more than one package (two packages together can open the pages on another series than either does alone, and the green free Full Mock box on the packages page can go with that), and
          the lines on the dashboard, the Full Mocks page and the Full Mock scorecard that speak of packages (they go by the series the pages open on).
        </p>
      )}
      {!d.check && (
        <p className="mt-1.5 max-w-3xl text-[12.5px] leading-relaxed text-amber-900">The database’s own count of the series’ set-up could not be read: run supabase/series.sql again, then open this page again.</p>
      )}
      {setup.length > 0 && (
        <>
          <p className={`${d.move && rows.length === 0 ? "mt-1.5" : "mt-3"} max-w-3xl text-[12.5px] font-semibold text-amber-950`}>Where the series’ set-up differs from the old columns (counted by the database)</p>
          <table className="mt-1 w-full max-w-3xl table-fixed text-[12.5px] text-amber-950">
            <colgroup>
              <col />
              <col className="w-20" />
            </colgroup>
            <tbody>
              {setup.map((x) => (
                <tr key={x.label} className="border-t border-amber-200">
                  <td className="py-1 pr-3">{x.label}</td>
                  <td className="py-1 text-right font-bold tabular-nums">{x.count.toLocaleString("en-IN")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </div>
  );
}
