import { createAdminClient } from "@/lib/supabase/admin";
import { cbtChanged } from "@/lib/cbt/cache";
import { CATEGORIES, categoryTitle, testNameOf } from "@/lib/wt/categories";
import { listMocksForAdmin, mocksChanged } from "@/lib/wt/mock";
import { packagesChanged } from "@/lib/packages";
import { SERIES_RUN_AGAIN, readPlacements, seriesChanged } from "./store";
import type { Placement, SeriesAudience, SeriesKind, SeriesStatus, TestKind, TestSeries } from "./types";

/**
 * The panel's reads and writes on the series tables, with the server's
 * key. Every write that touches more than one row is a function in
 * supabase/series.sql, so it either happens whole or not at all.
 */

type Failure = { code?: string; message?: string };

/** The database's refusal, in words an admin can act on. */
function fail(error: Failure): Error {
  if (["PGRST202", "42883"].includes(error.code ?? "") || /could not find the function/i.test(error.message ?? "")) return new Error(SERIES_RUN_AGAIN);
  return new Error(error.message ?? "The database refused the change");
}

async function call<T>(fn: string, args: Record<string, unknown> = {}): Promise<T> {
  const { data, error } = await createAdminClient().rpc(fn, args);
  if (error) throw fail(error);
  return data as T;
}

// ---------------------------------------------------------------------------
// Reads
// ---------------------------------------------------------------------------

/** A key that names a test across the three tables. */
export function testKey(kind: TestKind, id: string): string {
  return `${kind}:${id}`;
}

/** The tests placed in one section, in order. */
export function loadPlacements(sectionId: string): Promise<Placement[]> {
  return readPlacements({ sectionIds: [sectionId] });
}

/** Where a test is placed. */
export interface PlacedAt {
  placementId: string;
  seriesSlug: string;
  seriesName: string;
  sectionId: string;
  sectionSlug: string;
  sectionName: string;
  /** The name it goes by there; blank: its own. */
  title: string;
  isFree: boolean;
  /** Its series or its section is put away. */
  away: boolean;
}

/** Every place each test sits in, by testKey(). */
export async function placedEverywhere(tree: TestSeries[]): Promise<Map<string, PlacedAt[]>> {
  const sections = new Map<string, { series: TestSeries; slug: string; name: string; archived: boolean }>();
  for (const series of tree) for (const s of series.sections) sections.set(s.id, { series, slug: s.slug, name: s.name, archived: s.archived });
  const map = new Map<string, PlacedAt[]>();
  for (const p of await readPlacements()) {
    const at = sections.get(p.sectionId);
    if (!at) continue;
    const key = testKey(p.kind, p.testId);
    const list = map.get(key) ?? [];
    list.push({
      placementId: p.id,
      seriesSlug: at.series.slug,
      seriesName: at.series.name,
      sectionId: p.sectionId,
      sectionSlug: at.slug,
      sectionName: at.name,
      title: p.title,
      isFree: p.isFree,
      away: at.archived || at.series.archived,
    });
    map.set(key, list);
  }
  return map;
}

/** A test as the bank lists it, whichever of the three tables it lives in. */
export interface BankTest {
  kind: TestKind;
  id: string;
  name: string;
  nameHi: string;
  /** A paper: its test and kind of question. A CBT test: its group label. A Full Mock: how many tests it holds. */
  group: string;
  /** A paper's test, 1 to 5; null for the rest. */
  battery: number | null;
  published: boolean;
  /** A paper kept for Full Mocks: it cannot be placed for practice. */
  mockOnly: boolean;
  /** Where the panel edits it. */
  editHref: string;
}

interface PaperLite {
  id: string;
  slug: string;
  display_name: string;
  is_published: boolean;
  category: string;
  mock_only: boolean | null;
  series?: string | null;
}

