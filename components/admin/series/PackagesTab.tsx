import Link from "next/link";
import { packageAction } from "@/app/admin/(panel)/series/actions";
import { KIND_LABEL, onSale, rupees, validityText, type Package } from "@/lib/packages";
import { HOLDS_LABEL, type TestSeries } from "@/lib/series/types";
import { ActForm } from "./RowsForm";
import { Chip, btn, btnPrimary, card, field, labelText } from "./ui";

export interface PackagesTabData {
  /** Every package of the portal. */
  packages: Package[];
  /** The sections each package opens, by package id. */
  ticks: Record<string, string[]>;
  /** How many students hold each package, by package id. */
  holders: Record<string, { all: number; running: number }>;
  /** The slug of the package whose form starts open; the rest start closed. */
  open?: string;
}

export function PackagesTab({ series, tree, canEdit, studentsLive, d }: { series: TestSeries; tree: TestSeries[]; canEdit: boolean; studentsLive: boolean; d: PackagesTabData }) {
  const mine = d.packages.filter((p) => p.exam === series.slug);
  const ownSections = new Set(series.sections.map((s) => s.id));
  const guests = d.packages.filter((p) => p.exam !== series.slug && (d.ticks[p.id] ?? []).some((id) => ownSections.has(id)));
  const seriesName = new Map(tree.map((s) => [s.slug, s.name]));

  return (
    <>
      <p className="mt-4 max-w-3xl text-[12.5px] leading-relaxed text-gray-600">
        A package is what a student buys or the institute gives: a price, how long it lasts, and the sections it opens. One package can open sections of more than one series, so the same
        tests need not be sold twice. Press Edit on a package to change it.
      </p>
      <p className="mt-1.5 max-w-3xl text-[12.5px] leading-relaxed text-gray-600">
        <strong className="font-semibold text-gray-800">A package saved here changes for students at once{studentsLive ? "" : ", on the old pages too"}:</strong> its name, price, On sale and last day as the packages page shows them, and
        what it opens, also for the students who hold it now. A student who already holds it keeps the end date they have: a new last day neither shortens nor lengthens it.
      </p>
      {!studentsLive && (
        <p className="mt-1.5 max-w-3xl text-[12.5px] leading-relaxed text-gray-600">
          <strong className="font-semibold text-gray-800">On the old pages a package opens tests by exam, not section by section.</strong> A ticked practice section opens every practice paper made for that series’ own exam, a ticked Full
          Mock section every Full Mock made for it, and a package that opens either also opens every paid CBT test. A ticked CBT section opens no test there; nor does a section of a series that holds copies of another exam’s tests open
          those copies. The old packages page lists only the packages made for the ALP exam. Section by section starts when the student pages read the series.
        </p>
      )}

      <div className="mt-3 space-y-4">
        {mine.map((p) => (
          <PackageCard key={p.id} series={series} tree={tree} pkg={p} ticked={d.ticks[p.id] ?? []} holders={d.holders[p.id]} canEdit={canEdit} open={d.open === p.slug} />
        ))}
        {mine.length === 0 && <p className={`${card} px-4 py-8 text-center text-[13px] text-gray-500`}>No package is sold under this series yet.</p>}
      </div>

      {guests.length > 0 && (
        <section className="mt-6">
          <h2 className="text-[11px] font-bold uppercase tracking-[0.1em] text-gray-500">Packages of other series that open sections here</h2>
          <ul className={`${card} mt-2 divide-y divide-gray-100`}>
            {guests.map((p) => {
              const here = series.sections.filter((s) => (d.ticks[p.id] ?? []).includes(s.id));
              return (
                <li key={p.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2.5 text-[13px]">
                  <Link href={`/admin/series/${p.exam}?tab=packages&open=${p.slug}#${p.slug}`} className="font-semibold text-[#0d2a6b] hover:underline">
                    {p.name}
                  </Link>
                  <span className="text-[12px] text-gray-500">of {seriesName.get(p.exam) ?? p.exam}</span>
                  <span className="ml-auto flex flex-wrap gap-1">
                    {here.map((s) => (
                      <Chip key={s.id} tone="navy">
                        {s.name}
                      </Chip>
                    ))}
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {canEdit && (
        <details className={`${card} mt-6 open:pb-4`}>
          <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 text-[13.5px] font-bold text-[#0d2a6b] marker:content-none">
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#0d2a6b] text-[15px] leading-none text-white" aria-hidden="true">
              +
            </span>
            New package for {series.name}
          </summary>
          <ActForm action={packageAction} hidden={{ series: series.id, series_slug: series.slug }} className="border-t border-gray-100 px-4 pt-4">
            <Fields series={series} tree={tree} ticked={[]} />
            <div className="mt-4 flex items-center gap-3">
              <button type="submit" name="do" value="create" className={btnPrimary}>
                Create the package
              </button>
              <span className="text-[12px] text-gray-500">Leave “On sale” unticked to prepare it first.</span>
            </div>
          </ActForm>
        </details>
      )}
    </>
  );
}

function PackageCard({ series, tree, pkg, ticked, holders, canEdit, open }: { series: TestSeries; tree: TestSeries[]; pkg: Package; ticked: string[]; holders?: { all: number; running: number }; canEdit: boolean; open: boolean }) {
  const h = holders ?? { all: 0, running: 0 };
  const on = new Set(ticked);
  // Ticked "On sale", but its last day has gone by: it is no longer sold.
  const ended = pkg.isPublished && !onSale(pkg);
  // What it opens, in words: the sections of this series by name and first, then those of another series with the series' name.
  const opens = [series, ...tree.filter((s) => s.id !== series.id && !s.archived)].flatMap((s) =>
    s.sections.filter((x) => !x.archived && on.has(x.id)).map((x) => ({ id: x.id, label: s.id === series.id ? x.name : `${s.name} · ${x.name}`, guest: s.id !== series.id })),
  );
  return (
    <details id={pkg.slug} open={open} className={`${card} group scroll-mt-24`}>
      <summary className="flex cursor-pointer list-none flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3 marker:content-none">
        <span className="text-[16px] font-extrabold tracking-tight text-gray-900">{pkg.name}</span>
        {ended ? (
          <Chip tone="amber" title="Its last day has gone by: it is no longer sold, whatever the On sale tick says">
            Last day passed
          </Chip>
        ) : (
          <Chip tone={pkg.isPublished ? "green" : "gray"}>{pkg.isPublished ? "On sale" : "Not on sale"}</Chip>
        )}
        <span className="text-[14px] font-extrabold tabular-nums text-[#0d2a6b]">{rupees(pkg.priceInr)}</span>
        {pkg.mrpInr !== null && pkg.mrpInr > pkg.priceInr && <span className="text-[12px] tabular-nums text-gray-400 line-through">{rupees(pkg.mrpInr)}</span>}
        <span className="text-[12px] text-gray-500">{validityText(pkg)}</span>
        <span className="ml-auto flex flex-wrap items-center gap-2 text-[12px] text-gray-600">
          <span>
            <strong className="tabular-nums text-gray-900">{h.running.toLocaleString("en-IN")}</strong> running
            {h.all > h.running && ` · ${(h.all - h.running).toLocaleString("en-IN")} expired`}
          </span>
          <Link href={`/admin/students?pkg=${pkg.slug}`} className={btn}>
            See students
          </Link>
          <span className={`${btn} group-open:border-[#0d2a6b] group-open:text-[#0d2a6b]`}>
            <span className="group-open:hidden">{canEdit ? "Edit ▾" : "More ▾"}</span>
            <span className="hidden group-open:inline">Close ▴</span>
          </span>
        </span>
        <span className="flex basis-full flex-wrap items-center gap-1.5 text-[12px] text-gray-600">
          <span>Opens:</span>
          {opens.map((o) => (
            <Chip key={o.id} tone={o.guest ? "plain" : "navy"}>
              {o.label}
            </Chip>
          ))}
          {opens.length === 0 && <span className="font-semibold text-amber-700">nothing yet: tick its sections</span>}
          <span className="text-[11.5px] text-gray-400">· {KIND_LABEL[pkg.kind]}</span>
        </span>
      </summary>
      {canEdit ? (
        <ActForm action={packageAction} hidden={{ series: series.id, series_slug: series.slug, package: pkg.id, package_series: pkg.seriesId ?? "" }} className="border-t border-gray-100 px-4 py-4">
          <Fields series={series} tree={tree} pkg={pkg} ticked={ticked} />
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button type="submit" name="do" value="save" className={btnPrimary}>
              Save the package
            </button>
            <Link href={`/admin/packages/${pkg.slug}`} className="text-[12px] font-semibold text-gray-500 underline">
              Delete it
            </Link>
          </div>
        </ActForm>
      ) : (
        <p className="border-t border-gray-100 px-4 py-3 text-[12.5px] text-gray-500">
          Run supabase/series.sql again to edit it here. Until then:{" "}
          <Link href={`/admin/packages/${pkg.slug}`} className="font-semibold text-[#0d2a6b] underline">
            the old package form
          </Link>
          .
        </p>
      )}
    </details>
  );
}

function Fields({ series, tree, pkg, ticked }: { series: TestSeries; tree: TestSeries[]; pkg?: Package; ticked: string[] }) {
  const on = new Set(ticked);
  const others = tree.filter((s) => s.id !== series.id && !s.archived && s.sections.some((x) => !x.archived));
  const openElsewhere = others.some((s) => s.sections.some((x) => on.has(x.id)));
  // Ticks on sections that are put away are carried along unseen, so bringing a section back brings them back too.
  const shownIds = new Set([series, ...others].flatMap((s) => s.sections.filter((x) => !x.archived).map((x) => x.id)));
  const carried = ticked.filter((id) => !shownIds.has(id));

  return (
    <div className="grid gap-x-6 gap-y-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
      <div className="grid content-start gap-3 sm:grid-cols-2">
        <label className="block">
          <span className={labelText}>Name</span>
          <input name="name" required maxLength={120} defaultValue={pkg?.name ?? ""} placeholder="Practice + Full Mock" className={field} />
        </label>
        <label className="block">
          <span className={labelText}>Name in Hindi</span>
          <input name="name_hi" maxLength={120} defaultValue={pkg?.nameHi ?? ""} placeholder="प्रैक्टिस + फुल मॉक" className={field} lang="hi" />
        </label>
        <label className="block">
          <span className={labelText}>Price (₹)</span>
          <input name="price_inr" type="number" min={0} required defaultValue={pkg?.priceInr ?? ""} placeholder="0 for a free package" className={field} />
        </label>
        <label className="block">
          <span className={labelText}>MRP (₹), shown struck out</span>
          <input name="mrp_inr" type="number" min={0} defaultValue={pkg?.mrpInr ?? ""} placeholder="blank: none" className={field} />
        </label>
        <label className="block">
          <span className={labelText}>Lasts (days from purchase)</span>
          <input name="validity_days" type="number" min={1} defaultValue={pkg?.validityDays ?? ""} placeholder="blank: no limit of days" className={field} />
        </label>
        <label className="block">
          <span className={labelText}>Ends on (last day)</span>
          <input name="valid_till" type="date" defaultValue={pkg?.validTill ?? ""} className={field} />
        </label>
        <p className="-mt-1.5 text-[11.5px] leading-relaxed text-gray-500 sm:col-span-2">
          Fill days, a last day, both or neither. With both, whichever comes first ends it. After the last day the package is no longer sold. Students who already hold it keep the end date they have.
        </p>
        <label className="block sm:col-span-2">
          <span className={labelText}>Description (shown on the packages page)</span>
          <textarea name="description" rows={2} maxLength={600} defaultValue={pkg?.description ?? ""} className={field} />
        </label>
        <label className="block">
          <span className={labelText}>Order in the list</span>
          <input name="sort_order" type="number" defaultValue={pkg?.sortOrder ?? 0} className={field} />
        </label>
        <label className="flex items-center gap-2 self-end pb-2 text-[13px] font-semibold text-gray-800">
          <input type="checkbox" name="is_published" defaultChecked={pkg?.isPublished ?? false} className="h-4 w-4 accent-green-600" />
          On sale
        </label>
      </div>

      <fieldset className="self-start rounded-xl border border-gray-200 bg-gray-50/70 p-3.5">
        <legend className="px-1 text-[11px] font-bold uppercase tracking-wide text-gray-500">It opens</legend>
        <SectionTicks series={series} on={on} />
        {others.length > 0 && (
          <details open={openElsewhere} className="mt-3 border-t border-gray-200 pt-2.5">
            <summary className="cursor-pointer text-[12.5px] font-semibold text-[#0d2a6b]">Also sections of another series</summary>
            <div className="mt-2 space-y-3">
              {others.map((s) => (
                <div key={s.id}>
                  <p className="text-[11.5px] font-bold text-gray-600">{s.name}</p>
                  <SectionTicks series={s} on={on} />
                </div>
              ))}
            </div>
          </details>
        )}
        {carried.map((id) => (
          <input key={id} type="hidden" name="sections" value={id} />
        ))}
      </fieldset>
    </div>
  );
}

function SectionTicks({ series, on }: { series: TestSeries; on: Set<string> }) {
  const sections = series.sections.filter((s) => !s.archived);
  if (!sections.length) return <p className="mt-1 text-[12.5px] text-gray-500">No sections yet.</p>;
  return (
    <ul className="mt-1 space-y-1.5">
      {sections.map((s) => (
        <li key={s.id}>
          <label className="flex items-start gap-2 text-[13px] text-gray-800">
            <input type="checkbox" name="sections" value={s.id} defaultChecked={on.has(s.id)} className="mt-0.5 h-4 w-4 accent-[#0d2a6b]" />
            <span>
              <span className="font-semibold">{s.name}</span> <span className="text-[11.5px] text-gray-500">{HOLDS_LABEL[s.holds]}</span>
              {s.isFree && <span className="ml-1 text-[11.5px] font-semibold text-green-700">free for all anyway</span>}
            </span>
          </label>
        </li>
      ))}
    </ul>
  );
}
