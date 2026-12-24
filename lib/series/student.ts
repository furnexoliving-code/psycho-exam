import { cache } from "react";
import { cookies } from "next/headers";
import { enrollmentsOf, listPackages, rupees, type Enrollment, type Package } from "@/lib/packages";
import { seriesSettings } from "@/lib/settings";
import type { PaperSummary } from "@/lib/wt/db";
import type { MockTest } from "@/lib/wt/mock";
import type { CbtTest } from "@/lib/cbt/types";
import { doorOf, mayTake, openSections, pickCurrent, pickOffer, placedTitle, seriesListedFor, seriesOpenTo, seriesTests, testDoor, type Door, type Offered, type SeriesAccess } from "./rules";
import { packageSections, seriesPlacements, seriesTree, testPlacements } from "./store";
import type { Placement, TestKind, TestSeries } from "./types";

/**
 * The test series as a student's pages read them. While the admin has not
 * switched the student pages over (Test Series in the panel), or on a
 * database the series SQL has not reached, studentScope() answers null and
 * every page works the old way, by the kind of package alone.
 */

/** The series a student chose to look at, when more than one is theirs. */
export const SERIES_COOKIE = "kc_series";
/** The admin's own look at the student pages before switching everyone over. */
export const PREVIEW_COOKIE = "kc_series_preview";
/** The admin looking at the pages as a student would: "none" (no package), or a package's id (a holder of it). */
export const AS_COOKIE = "kc_series_as";

export interface StudentScope {
  access: SeriesAccess;
  /** Every series, the put-away ones included: for looking a section up. */
  tree: TestSeries[];
  /** The series this student may go into, in the panel's order. The admin: every one not put away. */
  entered: TestSeries[];
  /** Those with a card on the student's list: the ones entered, and the ones coming soon. */
  listed: TestSeries[];
  /** The psycho-test series the practice, Full Mock and dashboard pages show; null: none is theirs. */
  current: TestSeries | null;
  /** The CBT series the CBT pages show. */
  cbt: TestSeries | null;
  /** The sections each package opens. */
  ticks: Record<string, string[]>;
  enrollments: Enrollment[];
  /** The admin looking before everyone is switched over. */
  preview: boolean;
  /** The account is the admin's. */
  admin: boolean;
  /** The admin is looking as a student would: "none", or the id of the package held. Null: as themselves, everything open. */
  viewAs: string | null;
  /** For the admin alone: the packages they can look as a holder of. */
  viewChoices: { id: string; name: string }[];
}

const scopeOf = cache(async (userId: string, role: string, preparing: string): Promise<StudentScope | null> => {
  const settings = await seriesSettings();
  let preview = false;
  if (!settings.students) {
    if (role !== "admin") return null;
    preview = (await cookies()).get(PREVIEW_COOKIE)?.value === "1";
    if (!preview) return null;
  }
  const [tree, ticks, held] = await Promise.all([seriesTree(), packageSections(), enrollmentsOf(userId)]);
  // The series tables, or the packages, are not in the database: the old way.
  if (!tree || !ticks || held === null) return null;

  const jar = await cookies();
  const admin = role === "admin";
  // The admin may look as a student would. Only the admin's own pages change, and only what they show.
  const onSale = admin ? await listPackages() : [];
  const as = admin ? (jar.get(AS_COOKIE)?.value ?? null) : null;
  const viewAs = as === "none" || (as !== null && onSale.some((p) => p.id === as)) ? as : null;
  const access: SeriesAccess = viewAs
    ? { all: false, sections: new Set(viewAs === "none" ? [] : (ticks[viewAs] ?? [])) }
    : { all: admin, sections: openSections(held.map((e) => ({ packageId: e.package.id, expiresAt: e.expiresAt })), ticks) };
  const kept = tree.filter((s) => !s.archived);
  const entered = kept.filter((s) => seriesOpenTo(s, access));
  const chosen = jar.get(SERIES_COOKIE)?.value ?? null;
  const said = preparing ? preparing.split(",") : [];
  return {
    access,
    tree,
    entered,
    listed: kept.filter((s) => seriesListedFor(s, access)),
    current: pickCurrent(entered, "psycho", chosen, access, said),
    cbt: pickCurrent(entered, "cbt", chosen, access, said),
    ticks,
    enrollments: held,
    preview,
    admin,
    viewAs,
    viewChoices: onSale.filter((p) => homeOf(p, kept) !== null).slice(0, 8).map((p) => ({ id: p.id, name: p.name })),
  };
});

