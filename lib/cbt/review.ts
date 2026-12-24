import { createAdminClient } from "@/lib/supabase/admin";
import { REVIEW_SETUP } from "@/lib/wt/counters";
import { isId, loadTestForAdmin, reviewReady } from "./admin-store";
import { ATTEMPT_COLUMNS, TEST_COLUMNS, toAttempt, toKey, toPaper, toTest, type AttemptRow, type TestRow } from "./rows";
import { doubtOf, figuresOf, NO_PICKS, sameMarks, topTake, toSplit, type Doubt, type Figures, type Split } from "./review-math";
import { markAttempt } from "./score";
import type { CbtKey, CbtMarks, CbtQuestion, CbtTest } from "./types";

/**
 * What the panel reads to review a test: how its students answered each
 * question, and the marking of attempts again after an answer was put
 * right. Server only, with the server's own key, and only ever called
 * from the panel's pages and actions after they have checked who is asking.
 *
 * Every figure here is of a test's ranked attempts (a student's first,
 * handed in on time), so each student counts once. The counts themselves
 * are kept by supabase/review.sql; nothing here reads every attempt of a
 * test except the marking-again, which walks them a batch at a time.
 */

/** One question of the published paper with how the students counted answered it. */
export interface ReviewQuestion extends CbtQuestion {
  /** Its number in the paper. */
  n: number;
  /** The option the key calls right. */
  answer: number;
  topic: string;
  /** How many of the students counted chose A, B, C, D. */
  picks: Split;
  figures: Figures;
  /** The same of the test's best students; null while too few are ranked to have any. */
  top: Split | null;
  doubt: Doubt | null;
}

export interface ReviewSummary {
  /** Students ranked: each one's first attempt, handed in on time. */
  ranked: number;
  /** Every attempt handed in, later ones and late ones too. */
  finished: number;
  /** Of the ranked attempts; null when there are none. */
  average: number | null;
  best: number | null;
  maxScore: number;
}

export interface CbtReviewData {
  test: CbtTest;
  /** The draft in the editor is not what students have: this page shows what students have. */
  unpublishedChanges: boolean;
  summary: ReviewSummary;
  /** Students whose answers are in the figures below. */
  students: number;
  /** Ranked attempts not counted yet. */
  waiting: number;
  /** How many of the best students the answers were checked against; 0 while too few are ranked. */
  topStudents: number;
  questions: ReviewQuestion[];
  /** A few attempts marked again just now, to see whether their marks still match the key. */
  sample: { checked: number; differ: number };
}

export type ReviewLoad =
  | { state: "ready"; data: CbtReviewData }
  /** supabase/review.sql has not been run. */
  | { state: "setup" }
  /** The test has never been published: there is nothing students sat. */
  | { state: "draft"; test: CbtTest }
  | { state: "missing" };

const SAMPLE = 40;

function fault(error: { message: string }): Error {
  return new Error(/schema cache|does not exist|could not find/i.test(error.message) ? REVIEW_SETUP : error.message);
}

