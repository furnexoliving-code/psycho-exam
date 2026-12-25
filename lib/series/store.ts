import { revalidateTag, unstable_cache } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Placement, SeriesAudience, SeriesKind, SeriesSection, SeriesStatus, TestKind, TestSeries } from "./types";

/**
 * The series, their sections and what the packages open, read with the
 * server's key (no browser reads these tables). Every reader answers null
 * on a database supabase/series.sql has not been run on, so the code may
 * ship before the SQL: the portal then goes on as before.
 */
export const SERIES_TAG = "series";
export const SERIES_SETUP = "Run supabase/series.sql in the Supabase SQL editor first";
/** The version of supabase/series.sql the panel's pages need: series_version() in that file. */
export const SERIES_VERSION = 2;
export const SERIES_RUN_AGAIN = "Run supabase/series.sql in the Supabase SQL editor again, at a quiet hour: the panel needs its newest version";

/**
 * What the pages students open are filed under as well: a paper, a Full
 * Mock, a CBT test or a package saved on its own page can move a placement
 * or a tick through the database's triggers, so a change to any of them
 * refreshes these reads at once. (The names are those of lib/wt/db.ts,
 * lib/wt/mock.ts, lib/cbt/rules.ts and lib/packages.ts, written out here
 * because those files read this one.)
 */
const STUDENT_TAGS = [SERIES_TAG, "papers", "mocks", "cbt", "packages"];

/** Call after anything in the series tables changes. */
export function seriesChanged(): void {
  revalidateTag(SERIES_TAG);
}

/** The database's word for a table or function it does not have (yet). */
function notSetUp(error: { code?: string; message?: string }): boolean {
  return ["42P01", "42883", "PGRST202", "PGRST205"].includes(error.code ?? "") || /does not exist|schema cache|could not find/i.test(error.message ?? "");
}

interface SectionRow {
  id: string;
  series_id: string;
  slug: string;
  name: string;
  name_hi: string | null;
  holds: TestKind;
  is_free: boolean | null;
  sort: number;
  archived_at: string | null;
  created_at: string;
}

interface SeriesRow {
  id: string;
  slug: string;
  name: string;
  name_hi: string | null;
  heading: string | null;
  kind: SeriesKind;
  status: SeriesStatus;
  audience: SeriesAudience;
  note: string | null;
  note_hi: string | null;
  sort: number;
  archived_at: string | null;
  series_sections: SectionRow[] | null;
}

const SECTION_COLUMNS = "id, series_id, slug, name, name_hi, holds, is_free, sort, archived_at, created_at";
const SERIES_COLUMNS = `id, slug, name, name_hi, heading, kind, status, audience, note, note_hi, sort, archived_at, series_sections(${SECTION_COLUMNS})`;

function toSection(r: SectionRow): SeriesSection {
  return { id: r.id, seriesId: r.series_id, slug: r.slug, name: r.name, nameHi: r.name_hi ?? "", holds: r.holds, isFree: r.is_free === true, sort: Number(r.sort ?? 0), archived: r.archived_at !== null };
}

function toSeries(r: SeriesRow): TestSeries {
  const sections = [...(r.series_sections ?? [])].sort((a, b) => Number(a.sort ?? 0) - Number(b.sort ?? 0) || a.created_at.localeCompare(b.created_at)).map(toSection);
  return {
    id: r.id,
    slug: r.slug,
    name: r.name,
    nameHi: r.name_hi ?? "",
    heading: r.heading ?? "",
    kind: r.kind,
    status: r.status,
    audience: r.audience,
    note: r.note ?? "",
    noteHi: r.note_hi ?? "",
    sort: Number(r.sort ?? 0),
    archived: r.archived_at !== null,
    sections,
  };
}

/** Every series with its sections, in order, read now: for the panel. Null before the SQL has been run. */
export async function loadSeriesTree(): Promise<TestSeries[] | null> {
  const { data, error } = await createAdminClient().from("test_series").select(SERIES_COLUMNS).order("sort").order("created_at");
  if (error) {
    if (notSetUp(error)) return null;
    throw new Error(`Could not read the series: ${error.message}`);
  }
  return (data as unknown as SeriesRow[]).map(toSeries);
}

/**
 * The same, from the shared cache: for the pages students open. A failed
 * read is thrown, not cached: "no series" kept for five minutes would
 * close every test.
 */
export async function seriesTree(): Promise<TestSeries[] | null> {
  try {
    return await unstable_cache(
      async () => {
        const tree = await loadSeriesTree();
        if (tree === null) throw new Error(SERIES_SETUP);
        return tree;
      },
      ["series-tree"],
      { tags: STUDENT_TAGS, revalidate: 300 },
    )();
  } catch (e) {
    if (e instanceof Error && e.message === SERIES_SETUP) return null;
    throw e;
  }
}

