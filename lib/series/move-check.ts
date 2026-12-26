import { LAUNCH } from "@/lib/launch";
import { todayInIndia } from "@/lib/package-validity";
import { createAdminClient } from "@/lib/supabase/admin";
import { OTHER_EXAMS, otherExam, otherKind } from "@/lib/exam/others";
import { openToStudents, readHiddenBatteries } from "@/lib/wt/visibility";
import { moveDiff, type MovePackage, type MoveRow } from "./move";
import { loadPackageSections, readPlacements, type SeriesCheck } from "./store";
import type { TestSeries } from "./types";

/** "Station Master, Section Controller and Metro": the exams other than ALP, as the two rows about their papers name them. */
const OTHER_EXAM_NAMES = OTHER_EXAMS.map((exam) => exam.short).reduce((said, name, i, all) => (i === 0 ? name : `${said}${i === all.length - 1 ? " and " : ", "}${name}`), "");

/**
 * What would change for students if their pages moved to the test series
 * now, read from the database for the panel's Test Series page. The
 * working out is ./move.ts; this file only fetches what it needs.
 *
 * Every read here is of what is true this minute (none comes from a
 * cache), a thousand rows at a time, and a read that fails is never taken
 * for "nothing there" or for a built-in value: the answer is then null,
 * and the panel says the check could not be made instead of showing a
 * tick.
 */
export interface MoveCheck {
  rows: MoveRow[];
  /** See MoveDiff.choice. */
  choice: boolean;
  /** See MoveDiff.asked. */
  asked: boolean;
  /** How many kinds of student it was worked out for besides one with no package: the packages somebody holds now. */
  heldPackages: number;
}

type Client = ReturnType<typeof createAdminClient>;

/** Every row a query gives, a thousand at a time, in a fixed order. A failed read is thrown. */
async function every<T>(what: string, page: (from: number, to: number) => PromiseLike<{ data: unknown; error: { message: string } | null }>): Promise<T[]> {
  const all: T[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await page(from, from + 999);
    if (error) throw new Error(`Could not read ${what}: ${error.message}`);
    // An answer with no rows in it at all (an empty reply from something in between) is a failed read, not an empty table.
    if (!Array.isArray(data)) throw new Error(`Could not read ${what}: the answer held no list`);
    const rows = data as T[];
    all.push(...rows);
    if (rows.length < 1000) return all;
  }
}

/** Whether anybody holds the package now: one row is looked for, none is counted. */
async function isHeld(supabase: Client, packageId: string, now: string): Promise<boolean> {
  const { data, error } = await supabase.from("enrollments").select("id").eq("package_id", packageId).or(`expires_at.is.null,expires_at.gt.${now}`).limit(1);
  if (error) throw new Error(`Could not read who holds a package: ${error.message}`);
  if (!Array.isArray(data)) throw new Error("Could not read who holds a package: the answer held no list");
  return data.length > 0;
}

