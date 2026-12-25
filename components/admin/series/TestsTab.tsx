import Link from "next/link";
import { rowsAction, sectionAction } from "@/app/admin/(panel)/series/actions";
import { BATTERIES } from "@/lib/wt/categories";
import type { Paged } from "@/lib/series/panel";
import { query } from "@/lib/series/panel";
import type { SectionCount } from "@/lib/series/store";
import { HOLDS_LABEL, type SeriesSection, type TestKind, type TestSeries } from "@/lib/series/types";
import { ActForm, AskButton, RowsForm } from "./RowsForm";
import { Chip, Pager, btn, btnDanger, btnIcon, btnPrimary, card, field, fieldInline, fieldSmall, labelText, needsTicks, putAwayAsk } from "./ui";

/** A test where it sits in the section, with what the page needs to draw its row. */
export interface TestRow {
  /** The placement's id. */
  id: string;
  position: number;
  /** The test's own name, as its page has it. */
  ownName: string;
  /** A line under the name: the test and kind of a paper, the group of a CBT test. */
  group: string;
  title: string;
  titleHi: string;
  isFree: boolean;
  /** The opening day as a datetime-local box wants it, in India; blank: open now. */
  opens: string;
  /** Opening day still to come. */
  later: boolean;
  published: boolean;
  editHref: string;
}

export interface TestsTabData {
  /** The section shown; null when the series has none left. */
  section: SeriesSection | null;
  rows: Paged<TestRow>;
  /** Tests in the section before any search. */
  inSection: number;
  /** Placed tests of this section that are still drafts on their own page. */
  drafts: number;
  search: string;
  battery: number | null;
  /** The packages that open the section shown. */
  openedBy: { slug: string; name: string; onSale: boolean; seriesSlug: string }[];
  /** The other sections that hold the same kind of test, where ticked tests can be sent; `series` is blank for this series' own. */
  sendTo: { id: string; name: string; series: string }[];
}

const NOUN: Record<TestKind, [string, string]> = { paper: ["paper", "papers"], mock: ["Full Mock", "Full Mocks"], cbt: ["CBT test", "CBT tests"] };

