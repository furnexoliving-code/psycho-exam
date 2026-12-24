import { cache } from "react";
import { unstable_cache } from "next/cache";
import type { Profile } from "@/lib/auth";
import { accessFor, type Access } from "@/lib/packages";
import { gateOf, studentScope } from "@/lib/series/student";
import { createAdminClient } from "@/lib/supabase/admin";
import { REVIEW_VERSION, reviewVersion } from "@/lib/wt/counters";
import { percent, toSplit } from "./review-math";
import { ATTEMPT_COLUMNS, TEST_COLUMNS, toAttempt, toKey, toPaper, toTest, type AttemptRow, type TestRow } from "./rows";
import { CBT_TAG, GRACE_SEC, MAX_ATTEMPTS, RANK_MIN, SHARE_MIN } from "./rules";
import { standingFrom } from "./score";
import type { CbtAnswers, CbtAttempt, CbtKey, CbtMarks, CbtQuestion, CbtShares, CbtStanding, CbtTest, Lang } from "./types";

/**
 * Every database call of the student side of the CBT practice tests.
 * Server only: the cbt tables are closed to every browser (row level
 * security on, no policies), so each call here goes through the
 * service-role client, and each caller has first checked who is asking.
 *
 * What is the same for everyone (the list of tests, a published paper,
 * its key, the count of students) is read through the shared cache, so a
 * thousand students opening a test cost about one read of the database.
 * What is one student's own (their attempts, their standing) is read for
 * that student alone, one round trip each.
 */

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** True for a row id as the database writes it. An id from an address or a request body is held to this before it reaches a query. */
export function isUuid(value: unknown): value is string {
  return typeof value === "string" && UUID.test(value);
}

/* ------------------------------------------------------------------------ */
/* The same for every student: read through the shared cache.               */
/* ------------------------------------------------------------------------ */

/**
 * The tests students may sit, in the panel's order: everything but the
 * paper and the key. Empty before the SQL has been run and whenever the
 * database cannot be read; this never throws.
 *
 * Asked once per request: a page and its title both want the list.
 */
export const listPublishedTests = cache(async (): Promise<CbtTest[]> => {
  try {
    return await unstable_cache(
      async () => {
        const { data, error } = await createAdminClient().from("cbt_tests").select(TEST_COLUMNS).eq("is_published", true).order("sort").order("title_en");
        // Thrown, not returned as an empty list: a thrown read is not kept,
        // whereas "no tests" kept for five minutes after one failed read
        // would take every test away from every student, and refuse the
        // sheet of anyone handing one in.
        if (error) throw new Error(error.message);
        return ((data ?? []) as TestRow[]).map(toTest);
      },
      ["cbt-tests"],
      { tags: [CBT_TAG], revalidate: 300 },
    )();
  } catch (error) {
    console.error(`cbt: the list of tests could not be read (${reasonOf(error)})`);
    return [];
  }
});

/** One published test by the name in its address, from the cached list. */
export async function findPublishedTest(slug: string): Promise<CbtTest | null> {
  return (await listPublishedTests()).find((t) => t.slug === slug) ?? null;
}

/** One published test by its row id, from the cached list. */
export async function findPublishedTestById(id: string): Promise<CbtTest | null> {
  return (await listPublishedTests()).find((t) => t.id === id) ?? null;
}

/**
 * The paper of a published test as students get it: the questions and
 * their options, no answers. Kept under the test's id and version, so
 * every student reads the one copy and a test published again is a new
 * entry. Empty when it cannot be read; this never throws.
 */
export async function loadPaper(test: Pick<CbtTest, "id" | "version">): Promise<CbtQuestion[]> {
  try {
    return await unstable_cache(
      async () => {
        const paper = toPaper(await readBlock(test, "paper"));
        // Only a paper that was read is kept. A failed read kept as an
        // empty paper would hand every student a blank test for a day.
        if (paper.length === 0) throw new Error("no questions in it");
        return paper;
      },
      ["cbt-paper", test.id, String(test.version)],
      { tags: [CBT_TAG], revalidate: 86400 },
    )();
  } catch (error) {
    console.error(`cbt: the paper of test ${test.id} could not be read (${reasonOf(error)})`);
    return [];
  }
}

/**
 * The answer key of a published test: which option is right, and the
 * explanations. Empty when it cannot be read; this never throws.
 *
 * For the server alone, to mark an attempt and to draw the review of one
 * already handed in. It must never be passed to a client component, or
 * put into a response, before the attempt is submitted: a student who can
 * read it in a second tab can copy it into the test still running.
 */
