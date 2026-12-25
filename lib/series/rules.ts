import type { Placement, SeriesKind, SeriesSection, TestKind, TestSeries } from "./types";

/**
 * Who may open what, worked out from plain values so it can be checked
 * without a database. Nothing here reads the clock but through `now`.
 */

/** What a student finds at a test where it is placed. */
export type Door =
  /** A package of theirs opens the section. */
  | "open"
  /** Free here: any signed-in student of the series. */
  | "free"
  /** Placed and shown, with the day it opens. */
  | "later"
  /** Shown with a lock: a package opens it. */
  | "locked"
  /** Not theirs to see: the series is not live, is put away, or is for its own students only. */
  | "hidden";

export interface SeriesAccess {
  /** The admin: everything is open. */
  all: boolean;
  /** The sections the student's running packages open. */
  sections: ReadonlySet<string>;
}

/** The sections a student's packages open right now: every section of every package still running. */
export function openSections(
  held: readonly { packageId: string; expiresAt: string | null }[],
  packageSections: Readonly<Record<string, readonly string[]>>,
  now: number = Date.now(),
): Set<string> {
  const open = new Set<string>();
  for (const h of held) {
    if (h.expiresAt !== null && new Date(h.expiresAt).getTime() <= now) continue;
    for (const section of packageSections[h.packageId] ?? []) open.add(section);
  }
  return open;
}

type SeriesGate = Pick<TestSeries, "status" | "audience" | "archived"> & { sections: readonly Pick<SeriesSection, "id">[] };

/** Whether a student may go into a series: it is live, and theirs to see. */
export function seriesOpenTo(series: SeriesGate, access: SeriesAccess): boolean {
  if (access.all) return true;
  if (series.archived || series.status !== "live") return false;
  if (series.audience === "own") return series.sections.some((s) => access.sections.has(s.id));
  return true;
}

/** Whether a series has a card on a student's list: a live one they may enter, or one that is coming. */
export function seriesListedFor(series: SeriesGate, access: SeriesAccess): boolean {
  if (access.all) return !series.archived;
  if (series.archived) return false;
  if (series.status === "soon") return series.audience === "everyone";
  return seriesOpenTo(series, access);
}

/** What a student finds at one placement of a test. */
export function doorOf(
  placement: Pick<Placement, "isFree" | "opensAt">,
  section: Pick<SeriesSection, "id" | "archived" | "isFree">,
  series: SeriesGate,
  access: SeriesAccess,
  now: number = Date.now(),
): Door {
  if (access.all) return "open";
  if (section.archived || !seriesOpenTo(series, access)) return "hidden";
  if (placement.opensAt !== null && new Date(placement.opensAt).getTime() > now) return "later";
  if (access.sections.has(section.id)) return "open";
  return placement.isFree || section.isFree ? "free" : "locked";
}

const RANK: Record<Door, number> = { open: 4, free: 3, later: 2, locked: 1, hidden: 0 };

/** A test placed in several sections is as open as its most open placement. */
export function bestDoor(doors: readonly Door[]): Door {
  let best: Door = "hidden";
  for (const d of doors) if (RANK[d] > RANK[best]) best = d;
  return best;
}

export function mayTake(door: Door): boolean {
  return door === "open" || door === "free";
}

/**
 * The name a test goes by where it is placed: the series' own name for it,
 * else the test's. A series that renamed a test in English only keeps that
 * name in Hindi too, rather than fall back to the test's old Hindi name.
 */
export function placedTitle(placement: Pick<Placement, "title" | "titleHi">, own: { en: string; hi?: string }, hindi = false): string {
  if (hindi) return placement.titleHi.trim() || placement.title.trim() || own.hi?.trim() || own.en;
  return placement.title.trim() || own.en;
}