/** One line of the panel's own list of series: what it is called and where it stands. */
export interface SeriesMenuItem {
  slug: string;
  name: string;
  kind: SeriesKind;
  status: SeriesStatus;
  /** Kept for its own students: not offered to everyone. */
  own: boolean;
}

/**
 * The series for the panel's top bar. Kept for a minute and cleared with
 * every change to a series, so the pages of the panel do not each ask the
 * database for it. `null` while the tables are not there yet (kept as
 * well: asked once a minute, not on every page); `undefined` when the
 * read failed, so the bar leaves its place empty rather than take the
 * page down with it.
 */
export async function seriesMenu(): Promise<SeriesMenuItem[] | null | undefined> {
  try {
    const kept = await unstable_cache(
      async () => {
        const tree = await loadSeriesTree();
        return { items: tree === null ? null : tree.filter((s) => !s.archived).map((s): SeriesMenuItem => ({ slug: s.slug, name: s.name, kind: s.kind, status: s.status, own: s.audience === "own" })) };
      },
      ["series-menu"],
      { tags: [SERIES_TAG], revalidate: 60 },
    )();
    return kept.items;
  } catch {
    return undefined;
  }
}

async function readPackageSections(): Promise<Record<string, string[]> | null> {
  const supabase = createAdminClient();
  const map: Record<string, string[]> = {};
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase.from("package_sections").select("package_id, section_id").order("package_id").order("section_id").range(from, from + 999);
    if (error) {
      if (notSetUp(error)) return null;
      throw new Error(`Could not read what the packages open: ${error.message}`);
    }
    for (const r of data as { package_id: string; section_id: string }[]) (map[r.package_id] ??= []).push(r.section_id);
    if (data.length < 1000) return map;
  }
}

/** The sections each package opens, read now: for the panel. */
export function loadPackageSections(): Promise<Record<string, string[]> | null> {
  return readPackageSections();
}

/** The same, from the shared cache. */
export async function packageSections(): Promise<Record<string, string[]> | null> {
  try {
    return await unstable_cache(
      async () => {
        const map = await readPackageSections();
        if (map === null) throw new Error(SERIES_SETUP);
        return map;
      },
      ["package-sections"],
      { tags: STUDENT_TAGS, revalidate: 300 },
    )();
  } catch (e) {
    if (e instanceof Error && e.message === SERIES_SETUP) return null;
    throw e;
  }
}

interface PlacementRow {
  id: string;
  section_id: string;
  paper_id: string | null;
  mock_id: string | null;
  cbt_id: string | null;
  title: string | null;
  title_hi: string | null;
  position: number;
  is_free: boolean;
  opens_at: string | null;
  created_at: string;
}

const PLACEMENT_COLUMNS = "id, section_id, paper_id, mock_id, cbt_id, title, title_hi, position, is_free, opens_at, created_at";
const TEST_COLUMN: Record<TestKind, string> = { paper: "paper_id", mock: "mock_id", cbt: "cbt_id" };

function toPlacement(r: PlacementRow): Placement {
  const kind: TestKind = r.paper_id ? "paper" : r.mock_id ? "mock" : "cbt";
  return {
    id: r.id,
    sectionId: r.section_id,
    kind,
    testId: (r.paper_id ?? r.mock_id ?? r.cbt_id) as string,
    title: r.title ?? "",
    titleHi: r.title_hi ?? "",
    position: Number(r.position ?? 0),
    isFree: r.is_free === true,
    opensAt: r.opens_at,
    createdAt: r.created_at,
  };
}

/**
 * Placements read now, in the order of their sections: all of them, those
 * of some sections, or every place one test sits in. A thousand rows a read.
 */
export async function readPlacements(only: { sectionIds?: readonly string[]; test?: { kind: TestKind; id: string } } = {}): Promise<Placement[]> {
  if (only.sectionIds && only.sectionIds.length === 0) return [];
  const supabase = createAdminClient();
  const all: Placement[] = [];
  for (let from = 0; ; from += 1000) {
    let q = supabase.from("section_tests").select(PLACEMENT_COLUMNS);
    if (only.sectionIds) q = q.in("section_id", [...only.sectionIds]);
    if (only.test) q = q.eq(TEST_COLUMN[only.test.kind], only.test.id);
    const { data, error } = await q.order("section_id").order("position").order("created_at").order("id").range(from, from + 999);
    if (error) {
      if (["PGRST202", "42883"].includes(error.code ?? "") || /could not find the function/i.test(error.message ?? "")) throw new Error(SERIES_RUN_AGAIN);
      throw new Error(error.message ?? "Could not read the tests of the series");
    }
    for (const r of data as PlacementRow[]) all.push(toPlacement(r));
    if (data.length < 1000) return all;
  }
}

