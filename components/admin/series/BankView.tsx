import Link from "next/link";
import { placeAction } from "@/app/admin/(panel)/series/actions";
import { BATTERIES } from "@/lib/wt/categories";
import type { PlacedAt } from "@/lib/series/admin";
import { query, type Paged } from "@/lib/series/panel";
import { HOLDS_LABEL, type TestKind } from "@/lib/series/types";
import { ActForm } from "./RowsForm";
import { Chip, Pager, SetupNotice, Tabs, btn, btnPrimary, card, fieldInline, fieldSmall } from "./ui";

export interface BankRow {
  id: string;
  name: string;
  nameHi: string;
  group: string;
  published: boolean;
  /** A paper kept for Full Mocks: it is used inside them and is never placed for practice. */
  mockOnly: boolean;
  editHref: string;
  /** Where it sits, the put-away places left out. */
  placed: PlacedAt[];
}

export type BankShow = "all" | "unplaced" | "drafts";

export interface BankData {
  kind: TestKind;
  /** How many tests of each kind the bank holds. */
  totals: Record<TestKind, number>;
  rows: Paged<BankRow>;
  /** Of the kind shown: in no series, and still drafts. */
  unplaced: number;
  drafts: number;
  search: string;
  battery: number | null;
  show: BankShow;
  /** The sections that hold this kind of test, for the "Place in" list. */
  targets: { id: string; label: string }[];
  /** The series tables are in the database. */
  ready: boolean;
  /** The database has the newest functions, and the account is the admin's: placing works. */
  canPlace: boolean;
  isAdmin: boolean;
  /** True once the student pages read the series (the switch on the Test Series page). */
  studentsLive: boolean;
}

/** Where each kind of test is made and edited: its own page, as before. */
const WORKSHOP: Record<TestKind, { href: string; label: string; make: string }> = {
  paper: { href: "/admin/papers", label: "Practice papers", make: "Make or edit practice papers" },
  mock: { href: "/admin/mocks", label: "Full Mocks", make: "Make or edit Full Mocks" },
  cbt: { href: "/admin/cbt", label: "CBT tests", make: "Make or edit CBT tests" },
};

