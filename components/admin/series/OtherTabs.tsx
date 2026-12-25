import Link from "next/link";
import { saveSeriesAction, seriesCardAction } from "@/app/admin/(panel)/series/actions";
import type { Package } from "@/lib/packages";
import { onSale, rupees } from "@/lib/packages";
import type { LiveCheck } from "@/lib/series/panel";
import { publicPlaceOf } from "@/lib/series/public-map";
import { STATUS_LABEL, type SeriesStatus, type TestSeries } from "@/lib/series/types";
import { ActForm, AskButton } from "./RowsForm";
import { Chip, btn, btnPrimary, card, field, labelText, putAwayAsk } from "./ui";

// ---------------------------------------------------------------------------
// Students
// ---------------------------------------------------------------------------

export function StudentsTab({
  series,
  packages,
  holders,
  preparing,
  asked,
}: {
  series: TestSeries;
  packages: Package[];
  holders: Record<string, { all: number; running: number }>;
  /** How many students said they are preparing for this series; null: not known. */
  preparing: number | null;
  /** The student pages read the series, so new accounts are being asked. */
  asked: boolean;
}) {
  const mine = packages.filter((p) => p.exam === series.slug);
  const running = mine.reduce((n, p) => n + (holders[p.id]?.running ?? 0), 0);
  return (
    <>
      <p className="mt-4 max-w-3xl text-[12.5px] leading-relaxed text-gray-600">
        Who holds the packages of this series. A student holding two of them is counted under each. Open a list to see the students, give or remove a package, or download it for Excel and
        WhatsApp.
      </p>
      <div className={`${card} mt-3 overflow-hidden`}>
        <ul className="divide-y divide-gray-100">
          {mine.map((p) => {
            const h = holders[p.id] ?? { all: 0, running: 0 };
            return (
              <li key={p.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
                <div className="min-w-0 flex-1 basis-56">
                  <p className="truncate text-[14px] font-bold text-gray-900">{p.name}</p>
                  <p className="text-[12px] text-gray-500">
                    {rupees(p.priceInr)} · {onSale(p) ? "on sale" : "not on sale"}
                  </p>
                </div>
                <p className="text-[13px] text-gray-700">
                  <strong className="text-[18px] tabular-nums text-[#0d2a6b]">{h.running.toLocaleString("en-IN")}</strong> running
                  {h.all > h.running && <span className="text-gray-500"> · {(h.all - h.running).toLocaleString("en-IN")} expired</span>}
                </p>
                <span className="flex gap-2">
                  <Link href={`/admin/students?pkg=${p.slug}`} className={btn}>
                    See students
                  </Link>
                  <a href={`/admin/export/students?pkg=${p.slug}`} className={btn}>
                    Download (Excel)
                  </a>
                </span>
              </li>
            );
          })}
          {mine.length === 0 && <li className="px-4 py-8 text-center text-[13px] text-gray-500">No package is sold under this series yet, so nobody holds one.</li>}
        </ul>
        {mine.length > 0 && (
          <p className="border-t border-gray-100 bg-gray-50 px-4 py-2 text-[12px] text-gray-600">
            Together: <strong className="tabular-nums text-gray-900">{running.toLocaleString("en-IN")}</strong> running enrollments.
          </p>
        )}
      </div>

      {preparing !== null && (
        <div className={`${card} mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3`}>
          <div className="min-w-0 flex-1 basis-64">
            <p className="text-[14px] font-bold text-gray-900">Preparing for this exam, without a package of it</p>
            <p className="text-[12px] text-gray-500">
              They chose {series.name} when asked &quot;Which exam are you preparing for?&quot; and hold no running package of this series: the list to call or message.
              {!asked && " Students are asked at sign-up, and on their profile, once the student pages read the test series and there is more than one series to choose from."}
            </p>
          </div>
          <p className="text-[13px] text-gray-700">
            <strong className="text-[18px] tabular-nums text-[#0d2a6b]">{preparing.toLocaleString("en-IN")}</strong> chose this exam
          </p>
          <span className="flex gap-2">
            <Link href={`/admin/students?pkg=want:${series.slug}`} className={btn}>
              See students
            </Link>
            <a href={`/admin/export/students?pkg=want:${series.slug}`} className={btn}>
              Download (Excel)
            </a>
          </span>
        </div>
      )}

      <div className={`${card} mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3`}>
        <div className="min-w-0 flex-1 basis-64">
          <p className="text-[14px] font-bold text-gray-900">Students with no package at all</p>
          <p className="text-[12px] text-gray-500">Signed up, bought nothing, hold nothing: the list to call or message.</p>
        </div>
        <span className="flex gap-2">
          <Link href="/admin/students?pkg=none" className={btn}>
            See students
          </Link>
          <a href="/admin/export/students?pkg=none" className={btn}>
            Download (Excel)
          </a>
        </span>
      </div>
    </>
  );
}

// ---------------------------------------------------------------------------
// Results
// ---------------------------------------------------------------------------

export function ResultsTab({ series }: { series: TestSeries }) {
  const links =
    series.kind === "psycho"
      ? [
          { href: "/admin/results", title: "Results", text: "Every sitting of a practice paper and a Full Mock, with T-Scores, and the downloads for Excel." },
          { href: "/admin/analytics", title: "Analytics", text: "Activity day by day, how hard each paper is, and the questions students get wrong most." },
          { href: "/admin/reports", title: "Question reports", text: "What students have reported as wrong in a question." },
        ]
      : [
          { href: "/admin/cbt", title: "CBT tests", text: "Each test with its questions and how many students have taken it." },
          { href: "/admin/reports", title: "Question reports", text: "What students have reported as wrong in a question." },
        ];
  return (
    <>
      <p className="mt-4 max-w-3xl text-[12.5px] leading-relaxed text-gray-600">
        A result belongs to the test, not to the series it was opened from: a paper that sits in two series has one set of results. These pages show them.
      </p>
      <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {links.map((l) => (
          <Link key={l.href} href={l.href} className={`${card} block px-4 py-3.5 transition hover:border-[#0d2a6b] hover:shadow-md`}>
            <p className="text-[14.5px] font-extrabold text-[#0d2a6b]">{l.title} →</p>
            <p className="mt-1 text-[12.5px] leading-relaxed text-gray-600">{l.text}</p>
          </Link>
        ))}
      </div>
    </>
  );
}

// ---------------------------------------------------------------------------
// Settings
// ---------------------------------------------------------------------------

const STATUS_HELP: Record<SeriesStatus, string> = {
  draft: "Only the panel sees it. Use it while you are still putting the series together.",
  soon: "Students see its name with “Coming soon”, and cannot open any test.",
  live: "Students see it and can take its tests: free ones at once, the rest with a package. A test with an opening day waits for its day.",
};

const LEVEL = {
  ok: { mark: "✓", tone: "text-green-700" },
  warn: { mark: "!", tone: "text-amber-700" },
  stop: { mark: "✕", tone: "text-red-700" },
} as const;

export function SettingsTab({ series, headings, checklist, canEdit, studentsLive }: { series: TestSeries; headings: string[]; checklist: LiveCheck[]; canEdit: boolean; studentsLive: boolean }) {
  const hidden = { series: series.id, series_slug: series.slug, series_name: series.name };
  const toLookAt = checklist.filter((c) => c.level !== "ok").length;
  // Where the website names this series, if it does: what it says there follows the choice made here.
  const website = publicPlaceOf(series.slug);
  return (
    <div className="mt-4 grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,24rem)]">
      <ActForm action={saveSeriesAction} hidden={hidden} className={`${card} px-4 py-4`}>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block">
            <span className={labelText}>Name</span>
            <input name="name" required maxLength={120} defaultValue={series.name} className={field} />
          </label>
          <label className="block">
            <span className={labelText}>Name in Hindi</span>
            <input name="name_hi" maxLength={120} defaultValue={series.nameHi} className={field} lang="hi" />
          </label>
          <label className="block sm:col-span-2">
            <span className={labelText}>Listed under</span>
            <input name="heading" list="series-headings" maxLength={80} defaultValue={series.heading} className={field} />
            <datalist id="series-headings">
              {headings.map((h) => (
                <option key={h} value={h} />
              ))}
            </datalist>
          </label>
          <label className="block">
            <span className={labelText}>One line under the name (optional)</span>
            <input name="note" maxLength={300} defaultValue={series.note} placeholder="For the departmental GDCE exam" className={field} />
          </label>
          <label className="block">
            <span className={labelText}>The same line in Hindi</span>
            <input name="note_hi" maxLength={300} defaultValue={series.noteHi} className={field} lang="hi" />
          </label>
        </div>

        {!studentsLive && (
          <p className="mt-4 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[12px] leading-relaxed text-amber-900">
            Student pages still work the old way: what is saved in this form shows to students, and on the website, only once the student pages move to the series (the switch is on the{" "}
            <Link href="/admin/series" className="font-semibold underline">
              Test Series
            </Link>{" "}
            page). Until then they see every published test as before, whatever is chosen here.
          </p>
        )}

        <fieldset className="mt-5">
          <legend className={labelText}>{studentsLive ? "Who can see it now" : "Who can see it, once the student pages read the series"}</legend>
          <div className="grid gap-2 sm:grid-cols-3">
            {(["draft", "soon", "live"] as const).map((status) => (
              <label key={status} className="flex cursor-pointer items-start gap-2 rounded-xl border border-gray-200 px-3 py-2.5 text-[13px] text-gray-800 transition has-[:checked]:border-[#0d2a6b] has-[:checked]:bg-[#f5f8ff] has-[:checked]:shadow-sm">
                <input type="radio" name="status" value={status} defaultChecked={series.status === status} className="mt-0.5 h-4 w-4 accent-[#0d2a6b]" />
                <span>
                  <strong className="block">{STATUS_LABEL[status]}</strong>
                  <span className="text-[11.5px] leading-snug text-gray-500">{STATUS_HELP[status]}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        {website && (
          <p className="mt-2 text-[12px] leading-relaxed text-gray-500">
            <span aria-hidden="true">🌐</span> On the website this series has a card on the home page{website.pageFollows ? " and a page of its own (" : " (its guide is "}
            <a href={website.page} target="_blank" rel="noopener" className="font-semibold text-[#0d2a6b] underline underline-offset-2">
              {website.page}
            </a>
            ). While the student pages read the series, {website.pageFollows ? "both say" : "the card says"} what is chosen here: “Live”, open to everyone, is shown as “Available now”; anything else as “Coming soon”.
          </p>
        )}

        <label className="mt-4 flex items-start gap-2 text-[13px] text-gray-800">
          <input type="checkbox" name="own" defaultChecked={series.audience === "own"} className="mt-0.5 h-4 w-4 accent-[#0d2a6b]" />
          <span>
            <strong>Only its own students see it</strong>: hidden from everyone who does not hold a package that opens one of its sections. Leave unticked for a series anyone may find, try free and buy.
          </span>
        </label>

        {canEdit ? (
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <button type="submit" className={btnPrimary}>
              Save
            </button>
            {toLookAt > 0 && series.status !== "live" && (
              <span className="text-[12px] font-semibold text-amber-700">
                {toLookAt} {toLookAt === 1 ? "thing" : "things"} to look at before going live: see the list.
              </span>
            )}
          </div>
        ) : (
          <p className="mt-5 text-[12.5px] text-gray-500">Run supabase/series.sql again to change these.</p>
        )}
      </ActForm>

      <div className="space-y-4">
        <section className={`${card} px-4 py-4`}>
          <h2 className="flex items-center gap-2 text-[14px] font-extrabold text-gray-900">
            Before it goes live
            {toLookAt === 0 ? <Chip tone="green">Ready</Chip> : <Chip tone="amber">{toLookAt} to look at</Chip>}
          </h2>
          <ul className="mt-2.5 space-y-2">
            {checklist.map((c) => (
              <li key={c.text} className="flex gap-2 text-[12.5px] leading-relaxed text-gray-700">
                <span className={`mt-px w-4 shrink-0 text-center text-[13px] font-extrabold ${LEVEL[c.level].tone}`} aria-hidden="true">
                  {LEVEL[c.level].mark}
                </span>
                <span>{c.text}</span>
              </li>
            ))}
          </ul>
        </section>

        {canEdit && (
          <section className={`${card} px-4 py-4`}>
            <h2 className="text-[14px] font-extrabold text-gray-900">Copy or put away</h2>
            <ActForm action={seriesCardAction} hidden={hidden} className="mt-2.5 flex flex-wrap items-end gap-2">
              <label className="block min-w-0 flex-1 basis-48">
                <span className={labelText}>Name of the copy</span>
                <input name="copy_name" required maxLength={120} defaultValue={`${series.name} (copy)`} className={field} />
              </label>
              <button type="submit" name="do" value="copy" className={btn}>
                Make a copy
              </button>
              <p className="basis-full text-[11.5px] text-gray-500">Sections and their tests are copied, with names, order and free marks. Opening days and packages are not.</p>
            </ActForm>
            <ActForm action={seriesCardAction} hidden={hidden} className="mt-3 border-t border-gray-100 pt-3">
              {series.archived ? (
                <button type="submit" name="do" value="back" className={btn}>
                  Bring this series back
                </button>
              ) : (
                <AskButton value="away" ask={putAwayAsk("series", series.name, studentsLive)} className={btn}>
                  Put this series away
                </AskButton>
              )}
              <p className="mt-1.5 text-[11.5px] text-gray-500">Nothing is deleted: the tests stay in the Test Bank and every result is kept.</p>
            </ActForm>
          </section>
        )}
      </div>
    </div>
  );
}
