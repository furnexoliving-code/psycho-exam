import { mayOpen, requireEditor } from "@/lib/auth";
import { bankTests, placedEverywhere, testKey, type PlacedAt } from "@/lib/series/admin";
import { found, paged } from "@/lib/series/panel";
import { SERIES_VERSION, loadSeriesTree, seriesVersion } from "@/lib/series/store";
import type { TestKind } from "@/lib/series/types";
import { seriesSettings } from "@/lib/settings";
import { BankView, type BankRow, type BankShow } from "@/components/admin/series/BankView";

export const dynamic = "force-dynamic";

/** Tests listed at a time. */
const PAGE = 100;
const KINDS: TestKind[] = ["paper", "mock", "cbt"];

export default async function BankPage({ searchParams }: { searchParams: Promise<{ kind?: string; q?: string; battery?: string; show?: string; page?: string }> }) {
  const search = await searchParams;
  const profile = await requireEditor("/admin/bank");
  const kind: TestKind = KINDS.includes(search.kind as TestKind) ? (search.kind as TestKind) : "paper";

  const [papers, mocks, cbt, tree, version, pages] = await Promise.all([bankTests("paper"), bankTests("mock"), bankTests("cbt"), loadSeriesTree(), seriesVersion(), seriesSettings()]);
  const everywhere = tree ? await placedEverywhere(tree) : new Map<string, PlacedAt[]>();
  const bank = kind === "paper" ? papers : kind === "mock" ? mocks : cbt;

  const all: BankRow[] = bank.map((t) => ({
    id: t.id,
    name: t.name,
    nameHi: t.nameHi,
    group: t.group,
    published: t.published,
    mockOnly: t.mockOnly,
    editHref: t.editHref,
    placed: (everywhere.get(testKey(t.kind, t.id)) ?? []).filter((at) => !at.away),
  }));
  const batteryOf = new Map(bank.map((t) => [t.id, t.battery]));
  const q = (search.q ?? "").trim().slice(0, 80);
  const battery = kind === "paper" && /^[1-5]$/.test(search.battery ?? "") ? Number(search.battery) : null;
  const show: BankShow = search.show === "unplaced" && tree ? "unplaced" : search.show === "drafts" ? "drafts" : "all";
  const unplaced = (r: BankRow) => r.placed.length === 0 && !r.mockOnly;

  const rows = all.filter((r) => (battery === null || batteryOf.get(r.id) === battery) && (show !== "unplaced" || unplaced(r)) && (show !== "drafts" || !r.published) && found(q, r.name, r.nameHi, r.group));
  const isAdmin = mayOpen(profile.role, "admin");

  return (
    <BankView
      d={{
        kind,
        totals: { paper: papers.length, mock: mocks.length, cbt: cbt.length },
        rows: paged(rows, Number(search.page ?? 1), PAGE),
        unplaced: tree ? all.filter(unplaced).length : 0,
        drafts: all.filter((r) => !r.published).length,
        search: q,
        battery,
        show,
        targets: (tree ?? []).filter((s) => !s.archived).flatMap((s) => s.sections.filter((x) => !x.archived && x.holds === kind).map((x) => ({ id: x.id, label: `${s.name} · ${x.name}` }))),
        ready: tree !== null,
        canPlace: isAdmin && tree !== null && (version ?? 0) >= SERIES_VERSION,
        isAdmin,
        studentsLive: pages.students,
      }}
    />
  );
}
