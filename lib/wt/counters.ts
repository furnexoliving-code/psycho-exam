import { createAdminClient } from "@/lib/supabase/admin";
import { reviewSettings } from "@/lib/settings";
import type { CohortAggregate } from "./cohort";
import type { AttemptCount, CohortRow } from "./cohorts";
import { missingFunction } from "./session";

/**
 * The counts supabase/review.sql keeps (how many candidates stand on each
 * mark of a paper), read in place of every attempt of the paper. Every
 * reader here falls back to the way the portal worked before that file:
 * on a database it has not been run on, when the admin has switched the
 * counts off, and on any error. So the code may ship before the SQL, and
 * a fault in the counts never costs a student their result.
 */

/** The version of supabase/review.sql this code needs: review_version() in that file. */
export const REVIEW_VERSION = 1;
export const REVIEW_SETUP = "Run supabase/review.sql in the Supabase SQL editor";

type Admin = ReturnType<typeof createAdminClient>;
/** Any client that can call watch_cohort(): the server's own, or the one of the admin who is signed in. */
type Caller = Pick<Admin, "rpc">;

/** The database's answer, kept by this server: a file that is there stays; one that is not is looked for again soon. */
let probe: { at: number; version: number } | null = null;
const FOUND_MS = 10 * 60_000;
const ABSENT_MS = 60_000;

/** The version of supabase/review.sql the database has had; 0 before any. */
export async function reviewVersion(fresh = false): Promise<number> {
  const now = Date.now();
  if (!fresh && probe && now - probe.at < (probe.version > 0 ? FOUND_MS : ABSENT_MS)) return probe.version;
  try {
    const { data, error } = await createAdminClient().rpc("review_version");
    if (error && !missingFunction(error)) return probe?.version ?? 0;
    probe = { at: now, version: error ? 0 : Number(data ?? 0) || 0 };
    return probe.version;
  } catch {
    return probe?.version ?? 0;
  }
}

/** Whether ranks and T-scores are read from the counts: the file has been run and the admin has not switched them off. */
export async function countersOn(): Promise<boolean> {
  const [version, settings] = await Promise.all([reviewVersion(), reviewSettings()]);
  return version >= REVIEW_VERSION && settings.quickRank;
}

/** A function of the file answered "no such function": the file was taken out, so the database is asked again. */
function forget(error: { code?: string; message?: string } | null): void {
  if (error && missingFunction(error)) probe = null;
}

/**
 * watch_cohort()'s six figures for one candidate and one paper: from the
 * counts where they are kept, from watch_cohort() itself otherwise. The
 * same shape as the call it replaces, so the caller's own fallback (the
 * rows, read page by page) still follows an error.
 *
 * The counts are read with the server's key, whoever asks (only it may);
 * watch_cohort() is called with the client the caller brings, as before.
 */
export async function cohortAggregate(
  supabase: Caller,
  ask: { paper: string; total: number; user: string | null; marks: number },
): Promise<{ data: CohortAggregate | null; error: { message: string; code?: string } | null }> {
  const args = { p_paper: ask.paper, p_total: ask.total, p_user: ask.user, p_marks: ask.marks };
  if (await countersOn()) {
    try {
      const fast = await createAdminClient().rpc("watch_cohort_fast", args).maybeSingle();
      if (!fast.error && fast.data) return { data: fast.data as CohortAggregate, error: null };
      forget(fast.error);
    } catch {
      // The old way, below.
    }
  }
  const slow = await supabase.rpc("watch_cohort", args).maybeSingle();
  return { data: (slow.data as CohortAggregate | null) ?? null, error: slow.error };
}

const toRow = (r: CohortRow): CohortRow => ({ paper_id: r.paper_id, total: Number(r.total), n: Number(r.n), mean: Number(r.mean), sd: Number(r.sd) });

/**
 * watch_cohorts() for the papers named (a Full Mock's scorecard): from
 * the counts, brought up to date first, or from watch_cohorts() itself.
 */
export async function cohortsOfPapers(supabase: Admin, paperIds: string[]): Promise<{ data: CohortRow[] | null }> {
  if (paperIds.length === 0) return { data: [] };
  if (await countersOn()) {
    try {
      const fast = await supabase.rpc("watch_cohorts_fast", { p_papers: paperIds });
      if (!fast.error && Array.isArray(fast.data)) return { data: (fast.data as CohortRow[]).map(toRow) };
      forget(fast.error);
    } catch {
      // The old way, below.
    }
  }
  const { data } = await supabase.rpc("watch_cohorts", { p_papers: paperIds });
  return { data: (data as CohortRow[] | null)?.map(toRow) ?? null };
}

/** What the counts hold: the papers they can be trusted for, with each one's attempts and students, and those papers' cohorts. */
export interface Counted {
  papers: Map<string, AttemptCount>;
  cohorts: CohortRow[];
}

/**
 * Every counted paper's cohort and attempt count, or null where the
 * counts are not in use. With `fold`, the attempts written since the last
 * count are counted in first (the panel's pages); without, the answer is
 * the one the last result page or the ten-minute job left (the pages
 * students open, where a moment's staleness has always been accepted).
 */
export async function countedCohorts(fold = false): Promise<Counted | null> {
  if (!(await countersOn())) return null;
  try {
    const { data, error } = await createAdminClient().rpc("watch_marks_cohorts", { p_fold: fold });
    if (error || !data || typeof data !== "object") {
      forget(error);
      return null;
    }
    const raw = data as { papers?: Record<string, [number, number]>; cohorts?: [string, number, number, number, number][] };
    const papers = new Map<string, AttemptCount>();
    for (const [id, pair] of Object.entries(raw.papers ?? {})) papers.set(id, { attempts: Number(pair?.[0] ?? 0), students: Number(pair?.[1] ?? 0) });
    const cohorts = (raw.cohorts ?? [])
      .filter((c) => Array.isArray(c) && papers.has(String(c[0])))
      .map((c) => ({ paper_id: String(c[0]), total: Number(c[1]), n: Number(c[2]), mean: Number(c[3]), sd: Number(c[4]) }));
    return { papers, cohorts };
  } catch {
    return null;
  }
}
