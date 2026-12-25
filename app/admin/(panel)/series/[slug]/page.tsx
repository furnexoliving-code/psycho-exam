import { seriesSettings } from "@/lib/settings";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { indianLocalInput } from "@/lib/format-time";
import { listAllPackages, onSale } from "@/lib/packages";
import { bankTests, loadPlacements, packageHolders, unsolvedQuestions, type BankTest } from "@/lib/series/admin";
import { found, liveChecklist, paged } from "@/lib/series/panel";
import { SERIES_VERSION, loadPackageSections, loadSeriesTree, sectionCounts, seriesVersion } from "@/lib/series/store";
import type { TestKind, TestSeries } from "@/lib/series/types";
import { SeriesPageView, type SeriesPageData, type SeriesTab } from "@/components/admin/series/SeriesPageView";
import type { TestRow, TestsTabData } from "@/components/admin/series/TestsTab";
import { SetupNotice } from "@/components/admin/series/ui";
import { preparingCount } from "@/app/admin/(panel)/students/list";

export const dynamic = "force-dynamic";

const TABS: SeriesTab[] = ["tests", "packages", "students", "results", "settings"];
/** Rows of a section shown at a time. */
const PAGE = 50;

type Search = { tab?: string; sec?: string; q?: string; battery?: string; page?: string; open?: string; saved?: string; error?: string };

export default async function SeriesPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<Search> }) {
  const [{ slug }, search] = await Promise.all([params, searchParams]);
  await requireAdmin(`/admin/series/${slug}`);
  const [tree, counts, ticks, packages, version, pages] = await Promise.all([loadSeriesTree(), sectionCounts(), loadPackageSections(), listAllPackages(), seriesVersion(), seriesSettings()]);
  if (!tree || !counts || !ticks) {
    return (
      <>
        <h1 className="text-[22px] font-extrabold tracking-tight text-gray-900">Test Series</h1>
        <SetupNotice again={false} />
      </>
    );
  }
  const series = tree.find((s) => s.slug === slug);
  if (!series) notFound();

  const tab: SeriesTab = TABS.includes(search.tab as SeriesTab) ? (search.tab as SeriesTab) : "tests";
  const d: SeriesPageData = { series, tree, counts, packages, ticks, canEdit: (version ?? 0) >= SERIES_VERSION, studentsLive: pages.students, tab, saved: search.saved, error: search.error, openPackage: search.open };

  if (tab === "tests") d.tests = await testsOf(series, tree, search, packages, ticks);
  if (tab === "packages" || tab === "students") d.holders = await packageHolders(packages.filter((p) => p.exam === series.slug).map((p) => p.id));
  if (tab === "students") d.preparing = await preparingCount(series.slug);
  if (tab === "settings") {
    d.checklist = liveChecklist({
      series,
      counts,
      drafts: await draftsOf(series),
      packages: packages.map((p) => ({ onSale: onSale(p), sectionIds: ticks[p.id] ?? [] })),
      // A count that cannot be made leaves its line out; the rest of the list still stands.
      unsolved: await unsolvedOf(series).catch(() => null),
    });
  }
  return <SeriesPageView d={d} />;
}

/** The section the address names (the first when it names none), with the page of its tests asked for. */
async function testsOf(series: TestSeries, tree: TestSeries[], search: Search, packages: Awaited<ReturnType<typeof listAllPackages>>, ticks: Record<string, string[]>): Promise<TestsTabData> {
  const sections = series.sections.filter((s) => !s.archived);
  const section = sections.find((s) => s.slug === search.sec) ?? sections[0] ?? null;
  const q = (search.q ?? "").trim().slice(0, 80);
  // Only practice papers belong to one of the five tests.
  const battery = section?.holds === "paper" && /^[1-5]$/.test(search.battery ?? "") ? Number(search.battery) : null;
  if (!section) return { section: null, rows: paged<TestRow>([], 1, PAGE), inSection: 0, drafts: 0, search: q, battery, openedBy: [], sendTo: [] };
  // Where ticked tests can be sent: every other section that holds the same kind of test, this series' own first.
  const sendTo = [series, ...tree.filter((s) => s.id !== series.id && !s.archived)].flatMap((s) =>
    s.sections.filter((x) => !x.archived && x.holds === section.holds && x.id !== section.id).map((x) => ({ id: x.id, name: x.name, series: s.id === series.id ? "" : s.name })),
  );

  const [placements, bank] = await Promise.all([loadPlacements(section.id), bankTests(section.holds)]);
  const byId = new Map(bank.map((t) => [t.id, t]));
  const now = Date.now();
  const all = placements.map((p, i) => {
    const test = byId.get(p.testId);
    const row: TestRow = {
      id: p.id,
      // The place as the list shows it: the stored numbers may have gaps.
      position: i + 1,
      ownName: test?.name ?? "(test not found)",
      group: test?.group ?? "",
      title: p.title,
      titleHi: p.titleHi,
      isFree: p.isFree,
      opens: indianLocalInput(p.opensAt),
      later: p.opensAt !== null && new Date(p.opensAt).getTime() > now,
      published: test?.published ?? false,
      editHref: test?.editHref ?? "/admin/bank",
    };
    return { row, battery: test?.battery ?? null };
  });
  const shown = all.filter((x) => (battery === null || x.battery === battery) && found(q, x.row.ownName, x.row.title, x.row.titleHi, x.row.group)).map((x) => x.row);
  return {
    section,
    rows: paged(shown, Number(search.page ?? 1), PAGE),
    inSection: all.length,
    drafts: all.filter((x) => !x.row.published).length,
    search: q,
    battery,
    // A package is edited on the page of the series it is sold under.
    openedBy: packages.filter((p) => (ticks[p.id] ?? []).includes(section.id)).map((p) => ({ slug: p.slug, name: p.name, onSale: onSale(p), seriesSlug: p.exam })),
    sendTo,
  };
}

/** The CBT tests placed in the series that have questions with no solution, the most first; null when it holds no CBT test. */
async function unsolvedOf(series: TestSeries): Promise<{ name: string; questions: number }[] | null> {
  const sections = series.sections.filter((s) => !s.archived && s.holds === "cbt");
  if (sections.length === 0) return null;
  const placed = [...new Set((await Promise.all(sections.map((s) => loadPlacements(s.id)))).flat().map((p) => p.testId))];
  if (placed.length === 0) return null;
  const [counts, bank] = await Promise.all([unsolvedQuestions(placed), bankTests("cbt")]);
  if (!counts) return null;
  const names = new Map(bank.map((t) => [t.id, t.name]));
  return Object.entries(counts)
    .map(([id, questions]) => ({ name: names.get(id) ?? "(test not found)", questions }))
    .sort((a, b) => b.questions - a.questions || a.name.localeCompare(b.name));
}

/** How many placed tests of each section are still drafts on their own page. */
async function draftsOf(series: TestSeries): Promise<Record<string, number>> {
  const sections = series.sections.filter((s) => !s.archived);
  const kinds = [...new Set(sections.map((s) => s.holds))];
  const banks = new Map<TestKind, Map<string, BankTest>>();
  await Promise.all(kinds.map(async (kind) => banks.set(kind, new Map((await bankTests(kind)).map((t) => [t.id, t])))));
  const out: Record<string, number> = {};
  await Promise.all(
    sections.map(async (s) => {
      const placements = await loadPlacements(s.id);
      out[s.id] = placements.filter((p) => !(banks.get(s.holds)?.get(p.testId)?.published ?? false)).length;
    }),
  );
  return out;
}