/** Every practice paper, in the order the papers page lists them. */
async function loadPapers(): Promise<BankTest[]> {
  const supabase = createAdminClient();
  const read = async (columns: string) => {
    const rows: PaperLite[] = [];
    for (let from = 0; ; from += 1000) {
      const { data, error } = await supabase.from("watch_papers").select(columns).order("category").order("sort_order").order("created_at").range(from, from + 999);
      if (error) return { rows: null, error };
      rows.push(...(data as unknown as PaperLite[]));
      if (data.length < 1000) return { rows, error: null };
    }
  };
  // The series column came with a later SQL file: a database without it still lists its papers.
  let got = await read("id, slug, display_name, is_published, category, mock_only, series");
  if (got.error && /series/i.test(got.error.message)) got = await read("id, slug, display_name, is_published, category, mock_only");
  if (got.error || !got.rows) throw fail(got.error ?? {});
  return got.rows.map((p) => {
    const battery = CATEGORIES.find((c) => c.id === p.category)?.battery ?? null;
    const kindOfTest = p.series?.trim() || categoryTitle(p.category);
    return {
      kind: "paper" as const,
      id: p.id,
      name: p.display_name,
      nameHi: "",
      group: battery ? `${testNameOf(battery)} · ${kindOfTest}` : kindOfTest,
      battery,
      published: p.is_published,
      mockOnly: p.mock_only === true,
      editHref: `/admin/papers/${p.slug}`,
    };
  });
}

/** Every test of one kind, in the order its own page lists it. */
export async function bankTests(kind: TestKind): Promise<BankTest[]> {
  if (kind === "paper") return loadPapers();
  if (kind === "mock") {
    return (await listMocksForAdmin()).map((m) => ({
      kind: "mock" as const,
      id: m.id,
      name: m.name,
      nameHi: "",
      group: `${m.paperIds.length} ${m.paperIds.length === 1 ? "test" : "tests"}`,
      battery: null,
      published: m.isPublished,
      mockOnly: false,
      editHref: `/admin/mocks/${m.slug}`,
    }));
  }
  const { data, error } = await createAdminClient().from("cbt_tests").select("id, title_en, title_hi, group_label, is_published, sort").order("sort").order("title_en");
  if (error) {
    // The CBT tables are their own SQL file: without it there are simply no CBT tests.
    if (/does not exist|schema cache|could not find/i.test(error.message)) return [];
    throw fail(error);
  }
  return (data as { id: string; title_en: string; title_hi: string | null; group_label: string | null; is_published: boolean }[]).map((t) => ({
    kind: "cbt" as const,
    id: t.id,
    name: t.title_en,
    nameHi: t.title_hi ?? "",
    group: t.group_label ?? "",
    battery: null,
    published: t.is_published,
    mockOnly: false,
    editHref: `/admin/cbt/${t.id}`,
  }));
}

/**
 * How many questions of each CBT test have no solution in either
 * language, by test id (a test with none is left out). For the list an
 * admin reads before a series goes live. Null where the CBT tables are
 * not there.
 */
export async function unsolvedQuestions(testIds: string[]): Promise<Record<string, number> | null> {
  const supabase = createAdminClient();
  const counts: Record<string, number> = {};
  for (let i = 0; i < testIds.length; i += 100) {
    const batch = testIds.slice(i, i + 100);
    for (let from = 0; ; from += 1000) {
      const { data, error } = await supabase.from("cbt_questions").select("id, test_id").in("test_id", batch).eq("explain_en", "").eq("explain_hi", "").order("id").range(from, from + 999);
      if (error) {
        if (/does not exist|schema cache|could not find/i.test(error.message)) return null;
        throw fail(error);
      }
      for (const r of data as { test_id: string }[]) counts[r.test_id] = (counts[r.test_id] ?? 0) + 1;
      if (data.length < 1000) break;
    }
  }
  return counts;
}

/** How many students hold each package: all, and those still running. One small count a figure. */
export async function packageHolders(packageIds: string[]): Promise<Record<string, { all: number; running: number }>> {
  const supabase = createAdminClient();
  const now = new Date().toISOString();
  const out: Record<string, { all: number; running: number }> = {};
  await Promise.all(
    packageIds.map(async (id) => {
      const [all, running] = await Promise.all([
        supabase.from("enrollments").select("id", { count: "exact", head: true }).eq("package_id", id),
        supabase.from("enrollments").select("id", { count: "exact", head: true }).eq("package_id", id).or(`expires_at.is.null,expires_at.gt.${now}`),
      ]);
      out[id] = { all: all.count ?? 0, running: running.count ?? 0 };
    }),
  );
  return out;
}

// ---------------------------------------------------------------------------
// Writes: a series
// ---------------------------------------------------------------------------

