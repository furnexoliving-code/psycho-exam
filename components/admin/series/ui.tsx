import Link from "next/link";
import { STATUS_LABEL, type SeriesStatus } from "@/lib/series/types";

/** The look the series pages of the panel share: buttons, fields, chips, tabs. */
export const btn =
  "inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-[12.5px] font-semibold text-gray-800 shadow-sm transition hover:border-[#0d2a6b] hover:text-[#0d2a6b] disabled:opacity-50";
export const btnPrimary =
  "inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-[#0d2a6b] px-4 py-2 text-[13px] font-bold text-white shadow-sm transition hover:bg-[#0a2157] disabled:opacity-60";
export const btnDanger =
  "inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-red-300 bg-white px-3 py-1.5 text-[12.5px] font-semibold text-red-700 shadow-sm transition hover:bg-red-50 disabled:opacity-50";
export const btnIcon =
  "inline-flex h-7 w-7 items-center justify-center rounded-md border border-gray-300 bg-white text-[12px] text-gray-700 transition hover:border-[#0d2a6b] hover:text-[#0d2a6b] disabled:opacity-40";
export const field =
  "w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-[13px] text-gray-900 shadow-sm outline-none transition focus:border-[#0d2a6b] focus:ring-2 focus:ring-[#0d2a6b]/15";
/** A small box, as wide as its place in a table gives it. */
export const fieldSmall =
  "w-full rounded-md border border-gray-300 bg-white px-2 py-1 text-[12.5px] text-gray-900 outline-none transition focus:border-[#0d2a6b] focus:ring-2 focus:ring-[#0d2a6b]/15";
/** The same box in a line of controls: the caller gives it its width. */
export const fieldInline =
  "rounded-md border border-gray-300 bg-white px-2 py-1.5 text-[12.5px] text-gray-900 outline-none transition focus:border-[#0d2a6b] focus:ring-2 focus:ring-[#0d2a6b]/15";
/** For a button that works on the ticked rows of a RowsForm: dimmed while nothing is ticked. */
export const needsTicks = "group-data-[none]/rows:pointer-events-none group-data-[none]/rows:opacity-40";
export const labelText = "mb-1 block text-[11px] font-bold uppercase tracking-wide text-gray-500";
export const card = "rounded-xl border border-gray-200 bg-white shadow-sm";

const STATUS_TONE: Record<SeriesStatus, string> = {
  live: "border-green-300 bg-green-50 text-green-800",
  soon: "border-amber-300 bg-amber-50 text-amber-900",
  draft: "border-gray-300 bg-gray-100 text-gray-700",
};

export function StatusChip({ status }: { status: SeriesStatus }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-bold ${STATUS_TONE[status]}`}>
      {status === "live" && <span className="h-1.5 w-1.5 rounded-full bg-green-600" aria-hidden="true" />}
      {STATUS_LABEL[status]}
    </span>
  );
}

const CHIP_TONE = {
  plain: "border-gray-300 bg-white text-gray-700",
  navy: "border-[#c7d2fe] bg-[#eef2ff] text-[#1e3a8a]",
  green: "border-green-300 bg-green-50 text-green-800",
  amber: "border-amber-300 bg-amber-50 text-amber-900",
  red: "border-red-300 bg-red-50 text-red-800",
  gray: "border-gray-200 bg-gray-100 text-gray-600",
} as const;

export function Chip({ tone = "plain", children, title }: { tone?: keyof typeof CHIP_TONE; children: React.ReactNode; title?: string }) {
  return (
    <span title={title} className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold ${CHIP_TONE[tone]}`}>
      {children}
    </span>
  );
}

/** The path back, above a page's heading. */
export function Crumbs({ items }: { items: { href?: string; label: string }[] }) {
  return (
    <nav aria-label="You are here" className="mb-1 flex flex-wrap items-center gap-1 text-[12px] text-gray-500">
      {items.map((item, i) => (
        <span key={item.label} className="flex items-center gap-1">
          {i > 0 && <span aria-hidden="true">›</span>}
          {item.href ? (
            <Link href={item.href} className="font-semibold text-[#0d2a6b] hover:underline">
              {item.label}
            </Link>
          ) : (
            <span>{item.label}</span>
          )}
        </span>
      ))}
    </nav>
  );
}