export async function loadKey(test: Pick<CbtTest, "id" | "version">): Promise<CbtKey> {
  try {
    return await unstable_cache(
      async () => {
        const key = toKey(await readBlock(test, "answer_key"));
        // As with the paper: an empty key kept for a day would mark every
        // sheet handed in that day as nothing out of nothing.
        if (Object.keys(key).length === 0) throw new Error("no answers in it");
        return key;
      },
      ["cbt-key", test.id, String(test.version)],
      { tags: [CBT_TAG], revalidate: 86400 },
    )();
  } catch (error) {
    console.error(`cbt: the key of test ${test.id} could not be read (${reasonOf(error)})`);
    return {};
  }
}

/** How many students have finished each test, by test id. Empty when it cannot be read; this never throws. */
export async function studentCounts(): Promise<Record<string, number>> {
  try {
    return await unstable_cache(
      async () => {
        const { data, error } = await createAdminClient().rpc("cbt_student_counts");
        if (error) throw new Error(error.message);
        const counts: Record<string, number> = {};
        for (const row of (data ?? []) as CountRow[]) counts[row.test_id] = Number(row.students) || 0;
        return counts;
      },
      ["cbt-student-counts"],
      { tags: [CBT_TAG], revalidate: 300 },
    )();
  } catch (error) {
    console.error(`cbt: the count of students could not be read (${reasonOf(error)})`);
    return {};
  }
}

interface CountRow {
  test_id: string;
  students: number | string | null;
}

/**
 * The share of a test's students who got each question right, for the
 * line under a question on a result. Of the students counted: each one's
 * first attempt, handed in on time. Null until SHARE_MIN of them are
 * counted, on a database supabase/review.sql has not been run on, and
 * whenever the counts cannot be read; this never throws.
 *
 * Kept for ten minutes a test, so every student opening a result that
 * while costs one read between them. That read also counts a small batch
 * of the answers still waiting, which is how the shares keep up between
 * the runs of the database's own job.
 */
export async function questionShares(test: Pick<CbtTest, "id" | "version">): Promise<CbtShares | null> {
  try {
    return await unstable_cache(
      async () => {
        if ((await reviewVersion()) < REVIEW_VERSION) return null;
        const [counts, key] = await Promise.all([createAdminClient().rpc("cbt_question_counts", { p_test: test.id, p_limit: SHARE_BATCH }), loadKey(test)]);
        // Kept as "none" all the same: a database that cannot answer is not asked again by every result opened.
        if (counts.error) {
          console.error(`cbt: the answer counts of test ${test.id} could not be read (${counts.error.message})`);
          return null;
        }
        const counted = (counts.data ?? {}) as { attempts?: unknown; rows?: unknown };
        const students = Math.floor(Number(counted.attempts)) || 0;
        if (students < SHARE_MIN) return null;
        const rows = counted.rows && typeof counted.rows === "object" ? (counted.rows as Record<string, unknown>) : {};
        const right: Record<string, number> = {};
        for (const [id, entry] of Object.entries(key)) {
          const picks = toSplit(rows[id]);
          // A student removed since can leave more answers than students: the share is never of fewer than answered.
          right[id] = percent(picks[entry.answer], Math.max(students, picks[0] + picks[1] + picks[2] + picks[3]));
        }
        return { students, right };
      },
      ["cbt-shares", test.id, String(test.version)],
      { tags: [CBT_TAG], revalidate: 600 },
    )();
  } catch (error) {
    console.error(`cbt: the shares of test ${test.id} could not be worked out (${reasonOf(error)})`);
    return null;
  }
}

/** Attempts counted by one read of the shares: a tenth of a second's work, never a wait a student would notice. */
const SHARE_BATCH = 300;

/**
 * One of the two big blocks publishing writes on a test's row, as the
 * database holds it. Asked for by the version the list gave: a test
 * published again in between is not read into the old version's entry.
 * Throws when it cannot be read, so the cached callers keep nothing.
 */
async function readBlock(test: Pick<CbtTest, "id" | "version">, column: "paper" | "answer_key"): Promise<unknown> {
  const { data, error } = await createAdminClient().from("cbt_tests").select(column).eq("id", test.id).eq("version", test.version).eq("is_published", true).maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) throw new Error("the test is not published in this version");
  return (data as Record<string, unknown>)[column];
}

function reasonOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/* ------------------------------------------------------------------------ */
/* One student's own: their attempts.                                       */
/* ------------------------------------------------------------------------ */