export async function loadReview(id: string): Promise<ReviewLoad> {
  if (!isId(id)) return { state: "missing" };
  if (!(await reviewReady(true))) return { state: "setup" };
  const loaded = await loadTestForAdmin(id);
  if (!loaded) return { state: "missing" };
  const { test, live } = loaded;
  if (live.paper.length === 0 || Object.keys(live.key).length === 0) return { state: "draft", test };

  const supabase = createAdminClient();
  const [counts, summaryRead, sampleRead] = await Promise.all([
    // Counts a batch of what waits, then hands the counts over.
    supabase.rpc("cbt_question_counts", { p_test: id, p_limit: 2000 }),
    supabase.rpc("cbt_review_summary", { p_test: id }),
    // By id, which is random: forty attempts picked by chance, read off the index.
    supabase.from("cbt_attempts").select(ATTEMPT_COLUMNS).eq("test_id", id).not("submitted_at", "is", null).order("id", { ascending: false }).limit(SAMPLE),
  ]);
  if (counts.error) throw fault(counts.error);
  if (summaryRead.error) throw fault(summaryRead.error);
  if (sampleRead.error) throw fault(sampleRead.error);

  const summary = toSummary(summaryRead.data);
  const counted = (counts.data ?? {}) as { attempts?: unknown; waiting?: unknown; rows?: unknown };
  const students = wholeOf(counted.attempts);
  const rows = objectOf(counted.rows);

  const take = topTake(summary.ranked);
  let top: Record<string, unknown> = {};
  let topStudents = 0;
  if (take > 0) {
    const best = await supabase.rpc("cbt_top_answers", { p_test: id, p_take: take });
    if (best.error) throw fault(best.error);
    const data = (best.data ?? {}) as { students?: unknown; rows?: unknown };
    topStudents = wholeOf(data.students);
    top = objectOf(data.rows);
  }

  const questions: ReviewQuestion[] = [];
  live.paper.forEach((q, i) => {
    const entry = live.key[q.id];
    // As the marking does: a question the key does not hold is not part of the paper.
    if (!entry) return;
    const picks = rows[q.id] === undefined ? NO_PICKS : toSplit(rows[q.id]);
    const best = topStudents > 0 ? (top[q.id] === undefined ? NO_PICKS : toSplit(top[q.id])) : null;
    questions.push({ ...q, n: i + 1, answer: entry.answer, topic: entry.topic ?? "", picks, figures: figuresOf(picks, entry.answer, students), top: best, doubt: doubtOf(picks, best, entry.answer) });
  });

  let differ = 0;
  const sample = ((sampleRead.data ?? []) as AttemptRow[]).map(toAttempt);
  for (const attempt of sample) {
    if (!attempt.marks || !sameMarks(attempt.marks, markAttempt(live.paper, live.key, attempt.answers, test))) differ += 1;
  }

  return {
    state: "ready",
    data: { test, unpublishedChanges: loaded.unpublishedChanges, summary, students, waiting: wholeOf(counted.waiting), topStudents, questions, sample: { checked: sample.length, differ } },
  };
}

function toSummary(raw: unknown): ReviewSummary {
  const s = objectOf(raw);
  const numberOrNull = (value: unknown) => (value === null || value === undefined || !Number.isFinite(Number(value)) ? null : Number(value));
  return { ranked: wholeOf(s.ranked), finished: wholeOf(s.finished), average: numberOrNull(s.average), best: numberOrNull(s.best), maxScore: wholeOf(s.max_score) };
}

function wholeOf(value: unknown): number {
  const n = Math.floor(Number(value));
  return Number.isFinite(n) && n > 0 ? n : 0;
}

