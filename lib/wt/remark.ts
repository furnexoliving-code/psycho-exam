import { createAdminClient } from "@/lib/supabase/admin";
import { isOptionValue } from "@/lib/wt/parse-questions";
import { missingFunction } from "@/lib/wt/session";
import type { OptionValue } from "@/lib/wt/types";

/**
 * Marking a practice paper's attempts again, after a question's right
 * answer was put right.
 *
 * An attempt's marks are the number of its answers that match the key, and
 * the attempt keeps the answers, so the marks can be worked out afresh.
 * Only an attempt that sat the questions the paper has now is touched: one
 * from before answers were kept, or from an earlier set of questions, has
 * nothing to be marked by and keeps the marks it had.
 *
 * The attempts are walked newest first, a stretch at a time, through
 * watch_attempts_page() of supabase/review.sql: each stretch starts where
 * the last one stopped, so a paper with very many attempts costs no more
 * per stretch than a small one.
 */

export interface KeyRow {
  id: string;
  options: OptionValue[];
  answer: OptionValue;
}

/** The marks a sheet of answers gets by the key: counted exactly as the result page counts them. */
export function marksOf(key: KeyRow[], responses: Record<string, unknown>): number {
  let marks = 0;
  for (const q of key) {
    const chosen = responses[q.id];
    // Only a value on offer is an answer, and the comparison is exact: a number never matches a letter.
    if (isOptionValue(chosen) && q.options.includes(chosen) && chosen === q.answer) marks += 1;
  }
  return marks;
}

/**
 * Whether an attempt can be marked again: it sat as many questions as the
 * paper has now, kept an answer for each question it answered, and every
 * answer it kept is to a question the paper still has.
 */
export function canRemark(ids: ReadonlySet<string>, attempt: { total: number; attempted: number; responses: Record<string, unknown> | null }): boolean {
  if (attempt.total !== ids.size) return false;
  const kept = Object.keys(attempt.responses ?? {});
  return kept.length === attempt.attempted && kept.every((id) => ids.has(id));
}

export interface PaperRemarkStep {
  /** Where the next step starts; null before the first. */
  after: string | null;
  seen: number;
  changed: number;
  up: number;
  down: number;
  /** Attempts left as they are: no answers kept, or an earlier set of questions. */
  skipped: number;
  done: boolean;
}

const BATCH = 300;
/** Said when the database has no such function: the file was never run, or an earlier one was. */
const NEEDS_FILE = "Marking a paper's attempts again needs the newest supabase/review.sql. Run that file in the Supabase SQL editor at a quiet hour (it deletes nothing, but students handing in a test wait while it runs), then try once more.";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface PageRow {
  id: string;
  marks: number;
  total: number;
  attempted: number;
  responses: Record<string, unknown> | null;
  submitted_at: string;
}

/** The place a walk has reached, as one word the page hands back: "<time>|<attempt id>". */
function placeOf(after: string | null): { at: string; id: string } | null {
  if (after === null) return null;
  const cut = after.lastIndexOf("|");
  const at = after.slice(0, cut);
  const id = after.slice(cut + 1);
  if (cut < 1 || !UUID.test(id) || Number.isNaN(Date.parse(at)) || at.length > 40) throw new Error("This page is out of date. Reload it and try again.");
  return { at, id };
}

/** The key of a paper as it stands: every question's options and right answer. */
export async function keyOfPaper(paperId: string): Promise<KeyRow[]> {
  const { data, error } = await createAdminClient().from("watch_questions").select("id, options, answer").eq("paper_id", paperId);
  if (error) throw new Error(error.message);
  return ((data ?? []) as { id: string; options: unknown; answer: unknown }[]).map((q) => ({
    id: q.id,
    options: Array.isArray(q.options) ? (q.options.filter(isOptionValue) as OptionValue[]) : [],
    answer: q.answer as OptionValue,
  }));
}

/**
 * One step of marking a paper's attempts again: stretches of attempts,
 * newest first, until the time allowed is used or none is left. With apply
 * unset nothing is written; the step only says what would change.
 */
export async function remarkPaperSome(paperId: string, after: string | null, apply: boolean, budgetMs = 12000): Promise<PaperRemarkStep> {
  if (!UUID.test(paperId)) throw new Error("This page is out of date. Reload it and try again.");
  const supabase = createAdminClient();
  const key = await keyOfPaper(paperId);
  if (key.length === 0) throw new Error("This paper has no questions to mark by");
  const ids = new Set(key.map((q) => q.id));

  const step: PaperRemarkStep = { after, seen: 0, changed: 0, up: 0, down: 0, skipped: 0, done: false };
  const until = Date.now() + budgetMs;
  while (!step.done && Date.now() < until) {
    const place = placeOf(step.after);
    const { data, error } = await supabase.rpc("watch_attempts_page", { p_paper: paperId, p_before: place?.at ?? null, p_before_id: place?.id ?? null, p_limit: BATCH });
    if (error) throw new Error(missingFunction(error) ? NEEDS_FILE : error.message);
    const attempts = (data ?? []) as PageRow[];
    if (attempts.length === 0) {
      step.done = true;
      break;
    }

    const rows: { id: string; marks: number }[] = [];
    for (const attempt of attempts) {
      if (!canRemark(ids, attempt)) {
        step.skipped += 1;
        continue;
      }
      const fresh = marksOf(key, attempt.responses ?? {});
      if (fresh === attempt.marks) continue;
      if (fresh > attempt.marks) step.up += 1;
      else step.down += 1;
      rows.push({ id: attempt.id, marks: fresh });
    }
    if (apply && rows.length > 0) {
      const { error: failed } = await supabase.rpc("watch_apply_marks", { p_paper: paperId, p_rows: rows });
      if (failed) throw new Error(missingFunction(failed) ? NEEDS_FILE : failed.message);
    }
    step.changed += rows.length;
    step.seen += attempts.length;
    const last = attempts[attempts.length - 1];
    step.after = `${last.submitted_at}|${last.id}`;
    if (attempts.length < BATCH) step.done = true;
  }
  return step;
}
