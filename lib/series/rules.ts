import type { Placement, SeriesSection, TestSeries } from "./types";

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