export async function createSeries(input: { name: string; nameHi: string; heading: string; kind: SeriesKind }): Promise<string> {
  const slug = await call<string>("series_create", { p_name: input.name, p_name_hi: input.nameHi, p_heading: input.heading, p_kind: input.kind });
  seriesChanged();
  return slug;
}

export async function duplicateSeries(seriesId: string, name: string): Promise<string> {
  const slug = await call<string>("series_duplicate", { p_series: seriesId, p_name: name });
  seriesChanged();
  return slug;
}

export async function moveSeries(seriesId: string, direction: -1 | 1): Promise<void> {
  await call("series_move", { p_id: seriesId, p_dir: direction });
  seriesChanged();
}

export interface SeriesDetails {
  name: string;
  nameHi: string;
  heading: string;
  status: SeriesStatus;
  audience: SeriesAudience;
  note: string;
  noteHi: string;
}

export async function saveSeries(seriesId: string, d: SeriesDetails): Promise<void> {
  const { data, error } = await createAdminClient()
    .from("test_series")
    .update({ name: d.name, name_hi: d.nameHi, heading: d.heading, status: d.status, audience: d.audience, note: d.note, note_hi: d.noteHi, updated_at: new Date().toISOString() })
    .eq("id", seriesId)
    .select("id");
  if (error) throw fail(error);
  if (!data?.length) throw new Error("That series no longer exists");
  seriesChanged();
}

/** Puts a series away, or brings it back as a draft. Its tests, packages and results stay. */
export async function archiveSeries(seriesId: string, away: boolean): Promise<void> {
  const { data, error } = await createAdminClient()
    .from("test_series")
    .update(away ? { archived_at: new Date().toISOString(), updated_at: new Date().toISOString() } : { archived_at: null, status: "draft", updated_at: new Date().toISOString() })
    .eq("id", seriesId)
    .select("id");
  if (error) throw fail(error);
  if (!data?.length) throw new Error("That series no longer exists");
  seriesChanged();
}

// ---------------------------------------------------------------------------
// Writes: a section
// ---------------------------------------------------------------------------

export async function addSection(seriesId: string, input: { name: string; nameHi: string; holds: TestKind }): Promise<string> {
  const id = await call<string>("series_section_add", { p_series: seriesId, p_name: input.name, p_name_hi: input.nameHi, p_holds: input.holds });
  seriesChanged();
  packagesChanged();
  return id;
}

export async function saveSection(sectionId: string, d: { name: string; nameHi: string; isFree: boolean }): Promise<void> {
  const { data, error } = await createAdminClient()
    .from("series_sections")
    .update({ name: d.name, name_hi: d.nameHi, is_free: d.isFree, updated_at: new Date().toISOString() })
    .eq("id", sectionId)
    .select("id");
  if (error) throw fail(error);
  if (!data?.length) throw new Error("That section no longer exists");
  seriesChanged();
}

export async function moveSection(sectionId: string, direction: -1 | 1): Promise<void> {
  await call("series_section_move", { p_id: sectionId, p_dir: direction });
  seriesChanged();
}

export async function archiveSection(sectionId: string, away: boolean): Promise<void> {
  await call("series_section_archive", { p_id: sectionId, p_on: away });
  seriesChanged();
  packagesChanged();
}

// ---------------------------------------------------------------------------
// Writes: the tests in a section
// ---------------------------------------------------------------------------

/** Ids go to the database a hundred at a time: a long list in one request is refused by its length. */
async function inBatches(ids: string[], each: (batch: string[]) => Promise<number>): Promise<number> {
  let total = 0;
  for (let i = 0; i < ids.length; i += 100) total += await each(ids.slice(i, i + 100));
  return total;
}

/** Places tests at the end of a section, in the order given. Returns how many went in. */
export async function addTests(sectionId: string, testIds: string[]): Promise<number> {
  if (!testIds.length) return 0;
  const placed = await call<number>("series_add_tests", { p_section: sectionId, p_tests: testIds });
  seriesChanged();
  return Number(placed ?? 0);
}

export async function removeTests(placementIds: string[]): Promise<number> {
  const removed = await inBatches(placementIds, async (batch) => Number((await call<number>("series_remove_tests", { p_ids: batch })) ?? 0));
  seriesChanged();
  return removed;
}

/** Moves a test to a place in its section; 1 is the top. */
export async function moveTest(placementId: string, to: number): Promise<void> {
  await call("series_test_move", { p_id: placementId, p_to: Math.round(to) });
  seriesChanged();
}