function objectOf(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

/* ------------------------------------------------------------------------ */
/* Counting what waits, and starting the counts again.                      */
/* ------------------------------------------------------------------------ */

/** Counts a test's ranked attempts that are not in the figures yet, for a few seconds at most. Hands back how many still wait. */
export async function countWaiting(testId: string, budgetMs = 8000): Promise<{ waiting: number; students: number }> {
  const supabase = createAdminClient();
  const until = Date.now() + budgetMs;
  let waiting = 0;
  let students = 0;
  let before = -1;
  do {
    const { data, error } = await supabase.rpc("cbt_question_counts", { p_test: testId, p_limit: 5000 });
    if (error) throw fault(error);
    const counted = (data ?? {}) as { attempts?: unknown; waiting?: unknown };
    waiting = wholeOf(counted.waiting);
    students = wholeOf(counted.attempts);
    // No fewer than a round ago: another call is at it, or nothing could be counted. Either way, not a loop to stay in.
    if (before >= 0 && waiting >= before) break;
    before = waiting;
  } while (waiting > 0 && Date.now() < until);
  return { waiting, students };
}

/** Throws a test's counts away, to be made again from every ranked attempt. Hands back how many attempts are to be counted again. */
export async function resetCounts(testId: string): Promise<number> {
  const { data, error } = await createAdminClient().rpc("cbt_stats_reset", { p_test: testId });
  if (error) throw fault(error);
  return wholeOf(data);
}

/* ------------------------------------------------------------------------ */
/* Marking the attempts again.                                              */
/* ------------------------------------------------------------------------ */

/** Attempts read in one request: two hundred sheets of two hundred answers are about two megabytes. */
const BATCH = 200;

/** What one step of marking again came to. The figures are of this step alone; whoever asked adds them up. */
export interface RemarkStep {
  /** The last attempt this step looked at: the next step starts after it. */
  after: string | null;
  /** Attempts looked at. */
  seen: number;
  /** Attempts whose marks are not what the key now gives. */
  changed: number;
  /** Of those: the score goes up, goes down, or stays while the right and wrong counts move. */
  up: number;
  down: number;
  level: number;
  /** No attempt is left after this step. */
  done: boolean;
}

/**
 * Marks a stretch of a test's handed-in attempts again, by the paper and
 * the key students have now, and (when apply is set) writes the marks
 * that differ. Works for a few seconds and says where it stopped, so a
 * test with very many attempts is done in several calls and no call runs
 * out of time.
 *
 * The marks of an attempt are always what its answers come to under the
 * key: marking again a second time changes nothing, and a key put right
 * twice only needs marking again once more.
 *
 * `version` is the published version the work began on. A test published
 * again in between is refused, so one walk never mixes two keys.
 */
export async function remarkSome(testId: string, version: number, after: string | null, apply: boolean, budgetMs = 12000): Promise<RemarkStep> {
  if (!isId(testId) || (after !== null && !isId(after))) throw new Error("This page is out of date. Reload it and try again.");
  const supabase = createAdminClient();
  const { data: row, error: rowError } = await supabase.from("cbt_tests").select(`${TEST_COLUMNS}, paper, answer_key`).eq("id", testId).maybeSingle();
  if (rowError) throw fault(rowError);
  if (!row) throw new Error("That test no longer exists");
  const whole = row as unknown as TestRow & { paper: unknown; answer_key: unknown };
  const test = toTest(whole);
  if (test.version !== version) throw new Error("The test was published again while this was running. Reload the page and start again.");
  const paper: CbtQuestion[] = toPaper(whole.paper);
  const key: CbtKey = toKey(whole.answer_key);
  if (paper.length === 0 || Object.keys(key).length === 0) throw new Error("This test has no published paper to mark by");

  const step: RemarkStep = { after, seen: 0, changed: 0, up: 0, down: 0, level: 0, done: false };
  const until = Date.now() + budgetMs;
  while (!step.done && Date.now() < until) {
    let read = supabase.from("cbt_attempts").select(ATTEMPT_COLUMNS).eq("test_id", testId).not("submitted_at", "is", null).order("id").limit(BATCH);
    if (step.after) read = read.gt("id", step.after);
    const { data, error } = await read;
    if (error) throw fault(error);
    const attempts = ((data ?? []) as AttemptRow[]).map(toAttempt);
    if (attempts.length === 0) {
      step.done = true;
      break;
    }

    const rows: { id: string; right: number; wrong: number; blank: number; score: number; max: number; sections: CbtMarks["sections"] }[] = [];
    for (const attempt of attempts) {
      const fresh = markAttempt(paper, key, attempt.answers, test);
      if (attempt.marks && sameMarks(attempt.marks, fresh)) continue;
      const was = attempt.marks?.score ?? 0;
      if (fresh.score > was) step.up += 1;
      else if (fresh.score < was) step.down += 1;
      else step.level += 1;
      rows.push({ id: attempt.id, right: fresh.right, wrong: fresh.wrong, blank: fresh.blank, score: fresh.score, max: fresh.maxScore, sections: fresh.sections });
    }
    if (apply && rows.length > 0) {
      const { error: failed } = await supabase.rpc("cbt_apply_marks", { p_test: testId, p_rows: rows });
      if (failed) throw fault(failed);
    }
    step.changed += rows.length;
    step.seen += attempts.length;
    step.after = attempts[attempts.length - 1].id;
    if (attempts.length < BATCH) step.done = true;
  }
  return step;
}