export interface Tab {
  href: string;
  label: string;
  count?: number;
  active: boolean;
}

export function Tabs({ tabs, label }: { tabs: Tab[]; label: string }) {
  return (
    <nav aria-label={label} className="mt-4 flex gap-1 overflow-x-auto border-b border-gray-200">
      {tabs.map((t) => (
        <Link
          key={t.href}
          href={t.href}
          aria-current={t.active ? "page" : undefined}
          className={`-mb-px whitespace-nowrap border-b-[3px] px-3.5 py-2 text-[13px] font-bold transition ${
            t.active ? "border-[#ff9933] text-[#0d2a6b]" : "border-transparent text-gray-500 hover:border-gray-300 hover:text-gray-800"
          }`}
        >
          {t.label}
          {t.count !== undefined && <span className={`ml-1.5 rounded-full px-1.5 py-0.5 text-[10.5px] tabular-nums ${t.active ? "bg-[#0d2a6b] text-white" : "bg-gray-200 text-gray-700"}`}>{t.count.toLocaleString("en-IN")}</span>}
        </Link>
      ))}
    </nav>
  );
}

/**
 * The question asked before a series or a section is put away, true to
 * the way the student pages work now: while they work the old way they
 * read no series, so putting one away changes nothing on them, but for a
 * package of selected sections (lib/package-access.ts opensOldWay: a
 * section put away is no longer counted for it, and the old pages open by
 * exam, so its holders can lose the whole exam's papers or mocks).
 */
export function putAwayAsk(what: "series" | "section", name: string, studentsLive: boolean): string {
  const kept = what === "series" ? "Its tests, packages and results are kept, and you can bring it back." : "Its tests stay in it and you can bring it back.";
  const it = what === "series" ? `"${name}"` : `the section "${name}"`;
  if (studentsLive) return `Put ${it} away? Students will no longer see it. ${kept}`;
  const one = what === "section";
  return `Put ${it} away? Student pages still work the old way, so nothing changes on them now, with one exception: a package marked “Selected sections” that opens ${one ? "this section" : "its sections"} stops counting ${one ? "it" : "them"} at once, and its holders can lose every practice paper or every Full Mock of this series’ exam, and the paid CBT tests. Once the student pages read the series, students will not see it. ${kept}`;
}

/** A message for a database the newest SQL has not been run on. */
export function SetupNotice({ again }: { again: boolean }) {
  return (
    <p className="mt-4 max-w-2xl rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-[13px] leading-relaxed text-amber-900" role="alert">
      {again ? (
        <>
          This page needs the newest <strong>supabase/series.sql</strong>. Run the file in the Supabase SQL editor again, at a quiet hour (it deletes nothing, but student pages wait while it runs), then open this page again.
        </>
      ) : (
        <>
          The series tables are not in the database yet. Run <strong>supabase/series.sql</strong> in the Supabase SQL editor, then open this page again.
        </>
      )}{" "}
      Until then the portal works exactly as before.
    </p>
  );
}

/** Previous and next, with where the reader is. */
export function Pager({ page, pages, hrefOf }: { page: number; pages: number; hrefOf: (page: number) => string }) {
  if (pages <= 1) return null;
  return (
    <div className="flex items-center gap-2 text-[12.5px] text-gray-600">
      {page > 1 ? (
        <Link href={hrefOf(page - 1)} className={btn}>
          ‹ Previous
        </Link>
      ) : (
        <span className={`${btn} opacity-40`}>‹ Previous</span>
      )}
      <span className="tabular-nums">
        Page {page} of {pages}
      </span>
      {page < pages ? (
        <Link href={hrefOf(page + 1)} className={btn}>
          Next ›
        </Link>
      ) : (
        <span className={`${btn} opacity-40`}>Next ›</span>
      )}
    </div>
  );
}
