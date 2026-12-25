import { requireAdmin } from "@/lib/auth";
import { listAllPackages, onSale } from "@/lib/packages";
import { moveCheck, readinessMark } from "@/lib/series/move-check";
import { SERIES_VERSION, loadSeriesTree, sectionCounts, seriesCheck, seriesVersion } from "@/lib/series/store";
import { PREVIEW_COOKIE } from "@/lib/series/student";
import { seriesSettings } from "@/lib/settings";
import { cookies } from "next/headers";
import { SeriesListView } from "@/components/admin/series/SeriesListView";
import { SetupNotice } from "@/components/admin/series/ui";

export const dynamic = "force-dynamic";

export default async function SeriesAdminPage({ searchParams }: { searchParams: Promise<{ saved?: string; error?: string }> }) {
  const search = await searchParams;
  await requireAdmin("/admin/series");
  const [tree, counts, check, packages, version, pages, jar] = await Promise.all([loadSeriesTree(), sectionCounts(), seriesCheck(), listAllPackages(), seriesVersion(), seriesSettings(), cookies()]);

  if (!tree || !counts) {
    return (
      <>
        <h1 className="text-[22px] font-extrabold tracking-tight text-gray-900">Test Series</h1>
        <SetupNotice again={false} />
      </>
    );
  }

  // What moving the student pages would change: worked out only while they still work the old way.
  const move = pages.students ? null : await moveCheck(tree);

  return (
    <SeriesListView
      d={{
        tree,
        counts,
        packages: packages.map((p) => ({ seriesSlug: p.exam, onSale: onSale(p) })),
        check,
        move,
        mark: readinessMark(check, move),
        canEdit: (version ?? 0) >= SERIES_VERSION,
        pages: { live: pages.students, preview: jar.get(PREVIEW_COOKIE)?.value === "1" },
        saved: search.saved,
        error: search.error,
      }}
    />
  );
}
