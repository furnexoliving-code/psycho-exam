import { canPractice, canSitMock, holdsPackage, opensOldWay } from "../package-access";
import { onSale } from "../package-validity";
import { PUBLIC_SERIES, type PublicKey } from "./public-map";
import { bestDoor, doorOf, homeOf, mayTake, openSections, pickCurrent, raiseLocked, seriesOpenTo, seriesTests, type Door, type SeriesAccess } from "./rules";
import { STATUS_LABEL, type Placement, type SeriesKind, type SeriesSection, type TestKind, type TestSeries } from "./types";

/**
 * What would change for students if their pages moved from the old way
 * (packages open tests by kind and exam) to the test series, worked out
 * from plain values so it can be checked without a database.
 *
 * Nothing here decides anything on its own: both ways are asked through
 * the very functions the student pages ask (lib/package-access.ts for the
 * old way, ./rules.ts for the series), once for a student holding no
 * package and once for a holder of each package that somebody holds.
 *
 * Which tests a student may take is, either way, what each of their
 * packages opens and no more: for the tests, what holds for each package
 * alone holds for a student holding several. Which series their pages
 * open on is another matter once more than one series of a kind is open
 * to the same student: two packages together can open the pages on a
 * series neither opens them on alone, and the lines the pages write about
 * "your package" go by that series. `choice` says when that is so, and
 * the panel then promises nothing for a student holding several packages.
 */

/** A test the old pages offer today. */
export interface MoveTest {
  id: string;
  name: string;
}

export interface MovePackage {
  id: string;
  name: string;
  kind: string;
  exam: string;
  seriesId: string | null;
  isPublished: boolean;
  validTill: string | null;
}

export interface MoveInput {
  /** Every series, the put-away ones included. */
  tree: readonly TestSeries[];
  /** Every placement, of every series. */
  placements: readonly Placement[];
  /** The sections each package opens. */
  ticks: Readonly<Record<string, readonly string[]>>;
  /** Every package: the packages page lists those on sale. */
  packages: readonly MovePackage[];
  /** The packages at least one student holds now (an enrollment still running), by id. */
  held: ReadonlySet<string>;
  /** The practice papers on offer today: published, not kept for Full Mocks, and of a kind students are shown. */
  papers: readonly (MoveTest & { exam: string })[];
  /**
   * The published Full Mocks. `clock`: shut today by the mock's own window,
   * whatever a student holds, on both ways alike: "waiting" for its own
   * opening time, or "over" (its closing time has gone by).
   */
  mocks: readonly (MoveTest & { exam: string; isFree: boolean; clock?: "waiting" | "over" })[];
  /** The published CBT tests. */
  cbt: readonly (MoveTest & { paid: boolean })[];
  /** The CBT tab is in every student's menu already, whatever the series say. */
  cbtTab: boolean;
  /** The packages page shows its "Free Full Mock Test" box (the code's own switch). On the old way it shows whether or not a Full Mock is free. */
  freeBox: boolean;
  now: number;
  /** Today in India, YYYY-MM-DD: a package past its last day is not on sale. */
  today: string;
}

/** One thing that would change, as the panel lists it. */
export interface MoveRow {
  /** Stable: the list's key, and what a test looks for. */
  key: string;
  label: string;
  /** How many tests or packages; null where a count says nothing. */
  count: number | null;
  /** What is counted, in words: "12 CBT tests". Empty with a null count. */
  what: string;
  /** The first few by name. */
  examples: string[];
  /** What can be done about it, where something can. */
  note: string;
  /** Everything counted, as "kind:id" (a package: its id), in order. Not shown: it tells one answer from another with the same counts. */
  ids: string[];
}

/** How one test stands for one student after the move, against today. */
export type Bucket =
  /** As today. */
  | "same"
  /** On the pages today, and not theirs to see after. */
  | "gone"
  /** Theirs to see, but not on the list their pages open on. */
  | "offlist"
  /** Open to them today, and held back by an opening day. */
  | "later"
  /** A Full Mock its own opening time still holds shut, and an opening day in the series on top: the later of the two would count. */
  | "clock"
  /** Held back by an opening day on the list, and nothing taken away: not theirs to sit today either (a lock, or a Full Mock that is over), or still open from another place it sits in. */
  | "dated"
  /** Open today, locked after. */
  | "lost"
  /** Locked today, open after. */
  | "gain";