/** Puts several tests of one section at the places typed for them, in one go. Returns how many were placed. */
export async function placeTests(moves: { id: string; to: number }[]): Promise<number> {
  if (!moves.length) return 0;
  const placed = await call<number>("series_tests_place", { p_ids: moves.map((m) => m.id), p_to: moves.map((m) => Math.round(m.to)) });
  seriesChanged();
  return Number(placed ?? 0);
}

/**
 * Marks placed tests free, or not. A Full Mock's and a CBT test's own
 * mark follows under the series the student pages list it in today, so
 * their caches are dropped with the series'.
 */
export async function setFree(placementIds: string[], free: boolean): Promise<number> {
  const changed = await inBatches(placementIds, async (batch) => Number((await call<number>("series_set_free", { p_ids: batch, p_free: free })) ?? 0));
  seriesChanged();
  mocksChanged();
  cbtChanged();
  return changed;
}

/** The day placed tests open; null: open now. */
export async function setOpens(placementIds: string[], at: string | null): Promise<number> {
  const changed = await inBatches(placementIds, async (batch) => Number((await call<number>("series_set_opens", { p_ids: batch, p_at: at })) ?? 0));
  seriesChanged();
  return changed;
}

/** The name a test goes by in its section; blank: its own. */
export async function renameTest(placementId: string, title: string, titleHi: string): Promise<void> {
  const { error } = await createAdminClient().from("section_tests").update({ title, title_hi: titleHi, updated_at: new Date().toISOString() }).eq("id", placementId);
  if (error) throw fail(error);
  seriesChanged();
}

/** What became of tests sent to another section. */
export interface Sent {
  /** The section they went to; with its series' name when that is another series. */
  to: string;
  /** Placed there by this. */
  arrived: number;
  /** In that section before: left as they are there. */
  already: number;
  /** Not taken by that section (a paper since kept for Full Mocks only). */
  refused: number;
  /** Arrived with the free mark the site already shows for them in that series, which is not the one they had here. */
  ownMark: number;
  /** Taken out of the section they came from: a move. */
  left: number;
}

/**
 * The tests among these whose own free mark belongs to this series. A Full
 * Mock and a CBT test carry such a mark, which the student pages read
 * today, under one series (supabase/series.sql keeps it in step there).
 */
async function ownMarkIn(seriesSlug: string, kind: TestKind, testIds: string[]): Promise<Set<string>> {
  if (kind === "paper" || !testIds.length) return new Set();
  if (kind === "cbt") return new Set(seriesSlug === "alp-cbt-2" ? testIds : []);
  const supabase = createAdminClient();
  const own = new Set<string>();
  for (let i = 0; i < testIds.length; i += 100) {
    const { data, error } = await supabase.from("mock_tests").select("id, exam").in("id", testIds.slice(i, i + 100));
    if (error) throw fail(error);
    for (const m of (data ?? []) as { id: string; exam: string | null }[]) if ((m.exam ?? "alp") === seriesSlug) own.add(m.id);
  }
  return own;
}

/**
 * Sends placed tests of one section to another that holds the same kind
 * of test, in this series or in another. Each arrives at the end of it
 * with its free mark and its opening day (a test not yet open does not
 * open by being sent), and within one series with the name it goes by
 * there. A test that section already has is left as it is there. A move
 * then takes the tests out of the section they came from.
 *
 * One mark is not carried. Sent into the series its own free mark belongs
 * to, a Full Mock or a CBT test keeps that mark: sending tests about never
 * changes what is free on the site today.
 *
 * It is made of the steps a hand would take, in the order that loses
 * nothing: placed there, marked, and only then taken out here. Should a
 * step fail, the tests are in both sections, never in neither.
 */