/** A test as one series offers it to one student. */
export interface Offered<T> {
  test: T;
  /** The placement it is named and ordered by: its first in the series' own order. */
  placement: Placement;
  /** As open as its most open placement in this series. */
  door: Door;
  /** The day it opens, while that is still to come. */
  opensAt: string | null;
  /** Placed here in the last few days. */
  isNew: boolean;
  /** Marked free somewhere in this series, whether or not this student needs that. */
  free: boolean;
  /** Every section of this series it sits in: a package that opens one of them opens it. */
  sectionIds: string[];
}

const DAY_MS = 86400000;

/**
 * The tests of one kind a series offers a student, in the series' order:
 * section by section, each test once. A test the caller does not hand in
 * (unpublished, or not on offer) is left out, and so is one the student is
 * not to see.
 */
export function seriesTests<T>(
  series: Pick<TestSeries, "status" | "audience" | "archived" | "sections">,
  kind: TestKind,
  placements: readonly Placement[],
  tests: ReadonlyMap<string, T>,
  access: SeriesAccess,
  now: number = Date.now(),
  newDays = 7,
): Offered<T>[] {
  const bySection = new Map<string, Placement[]>();
  for (const p of placements) {
    if (p.kind !== kind) continue;
    const list = bySection.get(p.sectionId);
    if (list) list.push(p);
    else bySection.set(p.sectionId, [p]);
  }
  // "New" is a test added after the series was first filled: placed in the
  // last days, and more than a day after the series' first test of the
  // kind. (The day a series is set up, all of it is that day's.)
  let first = Infinity;
  for (const section of series.sections) {
    if (section.archived || section.holds !== kind) continue;
    for (const p of bySection.get(section.id) ?? []) first = Math.min(first, new Date(p.createdAt).getTime());
  }
  const isNew = (p: Placement) => {
    const at = new Date(p.createdAt).getTime();
    return now - at < newDays * DAY_MS && at - first > DAY_MS;
  };
  const out = new Map<string, Offered<T>>();
  for (const section of series.sections) {
    if (section.archived || section.holds !== kind) continue;
    const here = (bySection.get(section.id) ?? []).slice().sort((a, b) => a.position - b.position || a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id));
    for (const p of here) {
      const test = tests.get(p.testId);
      if (test === undefined) continue;
      const door = doorOf(p, section, series, access, now);
      if (door === "hidden") continue;
      const opensAt = door === "later" ? p.opensAt : null;
      const free = p.isFree || section.isFree;
      const seen = out.get(p.testId);
      if (!seen) {
        out.set(p.testId, { test, placement: p, door, opensAt, isNew: isNew(p), free, sectionIds: [section.id] });
        continue;
      }
      seen.sectionIds.push(section.id);
      seen.free ||= free;
      if (RANK[door] > RANK[seen.door]) {
        seen.door = door;
        seen.opensAt = opensAt;
      } else if (door === "later" && seen.door === "later" && opensAt !== null && (seen.opensAt === null || opensAt < seen.opensAt)) {
        seen.opensAt = opensAt;
      }
    }
  }
  return [...out.values()];
}

/**
 * A test is as open as its most open place: a row locked in this series
 * that another series the student has entered opens (their package there,
 * or free there) is open in this list too, so nobody is offered a package
 * for a test they can already sit. `others` are those other series, each
 * with the tests placed in it.
 */
export function raiseLocked<T extends { id: string }>(
  offered: Offered<T>[],
  kind: TestKind,
  others: readonly { series: Pick<TestSeries, "status" | "audience" | "archived" | "sections">; placements: readonly Placement[] }[],
  access: SeriesAccess,
  now: number = Date.now(),
): void {
  if (!offered.some((o) => o.door === "locked")) return;
  const elsewhere = new Map<string, Door>();
  for (const other of others) {
    const sections = new Map(other.series.sections.map((x) => [x.id, x]));
    for (const p of other.placements) {
      const section = sections.get(p.sectionId);
      if (p.kind !== kind || !section) continue;
      const door = doorOf(p, section, other.series, access, now);
      if (door === "open" || (door === "free" && elsewhere.get(p.testId) !== "open")) elsewhere.set(p.testId, door);
    }
  }
  for (const o of offered) {
    if (o.door !== "locked") continue;
    const door = elsewhere.get(o.test.id);
    if (!door) continue;
    o.door = door;
    if (door === "free") o.free = true;
  }
}