/**
 * Today against the series, for one test and one student: `open` is
 * whether they may sit it today, `list` its door on the list their pages
 * would open on (null: not on it), `address` its door at its own address,
 * over every place it sits in.
 */
export function bucketOf(open: boolean, list: Door | null, address: Door): Bucket {
  if (address === "hidden") return "gone";
  if (list === null) {
    if (open && !mayTake(address)) return address === "later" ? "later" : "lost";
    return "offlist";
  }
  if (list === "later") return open && !mayTake(address) ? "later" : "dated";
  if (open) return mayTake(list) ? "same" : "lost";
  return mayTake(list) || mayTake(address) ? "gain" : "same";
}

const KINDS: readonly TestKind[] = ["paper", "mock", "cbt"];
/** The kind of series whose pages list each kind of test. */
const PAGES: Record<TestKind, SeriesKind> = { paper: "psycho", mock: "psycho", cbt: "cbt" };
const NOUN: Record<TestKind, [one: string, many: string]> = { paper: ["practice paper", "practice papers"], mock: ["Full Mock", "Full Mocks"], cbt: ["CBT test", "CBT tests"] };

interface Item {
  kind: TestKind;
  id: string;
  name: string;
  /** Whether a student may sit it today, given what their packages open the old way. */
  open: (old: { all: boolean; sectional: ReadonlySet<string>; full: ReadonlySet<string> }) => boolean;
  /** Shut today by its own window (a Full Mock not yet open, or over), on both ways alike. */
  clock: "waiting" | "over" | null;
}

interface Index {
  items: Item[];
  byKind: Record<TestKind, Map<string, Item>>;
  where: Map<string, { series: TestSeries; section: SeriesSection }>;
  /** The placements a series' pages read: those of its sections that are not put away. */
  bySeries: Map<string, Placement[]>;
  /** Every place a test sits in, by "kind:id". */
  byTest: Map<string, Placement[]>;
}

function indexOf(input: MoveInput): Index {
  const items: Item[] = [
    ...input.papers.map((t): Item => ({ kind: "paper", id: t.id, name: t.name, open: (old) => canPractice(old, t.exam), clock: null })),
    ...input.mocks.map((t): Item => ({ kind: "mock", id: t.id, name: t.name, open: (old) => canSitMock(old, t), clock: t.clock ?? null })),
    ...input.cbt.map((t): Item => ({ kind: "cbt", id: t.id, name: t.name, open: (old) => !t.paid || holdsPackage(old), clock: null })),
  ];
  const byKind: Index["byKind"] = { paper: new Map(), mock: new Map(), cbt: new Map() };
  for (const item of items) byKind[item.kind].set(item.id, item);
  const where: Index["where"] = new Map();
  for (const series of input.tree) for (const section of series.sections) where.set(section.id, { series, section });
  const bySeries: Index["bySeries"] = new Map();
  const byTest: Index["byTest"] = new Map();
  for (const p of input.placements) {
    const key = `${p.kind}:${p.testId}`;
    const places = byTest.get(key);
    if (places) places.push(p);
    else byTest.set(key, [p]);
    const at = where.get(p.sectionId);
    if (!at || at.section.archived) continue;
    const list = bySeries.get(at.series.id);
    if (list) list.push(p);
    else bySeries.set(at.series.id, [p]);
  }
  return { items, byKind, where, bySeries, byTest };
}

interface View {
  /** The series they may go into. */
  entered: TestSeries[];
  /** The series the pages of each kind would open on, on the day of the move. */
  current: Record<SeriesKind, TestSeries | null>;
  /** More than one series of a kind is theirs to enter: their pages show one, and they may pick another. */
  choice: boolean;
  /** By "kind:id", for every test on offer today. */
  buckets: Map<string, Bucket>;
  /** After the move the packages page would show them its free Full Mock box: a Full Mock on their list is marked free and theirs to sit. */
  freeBox: boolean;
  /** Of the tests that change for good ("lost", "gain"): those an opening day still holds back as well, by "kind:id". */
  waits: Set<string>;
}

