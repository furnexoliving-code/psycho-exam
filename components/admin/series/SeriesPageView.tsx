import Link from "next/link";
import { AdminNotice } from "@/components/admin/AdminNotice";
import type { Package } from "@/lib/packages";
import type { LiveCheck } from "@/lib/series/panel";
import type { SectionCount } from "@/lib/series/store";
import type { TestSeries } from "@/lib/series/types";
import { ResultsTab, SettingsTab, StudentsTab } from "./OtherTabs";
import { PackagesTab } from "./PackagesTab";
import { TestsTab, type TestsTabData } from "./TestsTab";
import { Chip, Crumbs, SetupNotice, StatusChip, Tabs } from "./ui";

export type SeriesTab = "tests" | "packages" | "students" | "results" | "settings";

/** Everything the page of one series shows, read by the page and drawn here. */
export interface SeriesPageData {
  series: TestSeries;
  tree: TestSeries[];
  counts: Record<string, SectionCount>;
  packages: Package[];
  ticks: Record<string, string[]>;
  /** False on a database that has the tables but not the newest functions. */
  canEdit: boolean;
  /** True once the student pages read the series (the switch on the Test Series page). */
  studentsLive?: boolean;
  tab: SeriesTab;
  saved?: string;
  error?: string;
  /** For the tab shown; the others are not read. */
  tests?: TestsTabData;
  holders?: Record<string, { all: number; running: number }>;
  /** How many students said they are preparing for this series; null: not known. */
  preparing?: number | null;
  checklist?: LiveCheck[];
  /** The package whose form starts open, on the packages tab. */
  openPackage?: string;
}

export function SeriesPageView({ d }: { d: SeriesPageData }) {
  const { series } = d;
  const base = `/admin/series/${series.slug}`;
  const sections = series.sections.filter((s) => !s.archived);
  const total = sections.reduce((n, s) => n + (d.counts[s.id]?.tests ?? 0), 0);
  const mine = d.packages.filter((p) => p.exam === series.slug);
  const headings = [...new Set(d.tree.map((s) => s.heading).filter(Boolean))];
  // The one CBT series where a Free tick also changes the test's own mark today (supabase/series.sql, series_set_free).
  const cbtHome = d.tree.find((s) => s.slug === "alp-cbt-2")?.name ?? null;

  return (
    <>
      <Crumbs items={[{ href: "/admin/series", label: "Test Series" }, { label: series.heading || "Other" }]} />
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <h1 className="text-[22px] font-extrabold tracking-tight text-gray-900">{series.name}</h1>
        {series.archived ? <Chip tone="gray">Put away</Chip> : <StatusChip status={series.status} />}
        {series.audience === "own" && (
          <Chip tone="navy" title="Only a student holding one of its packages sees this series">
            Only its students
          </Chip>
        )}
      </div>
      {series.nameHi && (
        <p className="text-[13px] text-gray-500" lang="hi">
          {series.nameHi}
        </p>
      )}

      <AdminNotice saved={d.saved} error={d.error} />
      {!d.canEdit && <SetupNotice again />}
      {series.archived && (
        <p className="mt-3 max-w-2xl rounded-xl border border-gray-300 bg-gray-100 px-4 py-2.5 text-[13px] text-gray-700">
          {d.studentsLive
            ? "This series is put away: students do not see it. Bring it back from its Settings tab."
            : "This series is put away: students will not see it once their pages read the series. Today the student pages still work the old way, and its published tests are on them as before; only a package marked “Selected sections” no longer counts its sections. Bring it back from its Settings tab."}
        </p>
      )}

      <Tabs
        label="Parts of this series"
        tabs={[
          { href: base, label: "Sections & tests", count: total, active: d.tab === "tests" },
          { href: `${base}?tab=packages`, label: "Packages & prices", count: mine.length, active: d.tab === "packages" },
          { href: `${base}?tab=students`, label: "Students", active: d.tab === "students" },
          { href: `${base}?tab=results`, label: "Results", active: d.tab === "results" },
          { href: `${base}?tab=settings`, label: "Settings", active: d.tab === "settings" },
        ]}
      />

      {d.tab === "tests" && (
        <p className="mt-3 max-w-3xl text-[12px] leading-relaxed text-gray-500">
          <span aria-hidden="true">ℹ️ </span>
          {d.studentsLive ? (
            series.status === "live" ? (
              "Students see this series as it is set here: a change reaches them at once."
            ) : (
              "Students cannot open this series yet: make it live in Settings when it is ready."
            )
          ) : (
            <>
              Student pages still work the old way. The names, order, opening days and free practice papers set here reach students when the student pages move to the series
              {series.archived || series.status !== "live" ? " and this series is Live" : ""} (the switch is on the{" "}
              <Link href="/admin/series" className="font-semibold text-[#0d2a6b] underline">
                Test Series
              </Link>{" "}
              page). <strong className="font-semibold text-gray-700">Two things reach them today:</strong> a Free tick (or Make free, Make paid) on a Full Mock, in the series of the mock&apos;s own exam
              {cbtHome ? `, or on a CBT test, in “${cbtHome}”,` : ""} opens or locks that test for students at once; and putting a section away, where a package marked “Selected sections” opens it.
            </>
          )}
        </p>
      )}
      {d.tab === "tests" && d.tests && <TestsTab series={series} counts={d.counts} canEdit={d.canEdit} studentsLive={d.studentsLive === true} d={d.tests} />}
      {d.tab === "packages" && (
        <PackagesTab series={series} tree={d.tree} canEdit={d.canEdit} studentsLive={d.studentsLive === true} d={{ packages: d.packages, ticks: d.ticks, holders: d.holders ?? {}, open: d.openPackage }} />
      )}
      {d.tab === "students" && <StudentsTab series={series} packages={d.packages} holders={d.holders ?? {}} preparing={d.preparing ?? null} asked={d.studentsLive === true} />}
      {d.tab === "results" && <ResultsTab series={series} />}
      {d.tab === "settings" && <SettingsTab series={series} headings={headings} checklist={d.checklist ?? []} canEdit={d.canEdit} studentsLive={d.studentsLive === true} />}
    </>
  );
}
