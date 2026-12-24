import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { bankTests, loadPlacements, placedEverywhere, testKey } from "@/lib/series/admin";
import { found, paged } from "@/lib/series/panel";
import { SERIES_VERSION, loadSeriesTree, seriesVersion } from "@/lib/series/store";
import { AddTestsView, type PickRow } from "@/components/admin/series/AddTestsView";
import { SetupNotice } from "@/components/admin/series/ui";

export const dynamic = "force-dynamic";

/** Tests offered at a time. */
const PAGE = 100;

export default async function AddTestsPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ sec?: string; q?: string; battery?: string; show?: string; page?: string; error?: string }> }) {
  const [{ slug }, search] = await Promise.all([params, searchParams]);
  await requireAdmin(`/admin/series/${slug}`);
  const [tree, version] = await Promise.all([loadSeriesTree(), seriesVersion()]);
  if (!tree) {
    return (
      <>
        <h1 className="text-[22px] font-extrabold tracking-tight text-gray-900">Test Series</h1>
        <SetupNotice again={false} />
      </>
    );
  }
  const series = tree.find((s) => s.slug === slug);
  const section = series?.sections.find((s) => s.slug === search.sec && !s.archived);
  if (!series || !section) notFound();

  const [bank, here, everywhere] = await Promise.all([bankTests(section.holds), loadPlacements(section.id), placedEverywhere(tree)]);
  const inSection = new Set(here.map((p) => p.testId));
  const q = (search.q ?? "").trim().slice(0, 80);
  const battery = section.holds === "paper" && /^[1-5]$/.test(search.battery ?? "") ? Number(search.battery) : null;
  const unplacedOnly = search.show === "unplaced";

  // A paper kept for Full Mocks cannot be practised on its own, so it is not offered.
  const candidates = bank.filter((t) => !inSection.has(t.id) && !t.mockOnly);
  const rows: PickRow[] = candidates
    .map((t) => ({ t, placed: (everywhere.get(testKey(t.kind, t.id)) ?? []).filter((at) => !at.away) }))
    .filter(({ t, placed }) => (battery === null || t.battery === battery) && (!unplacedOnly || placed.length === 0) && found(q, t.name, t.nameHi, t.group))
    .map(({ t, placed }) => ({ id: t.id, name: t.name, group: t.group, published: t.published, placed: placed.map((at) => `${at.seriesName} · ${at.sectionName}`) }));

  return (
    <AddTestsView
      d={{ series, section, rows: paged(rows, Number(search.page ?? 1), PAGE), candidates: candidates.length, search: q, battery, unplacedOnly, canEdit: (version ?? 0) >= SERIES_VERSION, error: search.error }}
    />
  );
}