/** A time by which every opening day has come. */
const END = Number.MAX_SAFE_INTEGER;

/** Both ways, for a student holding exactly these packages (none: a signed-in student with no package). */
function viewOf(input: MoveInput, ix: Index, held: readonly MovePackage[]): View {
  const old = { all: false, ...opensOldWay(held, input.tree, input.ticks) };
  const access: SeriesAccess = { all: false, sections: openSections(held.map((p) => ({ packageId: p.id, expiresAt: null })), input.ticks, input.now) };
  const entered = input.tree.filter((s) => !s.archived && seriesOpenTo(s, access));
  // No series chosen and none named at sign-up: nobody has been asked while the pages work the old way.
  const current: View["current"] = { psycho: pickCurrent(entered, "psycho", null, access, []), cbt: pickCurrent(entered, "cbt", null, access, []) };
  const buckets = new Map<string, Bucket>();
  const waits = new Set<string>();
  let freeBox = false;
  for (const kind of KINDS) {
    const series = current[PAGES[kind]];
    const tests = ix.byKind[kind];
    // The list the pages would open on, today and once every opening day has come.
    const listOn = (now: number) => {
      const listed = new Map<string, Door>();
      if (!series) return { listed, free: false };
      const offered = seriesTests(series, kind, ix.bySeries.get(series.id) ?? [], tests, access, now);
      raiseLocked(offered, kind, entered.filter((s) => s.id !== series.id).map((s) => ({ series: s, placements: ix.bySeries.get(s.id) ?? [] })), access, now);
      for (const o of offered) listed.set(o.test.id, o.door);
      // As app/packages/page.tsx looks for the free mock of the student's own series.
      return { listed, free: offered.some((o) => o.free && mayTake(o.door)) };
    };
    const today = listOn(input.now);
    const end = listOn(END);
    if (kind === "mock") freeBox = today.free;
    for (const item of tests.values()) {
      const key = `${kind}:${item.id}`;
      // The door of rules.ts testDoor(), found the same way: the most open of every place the test sits in.
      const addressOn = (now: number) =>
        bestDoor(
          (ix.byTest.get(key) ?? []).flatMap((p) => {
            const at = ix.where.get(p.sectionId);
            return at ? [doorOf(p, at.section, at.series, access, now)] : [];
          }),
        );
      const open = item.open(old);
      let bucket = bucketOf(open, today.listed.get(item.id) ?? null, addressOn(input.now));
      // An opening day is only a wait: what the test comes to once every day has come is looked at too.
      const after = bucketOf(open, end.listed.get(item.id) ?? null, addressOn(END));
      if (after !== bucket) {
        if (after === "lost" || after === "gain") {
          // A change of its own behind the day: said as that change, with the day beside it
          // where the day really holds the test back (it may be theirs at once from another place).
          bucket = after;
          if (!mayTake(addressOn(input.now))) waits.add(key);
        } else if (bucket === "lost") {
          // Locked today only because the place that opens it still waits for its day: a wait, not a loss.
          bucket = "later";
        }
      }
      if (bucket === "later" && item.clock === "over") {
        // Over by its own window: nobody can start it today, so the day takes nothing away.
        bucket = "dated";
      } else if (bucket === "later" && item.clock === "waiting") {
        bucket = "clock";
      }
      buckets.set(key, bucket);
    }
  }
  const choice = (["psycho", "cbt"] as const).some((kind) => entered.filter((s) => s.kind === kind).length > 1);
  return { entered, current, choice, buckets, freeBox, waits };
}

/** How every test on offer today would stand for a student holding exactly these packages, by "kind:id". */
export function bucketsFor(input: MoveInput, held: readonly MovePackage[]): Map<string, Bucket> {
  return viewOf(input, indexOf(input), held).buckets;
}