/** What the page being drawn found out, kept for the header it draws afterwards. */
const drawn = cache((): { scope: StudentScope | null } => ({ scope: null }));

/** How the series stand for this account; null: the pages work the old way. */
export async function studentScope(profile: { id: string; role: string; prep_exams?: string[] | null }): Promise<StudentScope | null> {
  const scope = await scopeOf(profile.id, profile.role, (profile.prep_exams ?? []).join(","));
  drawn().scope = scope;
  return scope;
}

/** The scope the page worked out, for the parts drawn inside it (the header's tabs and series chips). Null: the old way, or the page did not ask. */
export function scopeOfThisPage(): StudentScope | null {
  return drawn().scope;
}

/** The package shown at a lock. */
export interface Offer {
  slug: string;
  name: string;
  /** "₹499" */
  price: string;
  href: string;
}

/** The series a package belongs to: the one it was made in, else the one its exam names. */
function homeOf(p: Pick<Package, "seriesId" | "exam">, tree: readonly TestSeries[]): TestSeries | null {
  return (p.seriesId ? tree.find((s) => s.id === p.seriesId) : null) ?? tree.find((s) => s.slug === p.exam) ?? null;
}

/** The packages on sale that this student may be shown: those of a live series they may enter. */
async function offerable(scope: StudentScope): Promise<Package[]> {
  const mine = new Set(scope.entered.filter((s) => s.status === "live").map((s) => s.id));
  return (await listPackages()).filter((p) => {
    const home = homeOf(p, scope.tree);
    return home !== null && mine.has(home.id);
  });
}

/** The packages of one series, as the packages page lists them. */
export interface PackageShelf {
  id: string;
  slug: string;
  title: string;
  titleHi: string;
  packages: Package[];
}

export interface PackageShelves {
  shelves: PackageShelf[];
  /** What each package opens, by package id: the names of its sections (with the series' name when it is another series'). */
  opens: Map<string, string[]>;
}

function shelvesOf(packages: readonly Package[], series: readonly TestSeries[], tree: readonly TestSeries[], ticks: Readonly<Record<string, readonly string[]>>, first: string | null): PackageShelves {
  // Each section with its place in the panel's order, so a package's lines read in that order (Practice before Full Mock), not in the order the ticks were saved.
  const where = new Map<string, { name: string; series: TestSeries; at: number }>();
  let at = 0;
  for (const t of tree) if (!t.archived) for (const x of t.sections) if (!x.archived) where.set(x.id, { name: x.name, series: t, at: at++ });
  const order = [...series].sort((a, b) => Number(b.id === first) - Number(a.id === first));
  const shelves: PackageShelf[] = [];
  const opens = new Map<string, string[]>();
  for (const t of order) {
    const mine = packages.filter((p) => homeOf(p, tree)?.id === t.id);
    if (mine.length === 0) continue;
    shelves.push({ id: t.id, slug: t.slug, title: t.name, titleHi: t.nameHi, packages: mine });
    for (const p of mine) {
      const found = (ticks[p.id] ?? []).map((id) => where.get(id)).filter((x) => x !== undefined);
      // Its own series' sections first, then any other series'.
      found.sort((a, b) => Number(b.series.id === t.id) - Number(a.series.id === t.id) || a.at - b.at);
      opens.set(p.id, found.map((x) => (x.series.id === t.id ? x.name : `${x.name} · ${x.series.name}`)));
    }
  }
  return { shelves, opens };
}

/** The packages page for a signed-in student: the packages of each series they may enter, their own series first. */
export async function packageShelves(scope: StudentScope): Promise<PackageShelves> {
  const live = scope.entered.filter((s) => s.status === "live");
  return shelvesOf(await offerable(scope), live, scope.tree, scope.ticks, scope.current?.id ?? null);
}

/**
 * The packages page for a visitor: the packages of every live series that
 * is open to everyone. Null: the student pages still work the old way.
 */
export async function publicShelves(): Promise<PackageShelves | null> {
  if (!(await seriesSettings()).students) return null;
  const [tree, ticks] = await Promise.all([seriesTree(), packageSections()]);
  if (!tree || !ticks) return null;
  const open = tree.filter((s) => !s.archived && s.status === "live" && s.audience === "everyone");
  const ids = new Set(open.map((s) => s.id));
  const packages = (await listPackages()).filter((p) => {
    const home = homeOf(p, tree);
    return home !== null && ids.has(home.id);
  });
  return shelvesOf(packages, open, tree, ticks, null);
}

