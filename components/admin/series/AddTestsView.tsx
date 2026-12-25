import Link from "next/link";
import { AdminNotice } from "@/components/admin/AdminNotice";
import { addTestsAction } from "@/app/admin/(panel)/series/actions";
import { BATTERIES } from "@/lib/wt/categories";
import { query, type Paged } from "@/lib/series/panel";
import { HOLDS_LABEL, type SeriesSection, type TestSeries } from "@/lib/series/types";
import { RowsForm } from "./RowsForm";
import { Chip, Crumbs, Pager, SetupNotice, btn, btnPrimary, card, fieldInline, fieldSmall, needsTicks } from "./ui";

/** A test of the bank that could go into the section. */
export interface PickRow {
  id: string;
  name: string;
  group: string;
  published: boolean;
  /** Where it already sits: "ALP · Practice Tests". */
  placed: string[];
}

export interface AddTestsData {
  series: TestSeries;
  section: SeriesSection;
  rows: Paged<PickRow>;
  /** Tests of this kind not yet in the section, before any search. */
  candidates: number;
  search: string;
  battery: number | null;
  /** Only tests that sit in no series at all. */
  unplacedOnly: boolean;
  canEdit: boolean;
  error?: string;
}

export function AddTestsView({ d }: { d: AddTestsData }) {
  const { series, section } = d;
  const back = `/admin/series/${series.slug}?sec=${section.slug}`;
  const here = `/admin/series/${series.slug}/add`;
  const filtered = d.search !== "" || d.battery !== null || d.unplacedOnly;
  const hrefOf = (page: number) => `${here}${query({ sec: section.slug, q: d.search, battery: d.battery ?? undefined, show: d.unplacedOnly ? "unplaced" : undefined, page: page > 1 ? page : undefined })}`;

  return (
    <>
      <Crumbs items={[{ href: "/admin/series", label: "Test Series" }, { href: back, label: series.name }, { label: section.name }]} />
      <h1 className="text-[22px] font-extrabold tracking-tight text-gray-900">Add tests to {section.name}</h1>
      <p className="mt-0.5 max-w-3xl text-[13px] text-gray-600">
        Tick the {HOLDS_LABEL[section.holds].toLowerCase()} to place in <strong>{series.name}</strong>. They go to the end of the section, in the order shown here; a test already in the
        section is not listed. Nothing is copied: it is the same test, with the same results.
      </p>
      <AdminNotice error={d.error} />
      {!d.canEdit && <SetupNotice again />}

      <section className={`${card} mt-4`}>
        <form method="get" action={here} className="flex flex-wrap items-center gap-2 px-4 pt-4">
          <input type="hidden" name="sec" value={section.slug} />
          <input type="search" name="q" defaultValue={d.search} placeholder="Search by name" aria-label="Search by name" className={`${fieldInline} w-56 max-w-full`} />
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
          <label className="flex items-center gap-1.5 text-[12.5px] font-semibold text-gray-700">
            <input type="checkbox" name="show" value="unplaced" defaultChecked={d.unplacedOnly} className="h-4 w-4" />
            Only tests in no series
          </label>
          <button type="submit" className={btn}>
            Find
          </button>
          {filtered && (
            <Link href={`${here}?sec=${section.slug}`} className="text-[12.5px] font-semibold text-[#0d2a6b] underline">
              Show all
            </Link>
          )}
          <span className="ml-auto text-[12px] tabular-nums text-gray-500">
            {d.rows.total === 0 ? "None" : `${d.rows.from.toLocaleString("en-IN")}–${d.rows.to.toLocaleString("en-IN")} of ${d.rows.total.toLocaleString("en-IN")}`}
            {filtered && ` found (of ${d.candidates.toLocaleString("en-IN")})`}
          </span>
        </form>

        {d.rows.total === 0 ? (
          <p className="px-4 py-10 text-center text-[13px] text-gray-500">
            {d.candidates === 0 ? `Every one of the ${HOLDS_LABEL[section.holds].toLowerCase()} is already in this section. Make new ones in the Test Bank.` : "Nothing matches the search."}
          </p>
        ) : (
          <div className="px-4 pb-1 pt-3">
            <RowsForm
              key={`${d.rows.page}:${d.search}:${d.battery ?? ""}:${d.unplacedOnly}`}
              action={addTestsAction}
              hidden={{ series_slug: series.slug, series_name: series.name, section: section.id, section_slug: section.slug, section_name: section.name }}
              bar={
                <>
                  {d.canEdit && (
                    <button type="submit" name="do" value="add" className={`${btnPrimary} ${needsTicks}`}>
                      Add to {section.name}
                    </button>
                  )}
                  <Link href={back} className={btn}>
                    Back to the section
                  </Link>
                  {d.rows.pages > 1 && <span className="text-[11.5px] text-gray-500">Add from this page before you go to the next: ticks do not carry over.</span>}
                </>
              }
            >
              <label className="flex items-center gap-2 border-b border-gray-200 pb-2 text-[12px] font-semibold text-gray-600">
                <input type="checkbox" data-pick-all="" className="h-4 w-4" /> Tick every test on this page
              </label>
              <ul>
                {d.rows.rows.map((r) => (
                  <li key={r.id} className="border-b border-gray-100 has-[:checked]:bg-[#f5f8ff]">
                    <label className="flex cursor-pointer items-start gap-3 py-2.5">
                      <input type="checkbox" name="ids" value={r.id} className="mt-0.5 h-4 w-4" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13px] font-semibold text-gray-900">{r.name}</span>
                        <span className="flex flex-wrap items-center gap-1.5 text-[11.5px] text-gray-500">
                          {r.group && <span>{r.group}</span>}
                          {!r.published && (
                            <Chip tone="amber" title="Its own page is not published: students cannot see it yet">
                              Draft
                            </Chip>
                          )}
                        </span>
                      </span>
                      <span className="flex max-w-[50%] shrink-0 flex-wrap justify-end gap-1">
                        {r.placed.length === 0 ? <Chip tone="red">In no series</Chip> : r.placed.map((where) => <Chip key={where}>{where}</Chip>)}
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
            </RowsForm>
          </div>
        )}
        <footer className="px-4 py-3">
          <Pager page={d.rows.page} pages={d.rows.pages} hrefOf={hrefOf} />
        </footer>
      </section>
    </>
  );
}