/** What starting an attempt came to: the attempt to sit, or a refusal because every attempt is used. */
export type Begun = { attemptId: string; secondsLeft: number; fresh: boolean } | { refused: true };

/**
 * Starts the student's attempt at a test, or joins the one already
 * running: one round trip, and the time left is counted by the database's
 * clock, so a reload cannot rewind it and a second tab cannot buy a new
 * one. Null when the database could not be asked.
 *
 * The caller has checked that the student may sit this test.
 */
export async function beginAttempt(userId: string, test: Pick<CbtTest, "id" | "durationMin">): Promise<Begun | null> {
  try {
    const { data, error } = await createAdminClient().rpc("cbt_begin", { p_user: userId, p_test: test.id, p_minutes: test.durationMin, p_max_attempts: MAX_ATTEMPTS });
    if (error) throw new Error(error.message);
    const row = firstRow<BeginRow>(data);
    if (row?.refused === true) return { refused: true };
    if (!row || !isUuid(row.attempt_id)) throw new Error("no attempt came back");
    return { attemptId: row.attempt_id, secondsLeft: Math.max(0, Math.floor(Number(row.seconds_left) || 0)), fresh: row.fresh === true };
  } catch (error) {
    console.error(`cbt: an attempt at test ${test.id} could not be started (${reasonOf(error)})`);
    return null;
  }
}

interface BeginRow {
  attempt_id: string | null;
  seconds_left: number | null;
  fresh: boolean | null;
  refused: boolean | null;
}

/**
 * Closes an attempt with the marks the server worked out: one round trip.
 * The database decides whether it came in time and whether it is the one
 * that is ranked, and closes an attempt once: closed is false when it was
 * closed already and nothing was written. Null when the database could
 * not be asked, and the sheet is then still to be handed in.
 */
export async function finishAttempt(args: {
  attemptId: string;
  userId: string;
  answers: CbtAnswers;
  lang: Lang;
  marks: CbtMarks;
  secondsUsed: number;
}): Promise<{ closed: boolean; late: boolean; ranked: boolean } | null> {
  try {
    const { data, error } = await createAdminClient().rpc("cbt_finish", {
      p_attempt: args.attemptId,
      p_user: args.userId,
      p_answers: args.answers,
      p_lang: args.lang,
      p_right: args.marks.right,
      p_wrong: args.marks.wrong,
      p_blank: args.marks.blank,
      p_score: args.marks.score,
      p_max: args.marks.maxScore,
      p_sections: args.marks.sections,
      p_seconds: args.secondsUsed,
      p_grace_sec: GRACE_SEC,
    });
    if (error) throw new Error(error.message);
    const row = firstRow<FinishRow>(data);
    if (!row) throw new Error("no answer came back");
    return { closed: row.closed === true, late: row.was_late === true, ranked: row.was_ranked === true };
  } catch (error) {
    console.error(`cbt: attempt ${args.attemptId} could not be closed (${reasonOf(error)})`);
    return null;
  }
}

interface FinishRow {
  closed: boolean | null;
  was_late: boolean | null;
  was_ranked: boolean | null;
}

/** A database function that returns one row hands it over as a list of one. */
function firstRow<T>(data: unknown): T | null {
  const row: unknown = Array.isArray(data) ? data[0] : data;
  return row && typeof row === "object" ? (row as T) : null;
}

/** An attempt as the lists show it: everything but the answers and the section marks. */
export interface CbtAttemptSummary {
  id: string;
  testId: string;
  startedAt: string;
  endsAt: string;
  submittedAt: string | null;
  late: boolean;
  ranked: boolean;
  /** Zero until the attempt is handed in. */
  score: number;
  maxScore: number;
}

const SUMMARY_COLUMNS = "id, test_id, started_at, ends_at, submitted_at, late, ranked, score, max_score";

interface SummaryRow {
  id: string;
  test_id: string;
  started_at: string;
  ends_at: string;
  submitted_at: string | null;
  late: boolean | null;
  ranked: boolean | null;
  score: number | string | null;
  max_score: number | null;
}

/**
 * The student's attempts, newest first, without the answers: across every
 * test for the list, or at one test for its own page. Empty when they
 * cannot be read: the pages then show a student with no attempts, and the
 * database still applies the real limit when a test is started.
 */