export async function sendTests(fromSectionId: string, placementIds: string[], toSectionId: string, move: boolean): Promise<Sent> {
  if (fromSectionId === toSectionId) throw new Error("They are in that section already");
  const supabase = createAdminClient();
  const { data: section, error: noSection } = await supabase.from("series_sections").select("id, name, holds, archived_at, series_id").eq("id", toSectionId).maybeSingle();
  if (noSection) throw fail(noSection);
  const target = section as { id: string; name: string; holds: TestKind; archived_at: string | null; series_id: string } | null;
  if (!target || target.archived_at) throw new Error("That section is no longer there: reload the page and choose again");

  const wanted = new Set(placementIds);
  const here = (await loadPlacements(fromSectionId)).filter((p) => wanted.has(p.id));
  if (!here.length) throw new Error("Those tests are no longer in this section: reload the page");
  if (here[0].kind !== target.holds) throw new Error(`"${target.name}" holds another kind of test`);

  const { data: from, error: noFrom } = await supabase.from("series_sections").select("series_id").eq("id", fromSectionId).maybeSingle();
  if (noFrom) throw fail(noFrom);
  const { data: its, error: noSeries } = await supabase.from("test_series").select("slug, name").eq("id", target.series_id).maybeSingle();
  if (noSeries) throw fail(noSeries);
  const series = its as { slug: string; name: string } | null;
  const sameSeries = (from as { series_id: string } | null)?.series_id === target.series_id;
  const to = sameSeries ? target.name : `${series?.name ?? "another series"} › ${target.name}`;

  try {
    const before = new Set((await loadPlacements(toSectionId)).map((p) => p.testId));
    const fresh = here.filter((p) => !before.has(p.testId));
    if (fresh.length) await call<number>("series_add_tests", { p_section: toSectionId, p_tests: fresh.map((p) => p.testId) });

    // What arrived, each beside what it was here.
    const there = new Map((await loadPlacements(toSectionId)).map((p) => [p.testId, p]));
    const arrived = fresh.flatMap((was) => {
      const now = there.get(was.testId);
      return now ? [{ was, now }] : [];
    });
    if (sameSeries) {
      for (const { was, now } of arrived) {
        if (was.title === now.title && was.titleHi === now.titleHi) continue;
        const { error } = await supabase.from("section_tests").update({ title: was.title, title_hi: was.titleHi, updated_at: new Date().toISOString() }).eq("id", now.id);
        if (error) throw fail(error);
      }
    }
    const own = await ownMarkIn(series?.slug ?? "", target.holds, arrived.map((a) => a.was.testId));
    for (const free of [true, false]) {
      const marks = arrived.filter((a) => !own.has(a.was.testId) && a.was.isFree === free && a.now.isFree !== free).map((a) => a.now.id);
      if (marks.length) await inBatches(marks, async (batch) => Number((await call<number>("series_set_free", { p_ids: batch, p_free: free })) ?? 0));
    }
    const byDay = new Map<string, string[]>();
    for (const a of arrived) if (a.was.opensAt !== null && a.was.opensAt !== a.now.opensAt) byDay.set(a.was.opensAt, [...(byDay.get(a.was.opensAt) ?? []), a.now.id]);
    for (const [at, ids] of byDay) await inBatches(ids, async (batch) => Number((await call<number>("series_set_opens", { p_ids: batch, p_at: at })) ?? 0));

    // Only what is in the other section now leaves this one.
    const gone = move ? here.filter((p) => there.has(p.testId)).map((p) => p.id) : [];
    const left = gone.length ? await inBatches(gone, async (batch) => Number((await call<number>("series_remove_tests", { p_ids: batch })) ?? 0)) : 0;
    return {
      to,
      arrived: arrived.length,
      already: here.length - fresh.length,
      refused: fresh.length - arrived.length,
      ownMark: arrived.filter((a) => own.has(a.was.testId) && a.was.isFree !== a.now.isFree).length,
      left,
    };
  } finally {
    // Whatever was done, the pages that read the series are asked afresh.
    seriesChanged();
  }
}

// ---------------------------------------------------------------------------
// Writes: a package
// ---------------------------------------------------------------------------

/** Says what a package opens. Returns the kind the database put it under. */
export async function setPackageSections(packageId: string, sectionIds: string[]): Promise<string> {
  const kind = await call<string>("series_package_sections", { p_package: packageId, p_sections: sectionIds });
  seriesChanged();
  packagesChanged();
  return kind;
}

/** The two things about a package only the series SQL knows. */
export async function savePackageExtras(packageId: string, d: { seriesId: string | null; validTill: string | null }): Promise<void> {
  const { error } = await createAdminClient().from("packages").update({ series_id: d.seriesId, valid_till: d.validTill, updated_at: new Date().toISOString() }).eq("id", packageId);
  if (error) throw fail(error);
  packagesChanged();
}