/** Why a test on the pages today is nobody's to see after the move, for a student with no package. */
function whyGone(places: readonly Placement[], ix: Index, tree: readonly TestSeries[]): { why: "none" | "away" | "notlive" | "own"; series: TestSeries | null } {
  const found = places.map((p) => ix.where.get(p.sectionId)).filter((x) => x !== undefined);
  if (found.length === 0) return { why: "none", series: null };
  const kept = new Set(found.filter((x) => !x.section.archived && !x.series.archived).map((x) => x.series.id));
  if (kept.size === 0) return { why: "away", series: null };
  // In the panel's order. A series not yet Live comes first: making it Live is the one step that shows the test again.
  const series = tree.filter((s) => kept.has(s.id));
  const waiting = series.find((s) => s.status !== "live");
  return waiting ? { why: "notlive", series: waiting } : { why: "own", series: series[0] ?? null };
}

function counted(items: readonly Item[]): string {
  return KINDS.map((kind) => {
    const n = items.filter((x) => x.kind === kind).length;
    return n === 0 ? "" : `${n.toLocaleString("en-IN")} ${NOUN[kind][n === 1 ? 0 : 1]}`;
  })
    .filter(Boolean)
    .join(", ");
}

/** The first few by name, in the order a person would list them ("Test 2" before "Test 10"). */
function firstFew(names: readonly string[]): string[] {
  return [...names].sort((a, b) => a.localeCompare(b, "en", { numeric: true })).slice(0, 3);
}

function row(key: string, label: string, items: readonly Item[], note = ""): MoveRow {
  return { key, label, count: items.length, what: counted(items), examples: firstFew(items.map((x) => x.name)), note, ids: items.map((x) => `${x.kind}:${x.id}`).sort() };
}

const quiet = (key: string, label: string, note = ""): MoveRow => ({ key, label, count: null, what: "", examples: [], note, ids: [] });

/** What the move would change, and what the check could not rule out. */
export interface MoveDiff {
  rows: MoveRow[];
  /**
   * More than one series of a kind would be open to the same student
   * (counting everything a student could hold together). The rows are
   * worked out for a student who has chosen none (nobody can choose while
   * the pages work the old way); one who chose a series during an earlier
   * move would see that one first. The rows then speak for a student with
   * no package and for a holder of any one package only.
   */
  choice: boolean;
  /** After the move students would be asked, at sign-up and on their profile, which exam they are preparing for (lib/series/student.ts prepChoices). */
  asked: boolean;
}

/**
 * Everything that would change for students if their pages moved now. No
 * rows: every student would see, and could sit, the same tests as today;
 * the packages page would list the same packages and keep its free Full
 * Mock box, and the website would say what it says today. What is not
 * counted is the look the series bring by design: the names and order
 * set in the panel, a lock that names its package, the packages listed
 * series by series, the "New" tag on a test added in the last week, and
 * the question about the exam at sign-up.
 */
