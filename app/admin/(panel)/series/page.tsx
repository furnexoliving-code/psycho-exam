import { requireAdmin } from "@/lib/auth";
import { listAllPackages } from "@/lib/packages";
import { loadPackageSections, loadSeriesTree, sectionCounts, seriesCheck } from "@/lib/series/store";
import { SeriesOverview, type SeriesOverviewData } from "@/components/admin/series/SeriesOverview";

export const dynamic = "force-dynamic";

export default async function SeriesAdminPage() {
  await requireAdmin("/admin/series");
  const [tree, counts, ticks, check, packages] = await Promise.all([loadSeriesTree(), sectionCounts(), loadPackageSections(), seriesCheck(), listAllPackages()]);

  if (!tree || !counts || !ticks || !check) {
    return (
      <>
        <h1 className="text-[22px] font-extrabold tracking-tight text-gray-900">Test Series</h1>
        <p className="mt-4 max-w-2xl rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-[13px] leading-relaxed text-amber-900">
          The series tables are not in the database yet. Run <strong>supabase/series.sql</strong> in the Supabase SQL editor, then open this page again. Until then the portal works exactly as
          before.
        </p>
      </>
    );
  }

  const byId = new Map(packages.map((p) => [p.id, p]));
  const openedBy: SeriesOverviewData["openedBy"] = {};
  for (const [packageId, sections] of Object.entries(ticks)) {
    const p = byId.get(packageId);
    if (!p) continue;
    for (const section of sections) (openedBy[section] ??= []).push({ name: p.name, onSale: p.isPublished });
  }

  return <SeriesOverview d={{ tree, counts, openedBy, check }} />;
}