/** What a student finds at one test, over every place it sits in. */
export interface TestDoor {
  door: Door;
  /** The day it opens, while every place it sits in is still to open. */
  opensAt: string | null;
  /** The sections it sits in that the student may see: a package that opens one of them opens it. */
  sectionIds: string[];
  /** The placement it is most open at (of equals, the one in the series the student is looking at): its name there is the name to show. */
  at: Placement | null;
  /** Marked free somewhere the student may see it. */
  free: boolean;
}

/** The door of one test, from all its placements and the series they are in. */
export function testDoor(placements: readonly Placement[], tree: readonly TestSeries[], access: SeriesAccess, now: number = Date.now(), prefer: string | null = null): TestDoor {
  const where = new Map<string, { series: TestSeries; section: SeriesSection }>();
  for (const series of tree) for (const section of series.sections) where.set(section.id, { series, section });
  const out: TestDoor = { door: "hidden", opensAt: null, sectionIds: [], at: null, free: false };
  let atPreferred = false;
  for (const p of placements) {
    const here = where.get(p.sectionId);
    if (!here) continue;
    const door = doorOf(p, here.section, here.series, access, now);
    if (door === "hidden") continue;
    out.sectionIds.push(p.sectionId);
    if (p.isFree || here.section.isFree) out.free = true;
    if (door === "later" && p.opensAt !== null && (out.opensAt === null || p.opensAt < out.opensAt)) out.opensAt = p.opensAt;
    const preferred = prefer !== null && here.series.id === prefer;
    if (RANK[door] > RANK[out.door] || (RANK[door] === RANK[out.door] && preferred && !atPreferred)) {
      out.door = door;
      out.at = p;
      atPreferred = preferred;
    }
  }
  if (out.door !== "later") out.opensAt = null;
  return out;
}

export interface OfferPackage {
  id: string;
  slug: string;
  name: string;
  priceInr: number;
  /** The series it is sold under. */
  exam: string;
}

/** The series a package belongs to: the one it was made in, else the one its exam names. */
export function homeOf<S extends Pick<TestSeries, "id" | "slug">>(p: { seriesId: string | null; exam: string }, tree: readonly S[]): S | null {
  return (p.seriesId ? tree.find((s) => s.id === p.seriesId) : null) ?? tree.find((s) => s.slug === p.exam) ?? null;
}

/**
 * The package to show at a locked test: one on sale that opens a section
 * the test sits in. Of several, one sold under the series the student is
 * looking at comes first, then the cheapest.
 */
export function pickOffer<P extends OfferPackage>(sectionIds: readonly string[], packages: readonly P[], ticks: Readonly<Record<string, readonly string[]>>, prefer: string | null = null): P | null {
  const wanted = new Set(sectionIds);
  const fits = packages.filter((p) => (ticks[p.id] ?? []).some((s) => wanted.has(s)));
  fits.sort((a, b) => Number(b.exam === prefer) - Number(a.exam === prefer) || a.priceInr - b.priceInr || a.name.localeCompare(b.name));
  return fits[0] ?? null;
}

/**
 * The series of one kind a student's pages show: the one they chose when
 * it is still theirs to enter, else the first they hold a package for,
 * else the first they said they are preparing for, else the first that
 * is live.
 */
export function pickCurrent<S extends Pick<TestSeries, "slug" | "kind" | "status" | "sections">>(entered: readonly S[], kind: SeriesKind, chosen: string | null, access: SeriesAccess, preparing: readonly string[] = []): S | null {
  const mine = entered.filter((s) => s.kind === kind);
  return (
    mine.find((s) => chosen !== null && s.slug === chosen) ??
    mine.find((s) => s.status === "live" && s.sections.some((x) => access.sections.has(x.id))) ??
    mine.find((s) => s.status === "live" && preparing.includes(s.slug)) ??
    mine.find((s) => s.status === "live") ??
    mine[0] ??
    null
  );
}
