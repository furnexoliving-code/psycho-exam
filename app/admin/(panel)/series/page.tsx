import { requireAdmin } from "@/lib/auth";
import { listAllPackages, onSale } from "@/lib/packages";
import { SERIES_VERSION, loadSeriesTree, sectionCounts, seriesCheck, seriesVersion } from "@/lib/series/store";
import { SeriesListView } from "@/components/admin/series/SeriesListView";
import { SetupNotice } from "@/components/admin/series/ui";

export const dynamic = "force-dynamic";

export default async function SeriesAdminPage({ searchParams }: { searchParams: Promise<{ saved?: string; error?: string }> }) {
  const search = await searchParams;
  await requireAdmin("/admin/series");
  const [tree, counts, check, packages, version] = await Promise.all([loadSeriesTree(), sectionCounts(), seriesCheck(), listAllPackages(), seriesVersion()]);

  if (!tree || !counts) {
    return (
      <>
        <h1 className="text-[22px] font-extrabold tracking-tight text-gray-900">Test Series</h1>
        <SetupNotice again={false} />
      </>
    );
  }

  return (
    <SeriesListView
      d={{
        tree,
        counts,
        packages: packages.map((p) => ({ seriesSlug: p.exam, onSale: onSale(p) })),
        check,
        canEdit: (version ?? 0) >= SERIES_VERSION,
        saved: search.saved,
        error: search.error,
      }}
    />
  );
}