export function TestsTab({ series, counts, canEdit, studentsLive, d }: { series: TestSeries; counts: Record<string, SectionCount>; canEdit: boolean; studentsLive: boolean; d: TestsTabData }) {
  const sections = series.sections.filter((s) => !s.archived);
  const away = series.sections.filter((s) => s.archived);
  const base = `/admin/series/${series.slug}`;
  const hiddenSeries = { series: series.id, series_slug: series.slug, series_name: series.name };

  return (
    <>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        {sections.map((s) => {
          const on = s.id === d.section?.id;
          return (
            <Link
              key={s.id}
              href={`${base}?sec=${s.slug}`}
              aria-current={on ? "true" : undefined}
              className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-[13px] font-bold transition ${
                on ? "border-[#0d2a6b] bg-[#0d2a6b] text-white shadow-sm" : "border-gray-300 bg-white text-gray-700 hover:border-[#0d2a6b] hover:text-[#0d2a6b]"
              }`}
            >
              {s.name}
              <span className={`rounded-full px-1.5 text-[11px] tabular-nums ${on ? "bg-white/20" : "bg-gray-100 text-gray-600"}`}>{(counts[s.id]?.tests ?? 0).toLocaleString("en-IN")}</span>
            </Link>
          );
        })}
        {canEdit && (
          <details className="relative">
            <summary className="inline-flex cursor-pointer list-none items-center gap-1 rounded-full border border-dashed border-gray-400 px-3.5 py-1.5 text-[13px] font-semibold text-gray-600 marker:content-none hover:border-[#0d2a6b] hover:text-[#0d2a6b]">
              + Section
            </summary>
            <div className={`${card} absolute left-0 top-full z-20 mt-2 w-[min(22rem,calc(100vw-2.5rem))] p-4`}>
              <ActForm action={sectionAction} hidden={hiddenSeries} className="space-y-3">
                <label className="block">
                  <span className={labelText}>Name of the section</span>
                  <input name="name" required maxLength={80} placeholder="Free Tests" className={field} />
                </label>
                <label className="block">
                  <span className={labelText}>Name in Hindi</span>
                  <input name="name_hi" maxLength={80} placeholder="फ्री टेस्ट" className={field} lang="hi" />
                </label>
                {series.kind === "psycho" ? (
                  <label className="block">
                    <span className={labelText}>It holds</span>
                    <select name="holds" defaultValue="paper" className={field}>
                      <option value="paper">{HOLDS_LABEL.paper}</option>
                      <option value="mock">{HOLDS_LABEL.mock}</option>
                    </select>
                  </label>
                ) : (
                  <input type="hidden" name="holds" value="cbt" />
                )}
                <button type="submit" name="do" value="add" className={btnPrimary}>
                  Add the section
                </button>
              </ActForm>
            </div>
          </details>
        )}
      </div>

      {d.section ? (
        <SectionCard series={series} section={d.section} sections={sections} counts={counts} canEdit={canEdit} studentsLive={studentsLive} d={d} />
      ) : (
        <p className={`${card} mt-4 px-4 py-8 text-center text-[13px] text-gray-500`}>This series has no section yet. Add one with “+ Section”.</p>
      )}

      {away.length > 0 && canEdit && (
        <details className="mt-5">
          <summary className="cursor-pointer text-[12.5px] font-semibold text-gray-600">Sections put away ({away.length})</summary>
          <ul className={`${card} mt-2 divide-y divide-gray-100`}>
            {away.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center gap-3 px-4 py-2.5">
                <span className="min-w-0 flex-1 truncate text-[13px] font-semibold text-gray-700">
                  {s.name} <span className="font-normal text-gray-500">· {(counts[s.id]?.tests ?? 0).toLocaleString("en-IN")} tests kept in it</span>
                </span>
                <ActForm action={sectionAction} hidden={{ ...hiddenSeries, section: s.id, name: s.name }} className="flex flex-wrap items-center gap-2">
                  <button type="submit" name="do" value="back" className={btn}>
                    Bring back
                  </button>
                </ActForm>
              </li>
            ))}
          </ul>
        </details>
      )}
    </>
  );
}

function SectionCard({
  series,
  section,
  sections,
  counts,
  canEdit,
  studentsLive,
  d,
}: {
  series: TestSeries;
  section: SeriesSection;
  sections: SeriesSection[];
  counts: Record<string, SectionCount>;
  canEdit: boolean;
  studentsLive: boolean;
  d: TestsTabData;
}) {
  const base = `/admin/series/${series.slug}`;
  const c = counts[section.id] ?? { tests: 0, free: 0, later: 0 };
  const [one, many] = NOUN[section.holds];
  const index = sections.findIndex((s) => s.id === section.id);
  const hidden = { series: series.id, series_slug: series.slug, series_name: series.name, section: section.id };
  const filtered = d.search !== "" || d.battery !== null;
  const hrefOf = (page: number) => `${base}${query({ sec: section.slug, q: d.search, battery: d.battery ?? undefined, page: page > 1 ? page : undefined })}`;
  const addHref = `${base}/add?sec=${section.slug}`;

  return (
    <section className={`${card} mt-3`} aria-label={section.name}>
      <header className="flex flex-wrap items-start gap-x-4 gap-y-3 px-4 pt-4">
        <div className="min-w-0 flex-1 basis-72">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-[17px] font-extrabold tracking-tight text-gray-900">{section.name}</h2>
            <Chip tone="navy">{HOLDS_LABEL[section.holds]}</Chip>
            {section.isFree && <Chip tone="green">Whole section free</Chip>}
          </div>
          {section.nameHi && (
            <p className="text-[12.5px] text-gray-500" lang="hi">
              {section.nameHi}
            </p>
          )}
          <p className="mt-1.5 text-[12.5px] text-gray-600">
            <strong className="tabular-nums text-gray-900">{c.tests.toLocaleString("en-IN")}</strong> {c.tests === 1 ? one : many}
            {section.isFree ? " · all free" : ` · ${c.free.toLocaleString("en-IN")} free`}
            {c.later > 0 && ` · ${c.later.toLocaleString("en-IN")} still to open`}
            {d.drafts > 0 && <span className="font-semibold text-amber-700"> · {d.drafts} still a draft</span>}
          </p>
          <p className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[12px] text-gray-600">
            <span>Opened by:</span>
            {d.openedBy.map((p) => (
              <Link key={p.slug} href={`/admin/series/${p.seriesSlug}?tab=packages&open=${p.slug}#${p.slug}`} className="hover:opacity-80">
                <Chip tone={p.onSale ? "green" : "gray"} title={p.onSale ? "On sale" : "Not on sale"}>
                  {p.name}
                </Chip>
              </Link>
            ))}
            {d.openedBy.length === 0 &&
              (section.isFree ? (
                <span className="text-gray-500">no package needed</span>
              ) : (
                <Link href={`${base}?tab=packages`} className="font-semibold text-amber-700 underline">
                  no package yet: tick this section on a package
                </Link>
              ))}
          </p>
        </div>
        {canEdit && (
          <div className="flex shrink-0 items-center gap-1.5">
            <Link href={addHref} className={btnPrimary}>
              + Add tests
            </Link>
          </div>
        )}
      </header>

      {canEdit && (
        <details className="mx-4 mt-3 rounded-lg border border-gray-200 bg-gray-50/70 px-3 py-2 text-[12.5px]">
          <summary className="cursor-pointer font-semibold text-gray-600">Section settings: name, whole section free, order, put away</summary>
          <div className="mt-3 flex flex-wrap items-start gap-x-8 gap-y-4 pb-1">
            <ActForm action={sectionAction} hidden={hidden} className="grid max-w-xl flex-1 basis-80 gap-3 sm:grid-cols-2">
              <label className="block">
                <span className={labelText}>Name</span>
                <input name="name" required maxLength={80} defaultValue={section.name} className={field} />
              </label>
              <label className="block">
                <span className={labelText}>Name in Hindi</span>
                <input name="name_hi" maxLength={80} defaultValue={section.nameHi} className={field} lang="hi" />
              </label>
              <label className="flex items-start gap-2 text-[13px] text-gray-800 sm:col-span-2">
                <input type="checkbox" name="is_free" defaultChecked={section.isFree} className="mt-0.5 h-4 w-4" />
                <span>
                  <strong>Whole section free</strong>: every test in it is free for any signed-in student, the ones added later too. A test with an opening day still waits for its day.
                  {!studentsLive && " This tick counts once the student pages read the series."}
                </span>
              </label>
              <div className="sm:col-span-2">
                <button type="submit" name="do" value="save" className={btn}>
                  Save the section
                </button>
              </div>
            </ActForm>
            <div className="space-y-3">
              <ActForm action={sectionAction} hidden={{ ...hidden, name: section.name }} quiet className="flex flex-wrap items-center gap-1.5">
                <span className={`${labelText} mb-0 basis-full`}>Its place among the sections</span>
                <button type="submit" name="do" value="up" disabled={index <= 0} className={btn}>
                  ← Earlier
                </button>
                <button type="submit" name="do" value="down" disabled={index === sections.length - 1} className={btn}>
                  Later →
                </button>
              </ActForm>
              <ActForm action={sectionAction} hidden={{ ...hidden, name: section.name }}>
                <AskButton value="away" ask={putAwayAsk("section", section.name, studentsLive)} className={btn}>
                  Put this section away
                </AskButton>
              </ActForm>
            </div>
          </div>
        </details>
      )}

      <form method="get" action={base} className="mt-3 flex flex-wrap items-center gap-2 px-4">
        <input type="hidden" name="sec" value={section.slug} />
        <input type="search" name="q" defaultValue={d.search} placeholder={`Search these ${many}`} aria-label={`Search these ${many}`} className={`${fieldInline} w-56 max-w-full`} />
        {section.holds === "paper" && (
          <select key={d.battery ?? ""} name="battery" defaultValue={d.battery ?? ""} aria-label="Test" className={fieldInline}>
            <option value="">All 5 tests</option>
            {BATTERIES.map((b) => (
              <option key={b.id} value={b.id}>
                {b.title}
              </option>
            ))}
          </select>
        )}
        <button type="submit" className={btn}>
          Find
        </button>
        {filtered && (
          <Link href={`${base}?sec=${section.slug}`} className="text-[12.5px] font-semibold text-[#0d2a6b] underline">
            Show all
          </Link>
        )}
        <span className="ml-auto text-[12px] tabular-nums text-gray-500">
          {d.rows.total === 0 ? "None" : `${d.rows.from.toLocaleString("en-IN")}–${d.rows.to.toLocaleString("en-IN")} of ${d.rows.total.toLocaleString("en-IN")}`}
          {filtered && ` found (of ${d.inSection.toLocaleString("en-IN")})`}
        </span>
      </form>

      {d.inSection === 0 ? (
        <div className="m-4 rounded-xl border-2 border-dashed border-gray-300 px-4 py-10 text-center">
          <p className="text-[14px] font-bold text-gray-800">No {many} in this section yet</p>
          <p className="mt-1 text-[12.5px] text-gray-500">Tests are made once in the Test Bank and placed here. The same test can sit in other series too.</p>
          {canEdit && (
            <Link href={addHref} className={`${btnPrimary} mt-4`}>
              + Add tests from the Test Bank
            </Link>
          )}
        </div>
      ) : d.rows.total === 0 ? (
        <p className="px-4 py-8 text-center text-[13px] text-gray-500">Nothing in this section matches the search.</p>
      ) : (
        <div className="px-4 pb-1 pt-3">
          <RowsForm
            key={`${section.id}:${d.rows.page}:${d.search}:${d.battery ?? ""}`}
            action={rowsAction}
            hidden={{
              series_slug: series.slug,
              series_name: series.name,
              section: section.id,
              section_name: section.name,
              was: JSON.stringify(Object.fromEntries(d.rows.rows.map((r) => [r.id, [r.title, r.titleHi, r.opens, r.isFree, r.position]]))),
            }}
            primary={
              canEdit ? (
                <button type="submit" name="do" value="save" className={btnPrimary}>
                  Save changes
                </button>
              ) : (
                <span className="text-[12.5px] text-gray-500">Run supabase/series.sql again to change these.</span>
              )
            }
            bar={
              canEdit ? (
                <>
                  <button type="submit" name="do" value="free" className={`${btn} ${needsTicks}`}>
                    Make free
                  </button>
                  <button type="submit" name="do" value="paid" className={`${btn} ${needsTicks}`}>
                    Make paid
                  </button>
                  <span className="inline-flex items-center gap-1">
                    <input type="datetime-local" name="bulk_opens" aria-label="Opening day for the ticked tests" className={`${fieldInline} w-[11.5rem]`} />
                    <button type="submit" name="do" value="opens" className={`${btn} ${needsTicks}`} title="Give the ticked tests this opening day">
                      Set day
                    </button>
                  </span>
                  <button type="submit" name="do" value="clear" className={`${btn} ${needsTicks}`} title="Remove the opening day of the ticked tests">
                    Open now
                  </button>
                  {/* Where the ticked tests go: kept together, so the bar breaks before this group and not inside it. */}
                  <span className="flex w-full min-w-0 flex-wrap items-center gap-2 sm:inline-flex sm:w-auto">
                    {d.sendTo.length > 0 && (
                      <span className="flex w-full min-w-0 flex-wrap items-center gap-1 sm:inline-flex sm:w-auto">
                        {/* Another series' section is named with its series: once chosen, the list shows only that line. */}
                        <select name="send_to" defaultValue="" aria-label="The section to send the ticked tests to" className={`${fieldInline} w-full min-w-0 sm:w-auto sm:max-w-[20rem]`}>
                          <option value="">Send to…</option>
                          {d.sendTo.some((s) => !s.series) && (
                            <optgroup label="This series">
                              {d.sendTo
                                .filter((s) => !s.series)
                                .map((s) => (
                                  <option key={s.id} value={s.id}>
                                    {s.name}
                                  </option>
                                ))}
                            </optgroup>
                          )}
                          {d.sendTo.some((s) => s.series) && (
                            <optgroup label="Other series">
                              {d.sendTo
                                .filter((s) => s.series)
                                .map((s) => (
                                  <option key={s.id} value={s.id}>
                                    {s.series} › {s.name}
                                  </option>
                                ))}
                            </optgroup>
                          )}
                        </select>
                        <button type="submit" name="do" value="copy" className={`${btn} ${needsTicks}`} title="Place the ticked tests in that section as well, with their free mark and opening day; within this series with their names too">
                          Copy
                        </button>
                        <AskButton
                          value="move"
                          unless="send_to"
                          ask="Move the ticked tests to the chosen section? They are taken out of this one. The tests themselves, and every result on them, are kept."
                          className={`${btn} ${needsTicks}`}
                          title="Place the ticked tests in that section, as Copy does, and take them out of this one"
                        >
                          Move
                        </AskButton>
                      </span>
                    )}
                    <AskButton value="remove" ask="Take the ticked tests out of this section? The tests themselves, and every result on them, are kept in the Test Bank." className={`${btnDanger} ${needsTicks}`}>
                      Take out
                    </AskButton>
                  </span>
                </>
              ) : undefined
            }
          >
            {/* Until the database has the newest functions the rows are for reading only. */}
            <fieldset disabled={!canEdit} className="min-w-0">
              <div className="hidden grid-cols-[1.5rem_3.6rem_minmax(0,1fr)_minmax(0,1.15fr)_3.6rem_12rem_4rem] items-center gap-x-3 border-b border-gray-200 pb-2 text-[11px] font-bold uppercase tracking-wide text-gray-500 lg:grid">
                <input type="checkbox" data-pick-all="" aria-label="Tick every test on this page" className="h-4 w-4" />
                <span>Place</span>
                <span>Test</span>
                <span>Name in this series</span>
                <span>Free</span>
                <span>Opens on</span>
                <span className="text-right">Move</span>
              </div>
              <label className="flex items-center gap-2 border-b border-gray-200 pb-2 text-[12px] font-semibold text-gray-600 lg:hidden">
                <input type="checkbox" data-pick-all="" className="h-4 w-4" /> Tick every test on this page
              </label>
              <ul>
                {d.rows.rows.map((r) => (
                  <li
                    key={r.id}
                    className="grid grid-cols-[1.5rem_3.6rem_minmax(0,1fr)] items-start gap-x-3 gap-y-2 border-b border-gray-100 py-2.5 has-[input[name=ids]:checked]:bg-[#f5f8ff] lg:grid-cols-[1.5rem_3.6rem_minmax(0,1fr)_minmax(0,1.15fr)_3.6rem_12rem_4rem] lg:items-center"
                  >
                    <input type="checkbox" name="ids" value={r.id} aria-label={`Tick ${r.title || r.ownName}`} className="mt-1.5 h-4 w-4 lg:mt-0" />
                    <input type="number" name={`p:${r.id}`} defaultValue={r.position} min={1} aria-label={`Place of ${r.title || r.ownName}`} title="Type a place and save to move the test there" className={`${fieldSmall} px-1.5 text-center tabular-nums`} />
                    <div className="min-w-0">
                      <Link href={r.editHref} className="block truncate text-[13px] font-semibold text-gray-900 hover:text-[#0d2a6b] hover:underline" title={`Open ${r.ownName}`}>
                        {r.ownName}
                      </Link>
                      <p className="flex flex-wrap items-center gap-1.5 text-[11.5px] text-gray-500">
                        {r.group && <span className="truncate">{r.group}</span>}
                        {!r.published && (
                          <Chip tone="amber" title="Its own page is not published: students cannot see it yet">
                            Draft
                          </Chip>
                        )}
                        {r.later && <Chip tone="navy">Opens later</Chip>}
                      </p>
                    </div>
                    <div className="col-span-3 grid gap-1.5 sm:grid-cols-2 lg:col-span-1">
                      <input name={`t:${r.id}`} defaultValue={r.title} maxLength={160} placeholder="Same name" aria-label={`Name of ${r.ownName} in this series`} className={fieldSmall} />
                      <input name={`th:${r.id}`} defaultValue={r.titleHi} maxLength={160} placeholder="हिंदी नाम" aria-label={`Hindi name of ${r.ownName} in this series`} className={fieldSmall} lang="hi" />
                    </div>
                    {/* On a phone the free tick and the opening day share one line under the names; on a wide screen each is a column of the table. */}
                    <div className="col-span-3 flex flex-wrap items-center gap-x-5 gap-y-2 lg:contents">
                      <label className="flex items-center gap-1.5 text-[12.5px] font-semibold text-gray-700" title={section.isFree ? "The whole section is free, whatever this says" : undefined}>
                        <input type="checkbox" name={`f:${r.id}`} defaultChecked={r.isFree} className="h-4 w-4 accent-green-600" />
                        <span className="lg:sr-only">Free</span>
                      </label>
                      <div className="flex min-w-0 items-center gap-2">
                        <span className="text-[11.5px] font-semibold text-gray-500 lg:hidden">Opens</span>
                        <input type="datetime-local" name={`o:${r.id}`} defaultValue={r.opens} aria-label={`Opening day of ${r.title || r.ownName}`} className={`${fieldSmall} w-[11.5rem]`} />
                      </div>
                    </div>
                    <div className="col-span-3 flex justify-end gap-1 lg:col-span-1">
                      <button type="submit" name="do" value={`up:${r.id}`} disabled={r.position <= 1} className={btnIcon} title="Up one place" aria-label={`Move ${r.title || r.ownName} up`}>
                        ↑
                      </button>
                      <button type="submit" name="do" value={`down:${r.id}`} disabled={r.position >= d.inSection} className={btnIcon} title="Down one place" aria-label={`Move ${r.title || r.ownName} down`}>
                        ↓
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </fieldset>
          </RowsForm>
        </div>
      )}

      {d.inSection > 0 && (
        <footer className="flex flex-wrap items-center gap-3 px-4 py-3">
          <Pager page={d.rows.page} pages={d.rows.pages} hrefOf={hrefOf} />
          <p className="ml-auto max-w-xl text-right text-[11.5px] leading-relaxed text-gray-500">
            Blank name: the test&apos;s own name is shown. Blank opening day: open as soon as the series is live. A day still to come keeps the test closed until then, for package holders and free tests too
            {studentsLive ? "." : " (it counts once the student pages read the series)."} Times are Indian time.
          </p>
        </footer>
      )}
    </section>
  );
}