export function moveDiff(input: MoveInput): MoveDiff {
  const ix = indexOf(input);
  const rows: MoveRow[] = [];
  const nobody = viewOf(input, ix, []);
  const holders = input.packages.filter((p) => input.held.has(p.id)).map((p) => ({ p, view: viewOf(input, ix, [p]) }));
  const views = [nobody, ...holders.map((h) => h.view)];
  // Everything students hold, taken together: the most series one student could have open.
  const together = viewOf(input, ix, holders.map((h) => h.p));
  const keyOf = (x: Item) => `${x.kind}:${x.id}`;
  const of = (view: View, bucket: Bucket, but?: View) => ix.items.filter((x) => view.buckets.get(keyOf(x)) === bucket && but?.buckets.get(keyOf(x)) !== bucket);

  // A student with no package: what every student's pages show. While students have no CBT tab, a published
  // CBT test is on no page of theirs: only its address opens it, and its lines say so.
  const reasons = new Map<string, { why: "none" | "away" | "notlive" | "own"; series: TestSeries | null; typed: boolean; items: Item[] }>();
  for (const item of of(nobody, "gone")) {
    const found = whyGone(ix.byTest.get(keyOf(item)) ?? [], ix, input.tree);
    const typed = item.kind === "cbt" && !input.cbtTab;
    const key = `gone:${found.why}${found.series ? `:${found.series.id}` : ""}${typed ? ":cbt" : ""}`;
    const group = reasons.get(key);
    if (group) group.items.push(item);
    else reasons.set(key, { ...found, typed, items: [item] });
  }
  for (const [key, g] of reasons) {
    const name = g.series?.name ?? "";
    if (g.typed) {
      const today = "Published CBT tests that no menu or link leads students to today (there is no CBT tab; only the address /cbt opens them)";
      if (g.why === "none") rows.push(row(key, `${today}, placed in no section: after the move that address would not show them either`, g.items, "Nothing students are shown today is lost by this. To keep that address working after the move, add them to a section of a CBT series that is Live."));
      else if (g.why === "away")
        rows.push(row(key, `${today}, placed only in a series or section that is put away: after the move that address would not show them either`, g.items, "Nothing students are shown today is lost by this. To keep that address working after the move, bring that series or section back, or add them to a section of a CBT series that is Live."));
      else if (g.why === "notlive")
        rows.push(
          row(
            key,
            `${today}: “${name}” is ${g.series ? STATUS_LABEL[g.series.status] : "not Live"}, not Live, so after the move that address would not show them either`,
            g.items,
            `Nothing students are shown today is lost by this. To keep that address working after the move, make “${name}” Live in its Settings tab first: a CBT tab then shows in the menu of every student who may go into it.`,
          ),
        );
      else rows.push(row(key, `${today}: “${name}” is kept for its own students, so after the move the address would show them to nobody else`, g.items, "Nothing students are shown today is lost by this."));
      continue;
    }
    if (g.why === "none") rows.push(row(key, "On the student pages today, but placed in no section: students would no longer see them", g.items, "Add them to a section of a live series first."));
    else if (g.why === "away") rows.push(row(key, "On the student pages today, but placed only in a series or section that is put away: students would no longer see them", g.items, "Add them to a section of a live series, or bring that one back."));
    else if (g.why === "notlive")
      rows.push(row(key, `On the student pages today, but “${name}” is ${g.series ? STATUS_LABEL[g.series.status] : "not Live"}, not Live: students would no longer see them`, g.items, `Make “${name}” Live in its Settings tab first, or they stay away until you do.`));
    else rows.push(row(key, `On every student's pages today, but “${name}” is kept for its own students: nobody else would see them`, g.items));
  }
  const elsewhere = of(nobody, "offlist");
  if (elsewhere.length > 0) {
    const names = [...new Set(elsewhere.map((x) => nobody.current[PAGES[x.kind]]?.name).filter((x) => x !== undefined))];
    rows.push(
      row(
        "offlist",
        names.length === 1 ? `Not on the lists of “${names[0]}”, the series a student's pages would open on` : "Not on the lists of the series a student's pages would open on",
        elsewhere,
        "A student's pages show one series at a time: tests of a second psycho series are found by switching to it, and the CBT page shows one series only. A test also stays off the lists while it sits in a section that holds another kind of test.",
      ),
    );
  }
  // An opening day counts the same for everyone, so it is said once, whoever it holds back.
  const anywhere = (bucket: Bucket) => ix.items.filter((x) => views.some((v) => v.buckets.get(keyOf(x)) === bucket));
  const waiting = anywhere("later");
  if (waiting.length > 0) rows.push(row("later", "Open today, but their opening day in the series is still to come: students who can take them today could not until that day", waiting, "Use “Open now” on the ones that should stay open."));
  const clocked = anywhere("clock").filter((x) => !waiting.includes(x));
  if (clocked.length > 0)
    rows.push(
      row(
        "clock",
        "Full Mocks that their own opening time still holds shut today, and that carry an opening day in the series as well: nobody can start them today either way, and after the move the later of the two times would count",
        clocked,
        "Use “Open now” on the ones that should open at the Full Mock's own time.",
      ),
    );
  const held = new Set([...waiting, ...clocked]);
  const dated = anywhere("dated").filter((x) => !held.has(x));
  if (dated.length > 0)
    rows.push(
      row(
        "dated",
        "Their opening day in the series is still to come: after the move they would be named under “Opening soon” with that day, not on the list itself",
        dated,
        "Nobody loses a test by this line: where a student cannot take one today, the day shows in place of today's lock, or of a Full Mock that is over; where a student can, it stays open from the other place it sits in.",
      ),
    );
  // A gain that an opening day still holds back: said with the gain, so that the day is not taken for the day of the move.
  const also = (view: View, items: readonly Item[], who: string) => {
    const n = items.filter((x) => view.waits.has(keyOf(x))).length;
    return n === 0 ? "" : `${n === items.length ? (n === 1 ? "It also carries" : "They also carry") : `${n} of them also ${n === 1 ? "carries" : "carry"}`} an opening day in the series that is still to come: until that day ${who} ${n === 1 ? "it" : "them"}.`;
  };
  const NOBODY = "a student with no package cannot take";
  const ALONE = "this package does not open";
  const join = (...parts: string[]) => parts.filter(Boolean).join(" ");
  const locked = of(nobody, "lost");
  if (locked.length > 0) rows.push(row("lost", "Free for every signed-in student today, but not marked free in the series: they would need a package", locked));
  const freed = of(nobody, "gain");
  if (freed.length > 0) rows.push(row("gain", "Locked today, but free in the series: every signed-in student could take them", freed, also(nobody, freed, NOBODY)));

  // A holder of each package: only what is not already said above for everyone.
  for (const { p, view } of holders) {
    const lost = of(view, "lost", nobody);
    if (lost.length > 0)
      rows.push(
        row(
          `lost:${p.id}`,
          `“${p.name}” opens them today and would not after the move`,
          lost,
          join(
            lost.every((x) => x.kind === "cbt")
              ? "Today a running package that opens practice papers or Full Mocks opens every paid CBT test too. After the move a package opens a CBT test only where its section is ticked for the package."
              : "After the move a package opens only the sections ticked for it.",
            "A student who also holds another package that opens them after the move keeps them.",
          ),
        ),
      );
    const gained = of(view, "gain", nobody);
    if (gained.length > 0) rows.push(row(`gain:${p.id}`, `“${p.name}” would open them, and does not today`, gained, also(view, gained, ALONE)));
    const off = of(view, "offlist", nobody);
    if (off.length > 0) {
      const names = [...new Set(off.map((x) => view.current[PAGES[x.kind]]?.name).filter((x) => x !== undefined))];
      rows.push(row(`offlist:${p.id}`, `Holders of “${p.name}” would not find them on their lists${names.length === 1 ? `: their pages would open on “${names[0]}”` : ""}`, off));
    }
  }

  // The CBT tab: in the menu today only where the code says so; after the move, whenever a student's CBT series is live.
  if (!input.cbtTab) {
    const some = holders.find((h) => h.view.current.cbt);
    if (nobody.current.cbt) rows.push(quiet("tab", `A CBT tab would show in every student's menu, with a card on the dashboard: “${nobody.current.cbt.name}” is Live`));
    else if (some?.view.current.cbt) rows.push(quiet("tab", `A CBT tab would show in the menu of the students of “${some.view.current.cbt.name}”, with a card on their dashboard`));
  }

  // The packages page: today the ALP packages on sale; after the move, those of each live series the student may go into.
  const selling = input.packages.filter((p) => onSale(p, input.today));
  const before = new Set(selling.filter((p) => p.exam === "alp").map((p) => p.id));
  const shelved = (view: View) => {
    const mine = new Set(view.entered.filter((s) => s.status === "live").map((s) => s.id));
    return new Set(
      selling
        .filter((p) => {
          const home = homeOf(p, input.tree);
          return home !== null && mine.has(home.id);
        })
        .map((p) => p.id),
    );
  };
  // A visitor, and a student with no package: the series that are Live and open to everyone.
  const after = shelved(nobody);
  const packs = (key: string, label: string, list: readonly MovePackage[]) =>
    list.length > 0 &&
    rows.push({ key, label, count: list.length, what: `${list.length.toLocaleString("en-IN")} ${list.length === 1 ? "package" : "packages"}`, examples: firstFew(list.map((p) => p.name)), note: "", ids: list.map((p) => p.id).sort() });
  const dropped = selling.filter((p) => before.has(p.id) && !after.has(p.id));
  const ownOnly = dropped.filter((p) => {
    const home = homeOf(p, input.tree);
    return home !== null && !home.archived && home.status === "live";
  });
  packs("pkg:gone", "On the packages page today, and not after the move: the series they are sold under is not Live", dropped.filter((p) => !ownOnly.includes(p)));
  packs("pkg:own", "On the packages page today; after the move only the students of the series they are sold under would find them there", ownOnly);
  packs("pkg:new", "Not on the packages page today, and listed there after the move", selling.filter((p) => !before.has(p.id) && after.has(p.id)));
  for (const { p, view } of holders) {
    const theirs = shelved(view);
    packs(`pkg:new:${p.id}`, `Not on the packages page today; holders of “${p.name}” would find them there after the move`, selling.filter((x) => !before.has(x.id) && !after.has(x.id) && theirs.has(x.id)));
  }

  // The green "Free Full Mock Test" box of the packages page: today it shows to everyone, whether or not a Full Mock
  // is free; after the move, to a visitor when a published Full Mock carries the free mark, and to a student when a
  // Full Mock on their own list is marked free and theirs to sit.
  if (input.freeBox) {
    const visitors = input.mocks.some((m) => m.isFree);
    if (!visitors || !nobody.freeBox) {
      const who = !visitors && !nobody.freeBox ? "" : !visitors ? " to visitors who are not signed in" : " to signed-in students";
      rows.push(
        quiet(
          "pkg:free",
          `The green “Free Full Mock Test” box on the packages page would no longer show${who}: ${!nobody.freeBox ? "no Full Mock on the list a student's pages would open on is free" : "no published Full Mock carries the free mark"}`,
          "Today the box shows whether or not a Full Mock is free.",
        ),
      );
    }
    for (const { p, view } of holders) {
      if (nobody.freeBox && !view.freeBox) rows.push(quiet(`pkg:free:${p.id}`, `Holders of “${p.name}” would no longer see the green “Free Full Mock Test” box on the packages page: no Full Mock is marked free on the list their pages would open on`));
    }
  }

  // The old practice pages were written for one exam: they list every published paper together and lock the page by
  // the ALP package. A paper of another exam is not compared line by line; it is said here instead.
  // Said only of the papers some line above is about: where nothing changes for anybody, there is nothing to explain.
  const foreign = input.papers.filter((t) => t.exam !== "alp" && views.some((v) => v.buckets.get(`paper:${t.id}`) !== "same"));
  if (foreign.length > 0)
    rows.push(
      row(
        "exam",
        "Practice papers that belong to another exam than ALP: today the practice pages list them among the ALP papers and lock those pages by the ALP package; after the move each is listed and opened by the series it is placed in, once that series is Live",
        foreign.map((t) => ix.byKind.paper.get(t.id)).filter((x) => x !== undefined),
      ),
    );

  // The website: its cards and exam pages say what they are written to say until the move, then what each series' status says.
  const said = { live: "“Available now”", soon: "“Coming soon”" } as const;
  for (const key of Object.keys(PUBLIC_SERIES) as PublicKey[]) {
    const series = input.tree.find((s) => s.slug === PUBLIC_SERIES[key].series);
    if (!series) continue;
    const then = !series.archived && series.status === "live" && series.audience === "everyone" ? "live" : "soon";
    // What the home page says today is what it is written to say, whatever the code's own switch for the CBT tab.
    const today = PUBLIC_SERIES[key].written;
    if (then !== today) rows.push(quiet(`web:${key}`, `The website would show “${series.name}” as ${said[then]}; today it says ${said[today]}`));
  }
  // As lib/series/student.ts prepChoices() decides whether the sign-up form asks.
  const asked = input.tree.filter((s) => !s.archived && s.audience === "everyone" && (s.status === "live" || s.status === "soon")).length > 1;
  return { rows, choice: views.some((v) => v.choice) || together.choice, asked };
}