/** Null: it could not be worked out just now (the reason is in the server's log). */
export async function moveCheck(tree: readonly TestSeries[]): Promise<MoveCheck | null> {
  try {
    const supabase = createAdminClient();
    const at = Date.now();
    const [placements, ticks, hidden, packageRows, paperRows, mockRows, cbtRows] = await Promise.all([
      readPlacements(),
      loadPackageSections(),
      readHiddenBatteries(),
      every<{ id: string; name: string; kind: string; exam: string | null; is_published: boolean; series_id: string | null; valid_till: string | null }>("the packages", (from, to) =>
        supabase.from("packages").select("id, name, kind, exam, is_published, series_id, valid_till").order("id").range(from, to),
      ),
      every<{ id: string; display_name: string; exam: string | null; category: string | null; mock_only: boolean | null }>("the practice papers", (from, to) =>
        supabase.from("watch_papers").select("id, display_name, exam, category, mock_only").eq("is_published", true).order("id").range(from, to),
      ),
      every<{ id: string; name: string; exam: string | null; is_free: boolean | null; opens_at: string | null; closes_at: string | null }>("the Full Mocks", (from, to) =>
        supabase.from("mock_tests").select("id, name, exam, is_free, opens_at, closes_at").eq("is_published", true).order("id").range(from, to),
      ),
      every<{ id: string; title_en: string; access: string | null }>("the CBT tests", (from, to) => supabase.from("cbt_tests").select("id, title_en, access").eq("is_published", true).order("id").range(from, to)),
    ]);
    if (!ticks) return null;
    const packages: MovePackage[] = packageRows.map((r) => ({ id: r.id, name: r.name, kind: r.kind, exam: r.exam ?? "alp", seriesId: r.series_id ?? null, isPublished: r.is_published === true, validTill: r.valid_till ?? null }));
    const now = new Date(at).toISOString();
    const held = new Set<string>();
    await Promise.all(
      packages.map(async (p) => {
        if (await isHeld(supabase, p.id, now)) held.add(p.id);
      }),
    );
    // A paper of another exam (Station Master) is on no student page while the pages work the old way, and by its
    // address it is not there either: nobody has it today, so it is not handed to the comparison. Those placed
    // in a test series are said in one line of their own below (one placed nowhere opens for nobody after the
    // move either).
    const placed = new Set(placements.filter((p) => p.kind === "paper").map((p) => p.testId));
    const others = paperRows.filter((r) => otherKind(r.category) && placed.has(r.id));
    // The same for a Full Mock of another exam: on no list and not there by its address while the pages work the old way.
    const placedMocks = new Set(placements.filter((p) => p.kind === "mock").map((p) => p.testId));
    const otherMocks = mockRows.filter((r) => otherExam(r.exam) && placedMocks.has(r.id));
    const { rows, choice, asked } = moveDiff({
      tree,
      placements,
      ticks,
      packages,
      held,
      // As the old pages offer them: a paper kept for Full Mocks, or of a kind hidden from students, is on no list.
      papers: paperRows.filter((r) => !otherKind(r.category) && r.mock_only !== true && openToStudents(r.category, hidden)).map((r) => ({ id: r.id, name: r.display_name, exam: r.exam ?? "alp" })),
      // The mock's own window, read as lib/wt/mock.ts mockStatus() reads it: not open yet, or over.
      mocks: mockRows.filter((r) => !otherExam(r.exam)).map((r) => ({
        id: r.id,
        name: r.name,
        exam: r.exam ?? "alp",
        isFree: r.is_free === true,
        clock: r.opens_at !== null && new Date(r.opens_at).getTime() > at ? ("waiting" as const) : r.closes_at !== null && new Date(r.closes_at).getTime() < at ? ("over" as const) : undefined,
      })),
      // Any mark but "paid" is read as free, as the student pages read it.
      cbt: cbtRows.map((r) => ({ id: r.id, name: r.title_en, paid: r.access === "paid" })),
      cbtTab: LAUNCH.cbt,
      freeBox: LAUNCH.freeMock,
      now: at,
      today: todayInIndia(at),
    });
    if (others.length > 0) {
      rows.push({
        key: "other-exams",
        label: `${OTHER_EXAM_NAMES} papers placed in a test series`,
        count: others.length,
        what: `${others.length.toLocaleString("en-IN")} ${others.length === 1 ? "paper" : "papers"}`,
        examples: others.slice(0, 3).map((r) => r.display_name),
        note: "No student can open these today. After the move, each opens for the students of the test series it is placed in, once that series is Live. Nothing changes for ALP because of them.",
        ids: others.map((r) => `paper:${r.id}`).sort(),
      });
    }
    if (otherMocks.length > 0) {
      rows.push({
        key: "other-exam-mocks",
        label: `${OTHER_EXAM_NAMES} Full Mocks placed in a test series`,
        count: otherMocks.length,
        what: `${otherMocks.length.toLocaleString("en-IN")} ${otherMocks.length === 1 ? "Full Mock" : "Full Mocks"}`,
        examples: otherMocks.slice(0, 3).map((r) => r.name),
        note: "No student can open these today. After the move, each opens for the students of the test series it is placed in, once that series is Live. Nothing changes for ALP because of them.",
        ids: otherMocks.map((r) => `mock:${r.id}`).sort(),
      });
    }
    return { rows, choice, asked, heldPackages: held.size };
  } catch (error) {
    console.error(`series: what the move would change could not be worked out (${error instanceof Error ? error.message : String(error)})`);
    return null;
  }
}

/**
 * A short mark of what the two checks found: the Move button carries the
 * mark of the page it was drawn on, and the press goes through only while
 * the checks still find the same: the same lines and notes, in the same words, about
 * the very same tests and packages. Not a secret; it only tells two
 * answers apart.
 */
export function readinessMark(check: SeriesCheck | null, move: MoveCheck | null): string {
  if (!check || !move) return "unknown";
  const said = [...check.differs.map((d) => `${d.label}=${d.count}`), ...move.rows.map((r) => `${r.key}=${r.count ?? ""}:${r.ids.join(",")}:${r.label}:${r.note ?? ""}`), move.choice ? "choice" : "", move.asked ? "asked" : "", `held=${move.heldPackages}`].join("|");
  // Two plain hashes side by side: enough that two different answers do not share a mark by chance.
  let a = 5381;
  let b = 52711;
  for (let i = 0; i < said.length; i++) {
    const c = said.charCodeAt(i);
    a = (Math.imul(a, 33) ^ c) >>> 0;
    b = (Math.imul(b, 31) + c) >>> 0;
  }
  return `${check.differs.filter((d) => d.count > 0).length + move.rows.length}-${a.toString(36)}${b.toString(36)}`;
}