/** A series a student can say they are preparing for. */
export interface PrepChoice {
  slug: string;
  name: string;
  nameHi: string;
  /** A CBT series: the form then asks for the trade too. */
  cbt: boolean;
  /** Not open yet; listed so that the institute learns who is waiting for it. */
  soon: boolean;
}

/**
 * "Which exam are you preparing for?": the series a new account is asked
 * about, the live ones first, then those coming soon. Asked only once the
 * student pages read the series and there is more than one to choose
 * from; otherwise the list is empty and nothing is asked.
 */
export async function prepChoices(): Promise<PrepChoice[]> {
  if (!(await seriesSettings()).students) return [];
  const tree = await seriesTree();
  if (!tree) return [];
  const open = tree.filter((s) => !s.archived && s.audience === "everyone" && (s.status === "live" || s.status === "soon"));
  if (open.length < 2) return [];
  return [...open.filter((s) => s.status === "live"), ...open.filter((s) => s.status === "soon")].map((s) => ({ slug: s.slug, name: s.name, nameHi: s.nameHi, cbt: s.kind === "cbt", soon: s.status === "soon" }));
}

/** What a form sent, made safe to keep: the series that are on the list, and the trade as plain text. */
export function cleanPrep(choices: readonly PrepChoice[], picked: readonly string[], trade: string): { exams: string[]; trade: string } {
  const exams = choices.filter((c) => picked.includes(c.slug)).map((c) => c.slug);
  const text = trade.replace(/[^\p{L}\p{M}\p{N} &().,/'-]/gu, "").replace(/\s+/g, " ").trim().slice(0, 40);
  return { exams, trade: exams.some((slug) => choices.find((c) => c.slug === slug)?.cbt) ? text : "" };
}

function toOffer(p: Package | null): Offer | null {
  return p ? { slug: p.slug, name: p.name, price: rupees(p.priceInr), href: `/packages#${p.slug}` } : null;
}

/** The tests of one kind a series offers this student. */
export interface SeriesTests<T> {
  series: TestSeries;
  /** In the series' order, each under the name it has there. Those still to open are in `soon`, not here. */
  rows: (Offered<T> & { name: string })[];
  /** The ones the student may sit now. */
  takeable: T[];
  /** Placed, and opening on a day still to come. */
  soon: { name: string; opensAt: string }[];
  /** The package that opens a locked test, by the test's id; a test not in the map is not locked. */
  offers: Map<string, Offer | null>;
  /** One package that opens what is locked here: for a line about the whole page. Null: nothing locked, or nothing on sale. */
  offer: Offer | null;
  /** A package of theirs opens a section of this kind here (or this is the admin). */
  holds: boolean;
}

/**
 * The tests of one kind in a series, as this student finds them. `tests`
 * are the ones on offer (published, and so on) by id; `nameOf` gives a
 * test's own name and `rename` writes the series' name for it into a copy.
 */
export async function testsIn<T extends { id: string }>(
  scope: StudentScope,
  series: TestSeries,
  kind: TestKind,
  tests: readonly T[],
  nameOf: (t: T) => string,
  rename: (t: T, name: string, at: number, free: boolean, placement: Placement) => T,
  now: number = Date.now(),
): Promise<SeriesTests<T>> {
  const placements = await seriesPlacements(series);
  const byId = new Map(tests.map((t) => [t.id, t]));
  const offered = seriesTests(series, kind, placements, byId, scope.access, now);
  // A test is as open as its most open place: one locked here that another
  // of this student's series opens (their package there, or free there) is
  // open in this list too, so nobody is offered a package for a test they
  // can already sit.
  if (offered.some((o) => o.door === "locked")) {
    const elsewhere = new Map<string, Door>();
    for (const other of scope.entered) {
      if (other.id === series.id) continue;
      const sections = new Map(other.sections.map((x) => [x.id, x]));
      for (const p of await seriesPlacements(other)) {
        const section = sections.get(p.sectionId);
        if (p.kind !== kind || !section) continue;
        const door = doorOf(p, section, other, scope.access, now);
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
  const rows: SeriesTests<T>["rows"] = [];
  const soon: SeriesTests<T>["soon"] = [];
  const offers = new Map<string, Offer | null>();
  let packages: Package[] | null = null;
  let offer: Offer | null = null;
  for (const o of offered) {
    const name = placedTitle(o.placement, { en: nameOf(o.test) });
    if (o.door === "later") {
      if (o.opensAt) soon.push({ name, opensAt: o.opensAt });
      continue;
    }
    if (o.door === "locked") {
      packages ??= await offerable(scope);
      const mine = toOffer(pickOffer(o.sectionIds, packages, scope.ticks, series.slug));
      offers.set(o.test.id, mine);
      offer ??= mine;
    }
    rows.push({ ...o, test: rename(o.test, name, rows.length, o.free, o.placement), name });
  }
  soon.sort((a, b) => a.opensAt.localeCompare(b.opensAt));
  const holds = scope.access.all || series.sections.some((s) => !s.archived && s.holds === kind && scope.access.sections.has(s.id));
  return { series, rows, takeable: rows.filter((r) => mayTake(r.door)).map((r) => r.test), soon, offers, offer, holds };
}

/** The practice papers a series offers, each under its name there and in its order. */
export async function papersIn(scope: StudentScope, series: TestSeries, papers: readonly PaperSummary[], now?: number): Promise<SeriesTests<PaperSummary>> {
  // A paper's number is its place among the papers of its own kind, as on
  // the old pages: the day's plan goes by it (paper 1 of every kind before
  // paper 2 of any), so the plan leads a student the same way as before.
  const place = new Map<string, number>();
  return testsIn(
    scope,
    series,
    "paper",
    papers,
    (p) => p.displayName,
    (p, name) => {
      const kind = `${p.category}|${p.series}`;
      const n = (place.get(kind) ?? 0) + 1;
      place.set(kind, n);
      return { ...p, displayName: name, sortOrder: n };
    },
    now,
  );
}

/** The Full Mocks a series offers; "free" is as the series marks it. */
export function mocksIn(scope: StudentScope, series: TestSeries, mocks: readonly MockTest[], now?: number): Promise<SeriesTests<MockTest>> {
  return testsIn(scope, series, "mock", mocks, (m) => m.name, (m, name, at, free) => ({ ...m, name, isFree: free, sortOrder: at + 1 }), now);
}

/** The CBT tests a series offers: named as there, and free or paid as the series marks them. */
export function cbtIn(scope: StudentScope, series: TestSeries, tests: readonly CbtTest[], now?: number): Promise<SeriesTests<CbtTest>> {
  return testsIn(
    scope,
    series,
    "cbt",
    tests,
    (t) => t.titleEn,
    (t, name, _at, free, placement) => ({ ...t, titleEn: name, titleHi: placedTitle(placement, { en: t.titleEn, hi: t.titleHi }, true), access: free ? "free" : "paid" }),
    now,
  );
}

/** What a student finds at one test, wherever it is placed. */
export interface TestGate {
  door: Door;
  /** May sit it now. */
  open: boolean;
  /** The day it opens, while that is to come. */
  opensAt: string | null;
  /** The package that opens it, when it is locked and one is on sale. */
  offer: Offer | null;
  /** The name it goes by where it is most open; null: its own. */
  title: string | null;
  titleHi: string | null;
  /** Marked free somewhere this student may see it (a holder's door reads "open", and it is still a free test). */
  free: boolean;
}

/** The door of one test for this student, over every series it is placed in. */
export async function gateOf(scope: StudentScope, kind: TestKind, testId: string, now: number = Date.now()): Promise<TestGate> {
  const mine = kind === "cbt" ? scope.cbt : scope.current;
  const found = testDoor(await testPlacements(kind, testId), scope.tree, scope.access, now, mine?.id ?? null);
  let offer: Offer | null = null;
  if (found.door === "locked") offer = toOffer(pickOffer(found.sectionIds, await offerable(scope), scope.ticks, mine?.slug ?? null));
  return { door: found.door, open: mayTake(found.door), opensAt: found.opensAt, offer, title: found.at?.title.trim() || null, titleHi: found.at?.titleHi.trim() || null, free: found.free };
}

/** A day and time as a student reads it: "15 Mar 2027, 10:00 am", Indian time. */
export function opensOn(iso: string): string {
  return new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" }).format(new Date(iso));
}