/**
 * The tests placed in one series, from the shared cache: for the pages
 * students open. Kept a series at a time, so that hundreds of tests in many
 * series never make one entry too large to keep.
 */
export async function seriesPlacements(series: Pick<TestSeries, "id" | "sections">): Promise<Placement[]> {
  const sectionIds = series.sections.filter((s) => !s.archived).map((s) => s.id);
  if (sectionIds.length === 0) return [];
  return unstable_cache(() => readPlacements({ sectionIds }), ["series-placements", series.id, sectionIds.join(",")], { tags: STUDENT_TAGS, revalidate: 300 })();
}

/** Every place one test sits in, from the shared cache: for the door of a single test. */
export async function testPlacements(kind: TestKind, id: string): Promise<Placement[]> {
  return unstable_cache(() => readPlacements({ test: { kind, id } }), ["test-placements", kind, id], { tags: STUDENT_TAGS, revalidate: 300 })();
}

/** The version of supabase/series.sql the database has had; 1 for the first, null before any. */
export async function seriesVersion(): Promise<number | null> {
  const supabase = createAdminClient();
  const { data, error } = await supabase.rpc("series_version");
  if (!error) return Number(data ?? 0);
  if (!notSetUp(error)) throw new Error(`Could not read the series version: ${error.message}`);
  // No such function: the first version of the file, or none at all.
  const { error: tableError } = await supabase.from("test_series").select("id", { count: "exact", head: true });
  if (!tableError) return 1;
  if (notSetUp(tableError)) return null;
  throw new Error(`Could not read the series: ${tableError.message}`);
}

export interface SectionCount {
  tests: number;
  free: number;
  /** Placed, with a day to open that has not come. */
  later: number;
}

/** How many tests each section holds, by section id; a section with none is not in it. */
export async function sectionCounts(): Promise<Record<string, SectionCount> | null> {
  const { data, error } = await createAdminClient().rpc("series_section_counts");
  if (error) {
    if (notSetUp(error)) return null;
    throw new Error(`Could not count the tests: ${error.message}`);
  }
  const counts: Record<string, SectionCount> = {};
  for (const r of (data ?? []) as { section_id: string; tests: number; free: number; later: number }[]) {
    counts[r.section_id] = { tests: Number(r.tests), free: Number(r.free), later: Number(r.later) };
  }
  return counts;
}

/**
 * Where the series tables differ from the old columns, as supabase/series.sql
 * counts it: placements, free marks and the ticks of the three old kinds of
 * package. Every figure of `differs` should be 0. It does not look at a
 * series' status, at opening days or at who would see what: that is
 * lib/series/move-check.ts.
 */
export interface SeriesCheck {
  totals: { series: number; sections: number; papers: number; mocks: number; cbt: number; packages: number; activeEnrollments: number };
  differs: { key: string; label: string; count: number }[];
  clean: boolean;
}

const DIFFERENCES: [key: string, label: string][] = [
  ["papers_missing", "Practice papers, published or not, that sit in no practice section of their own exam's series"],
  ["papers_extra", "Papers kept for Full Mocks only that are placed in a section"],
  ["papers_free", "Places where a practice paper is marked free (the old pages have no free papers)"],
  ["mocks_missing", "Full Mocks, published or not, that sit in no Full Mock section of their own exam's series"],
  ["mocks_free_differ", "Full Mocks whose free mark in their own exam's series differs from their own"],
  ["cbt_missing", "CBT tests, published or not, that sit in no section"],
  ["cbt_free_differ", "CBT tests whose free mark in the ALP CBT-2 series differs from their own"],
  ["packages_differ", "Packages of the three old kinds whose ticked sections differ from their kind"],
  ["students_differ", "Students who hold one of those packages now"],
];

export async function seriesCheck(): Promise<SeriesCheck | null> {
  const { data, error } = await createAdminClient().rpc("series_check");
  if (error) {
    if (notSetUp(error)) return null;
    throw new Error(`Could not run the check: ${error.message}`);
  }
  // An answer that is no object, or lacks one of the nine counts (an older run of the file), is not read as zeros.
  if (data === null || typeof data !== "object" || Array.isArray(data)) throw new Error("Could not run the check: the database sent no counts");
  const c = data as Record<string, unknown>;
  if (DIFFERENCES.some(([key]) => typeof c[key] !== "number" || !Number.isFinite(c[key]))) return null;
  const n = (key: string) => Number(c[key] ?? 0);
  const differs = DIFFERENCES.map(([key, label]) => ({ key, label, count: n(key) }));
  return {
    totals: { series: n("series"), sections: n("sections"), papers: n("placed_papers"), mocks: n("placed_mocks"), cbt: n("placed_cbt"), packages: n("packages"), activeEnrollments: n("active_enrollments") },
    differs,
    clean: differs.every((d) => d.count === 0),
  };
}