export async function attemptsOf(userId: string, testId?: string): Promise<CbtAttemptSummary[]> {
  try {
    const mine = createAdminClient().from("cbt_attempts").select(SUMMARY_COLUMNS).eq("user_id", userId);
    const { data, error } = await (testId ? mine.eq("test_id", testId) : mine).order("started_at", { ascending: false }).limit(300);
    if (error) throw new Error(error.message);
    return ((data ?? []) as SummaryRow[]).map(toSummary);
  } catch (error) {
    console.error(`cbt: a student's attempts could not be read (${reasonOf(error)})`);
    return [];
  }
}

function toSummary(row: SummaryRow): CbtAttemptSummary {
  return {
    id: row.id,
    testId: row.test_id,
    startedAt: row.started_at,
    endsAt: row.ends_at,
    submittedAt: row.submitted_at,
    late: row.late === true,
    ranked: row.ranked === true,
    score: Number(row.score ?? 0) || 0,
    maxScore: row.max_score ?? 0,
  };
}

/**
 * True for an attempt not handed in whose time is still running. Told by
 * this server's clock, which is near enough for a button's label; the
 * database's clock decides again when the attempt is opened.
 */
export function stillRunning(attempt: Pick<CbtAttemptSummary, "submittedAt" | "endsAt">, now = Date.now()): boolean {
  return attempt.submittedAt === null && new Date(attempt.endsAt).getTime() > now;
}

/**
 * One attempt, whole, when it is this student's own; null when there is
 * no such attempt. Read by the attempt's id and the account's id together,
 * so an id copied from someone else finds nothing.
 *
 * A database that cannot be read is thrown, not returned as null: "no
 * such attempt" would tell a student handing in a test that it is gone,
 * when the sheet only needs sending again.
 */
export async function loadAttempt(attemptId: string, userId: string): Promise<CbtAttempt | null> {
  if (!isUuid(attemptId)) return null;
  const { data, error } = await createAdminClient().from("cbt_attempts").select(ATTEMPT_COLUMNS).eq("id", attemptId).eq("user_id", userId).maybeSingle();
  if (error) throw new Error(`Could not read the attempt: ${error.message}`);
  return data ? toAttempt(data as AttemptRow) : null;
}

/** The student's most recent finished attempt at a test, whole; null when they have none. Throws when the database cannot be read, as loadAttempt does. */
export async function latestFinishedAttempt(userId: string, testId: string): Promise<CbtAttempt | null> {
  const { data, error } = await createAdminClient()
    .from("cbt_attempts")
    .select(ATTEMPT_COLUMNS)
    .eq("user_id", userId)
    .eq("test_id", testId)
    .not("submitted_at", "is", null)
    .order("submitted_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(`Could not read the attempt: ${error.message}`);
  return data ? toAttempt(data as AttemptRow) : null;
}

/**
 * Where a score stands among the ranked attempts of a test. Null while
 * fewer than RANK_MIN students are ranked ("2nd of 3" says nothing), and
 * when the database could not be asked.
 */
export async function standingOf(testId: string, score: number): Promise<CbtStanding | null> {
  try {
    const { data, error } = await createAdminClient().rpc("cbt_standing", { p_test: testId, p_score: score });
    if (error) throw new Error(error.message);
    const row = firstRow<StandingRow>(data);
    const total = Number(row?.total ?? 0) || 0;
    if (total < RANK_MIN) return null;
    return standingFrom(Number(row?.better ?? 0) || 0, total);
  } catch (error) {
    console.error(`cbt: the standing on test ${testId} could not be read (${reasonOf(error)})`);
    return null;
  }
}

interface StandingRow {
  better: number | string | null;
  total: number | string | null;
}

/* ------------------------------------------------------------------------ */
/* Who may sit a test.                                                      */
/* ------------------------------------------------------------------------ */

/** True when what the student holds opens the paid tests: any package still running. The admin opens everything. */
export function holdsPackage(access: Access): boolean {
  return access.all || access.sectional.size > 0 || access.full.size > 0;
}

/**
 * Whether this student may sit the test. A free test is open to every
 * signed-in student and costs no read; a paid one is open to a student
 * holding any package, which is one read of what they hold.
 */
export async function mayOpen(test: Pick<CbtTest, "access" | "id">, profile: Pick<Profile, "id" | "role">): Promise<boolean> {
  // Where the student pages read the test series, a test opens by where it
  // is placed: free there, or in a section a package of theirs opens.
  const scope = await studentScope(profile);
  if (scope) return (await gateOf(scope, "cbt", test.id)).open;
  if (test.access !== "paid") return true;
  return holdsPackage(await accessFor(profile.id, profile.role));
}