export function BankView({ d }: { d: BankData }) {
  const here = "/admin/bank";
  const hrefOf = (page: number) => `${here}${query({ kind: d.kind, q: d.search, battery: d.battery ?? undefined, show: d.show === "all" ? undefined : d.show, page: page > 1 ? page : undefined })}`;
  const showHref = (show: BankShow) => `${here}${query({ kind: d.kind, q: d.search, battery: d.battery ?? undefined, show: show === "all" ? undefined : show })}`;
  const filtered = d.search !== "" || d.battery !== null || d.show !== "all";
  const total = d.totals[d.kind];

  return (
    <>
      <div className="flex flex-wrap items-end gap-3">
        <div className="min-w-0 flex-1">
          <h1 className="text-[22px] font-extrabold tracking-tight text-gray-900">Test Bank</h1>
          <p className="mt-0.5 max-w-3xl text-[13px] text-gray-600">
            {d.studentsLive
              ? "Every test, made once. A test reaches students only through a live series it is placed in, and the same test can be placed in several. This page shows where each one sits."
              : "Every test, made once. The same test can be placed in several series, and this page shows where each one sits. Student pages still work the old way, so today every published test is on them, placed or not; once they read the series, a test reaches students only through a live series it is placed in."}
          </p>
        </div>
        <Link href={WORKSHOP[d.kind].href} className={btnPrimary}>
          {WORKSHOP[d.kind].make} →
        </Link>
      </div>

      {!d.ready && <SetupNotice again={false} />}

      <Tabs
        label="Kinds of test"
        tabs={(["paper", "mock", "cbt"] as const).map((kind) => ({ href: `${here}?kind=${kind}`, label: WORKSHOP[kind].label, count: d.totals[kind], active: d.kind === kind }))}
      />

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <FilterChip href={showHref("all")} on={d.show === "all"} label="All" count={total} />
        {d.ready && <FilterChip href={showHref("unplaced")} on={d.show === "unplaced"} label="In no series" count={d.unplaced} tone={d.unplaced > 0 ? "warn" : undefined} />}
        <FilterChip href={showHref("drafts")} on={d.show === "drafts"} label="Drafts" count={d.drafts} />
      </div>

      <section className={`${card} mt-3`}>
        <form method="get" action={here} className="flex flex-wrap items-center gap-2 px-4 pt-4">
          <input type="hidden" name="kind" value={d.kind} />
          {d.show !== "all" && <input type="hidden" name="show" value={d.show} />}
          <input type="search" name="q" defaultValue={d.search} placeholder="Search by name" aria-label="Search by name" className={`${fieldInline} w-56 max-w-full`} />
          {d.kind === "paper" && (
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
            <Link href={`${here}?kind=${d.kind}`} className="text-[12.5px] font-semibold text-[#0d2a6b] underline">
              Show all
            </Link>
          )}
          <span className="ml-auto text-[12px] tabular-nums text-gray-500">
            {d.rows.total === 0 ? "None" : `${d.rows.from.toLocaleString("en-IN")}–${d.rows.to.toLocaleString("en-IN")} of ${d.rows.total.toLocaleString("en-IN")}`}
            {filtered && ` found (of ${total.toLocaleString("en-IN")})`}
          </span>
        </form>

        {d.rows.total === 0 ? (
          <p className="px-4 py-10 text-center text-[13px] text-gray-500">{total === 0 ? `No ${HOLDS_LABEL[d.kind].toLowerCase()} yet.` : "Nothing matches."}</p>
        ) : (
          <ul className="mt-3 border-t border-gray-100">
            {d.rows.rows.map((r) => (
              <li key={r.id} className="grid grid-cols-[minmax(0,1fr)] items-center gap-x-4 gap-y-2 border-b border-gray-100 px-4 py-2.5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)_17.5rem]">
                <div className="min-w-0">
                  <Link href={r.editHref} className="block truncate text-[13.5px] font-semibold text-gray-900 hover:text-[#0d2a6b] hover:underline">
                    {r.name}
                  </Link>
                  <p className="flex flex-wrap items-center gap-1.5 text-[11.5px] text-gray-500">
                    {r.group && <span>{r.group}</span>}
                    {!r.published && <Chip tone="amber">Draft</Chip>}
                    {r.mockOnly && (
                      <Chip tone="gray" title="Kept for Full Mocks: used inside them, not offered for practice on its own">
                        Used inside Full Mocks
                      </Chip>
                    )}
                  </p>
                </div>
                {d.ready && (
                  <div className="flex min-w-0 flex-wrap items-center gap-1">
                    {r.placed.map((at) => (
                      <Link key={at.placementId} href={`/admin/series/${at.seriesSlug}?sec=${at.sectionSlug}`} title={at.title ? `There it is called “${at.title}”` : undefined} className="hover:opacity-80">
                        <Chip tone={at.isFree ? "green" : "navy"}>
                          {at.seriesName} · {at.sectionName}
                          {at.isFree && " · free"}
                        </Chip>
                      </Link>
                    ))}
                    {r.placed.length === 0 && !r.mockOnly && (
                      <Chip tone="red" title={d.studentsLive ? "No student can reach this test until it is placed in a live series" : "Once the student pages read the series, no student can reach this test until it is placed in a live one"}>
                        In no series
                      </Chip>
                    )}
                  </div>
                )}
                {d.canPlace && !r.mockOnly && (
                  <PlaceForm row={r} targets={d.targets.filter((t) => !r.placed.some((at) => at.sectionId === t.id))} />
                )}
              </li>
            ))}
          </ul>
        )}
        <footer className="px-4 py-3">
          <Pager page={d.rows.page} pages={d.rows.pages} hrefOf={hrefOf} />
        </footer>
      </section>

      {d.ready && !d.isAdmin && <p className="mt-3 text-[12px] text-gray-500">Placing a test in a series is the admin&apos;s to do.</p>}
    </>
  );
}

function PlaceForm({ row, targets }: { row: BankRow; targets: { id: string; label: string }[] }) {
  if (!targets.length) return <span className="text-[11.5px] text-gray-400 lg:text-right">In every section it can go in</span>;
  return (
    <ActForm action={placeAction} hidden={{ test: row.id, test_name: row.name }} className="flex flex-wrap items-center gap-1.5 lg:justify-end">
      <select name="section" required defaultValue="" aria-label={`Place ${row.name} in`} className={`${fieldInline} min-w-0 flex-1 lg:w-48 lg:flex-none`}>
        <option value="" disabled>
          Place in…
        </option>
        {targets.map((t) => (
          <option key={t.id} value={t.id}>
            {t.label}
          </option>
        ))}
      </select>
      <button type="submit" className={btn}>
        Place
      </button>
    </ActForm>
  );
}

function FilterChip({ href, on, label, count, tone }: { href: string; on: boolean; label: string; count: number; tone?: "warn" }) {
  return (
    <Link
      href={href}
      aria-current={on ? "true" : undefined}
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[12.5px] font-semibold transition ${
        on ? "border-[#0d2a6b] bg-[#0d2a6b] text-white" : tone === "warn" ? "border-red-300 bg-red-50 text-red-800 hover:border-red-500" : "border-gray-300 bg-white text-gray-700 hover:border-[#0d2a6b]"
      }`}
    >
      {label}
      <span className="tabular-nums opacity-80">{count.toLocaleString("en-IN")}</span>
    </Link>
  );
}
