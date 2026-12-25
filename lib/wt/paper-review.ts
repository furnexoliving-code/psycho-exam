import { createAdminClient } from "@/lib/supabase/admin";
import { isOptionValue } from "@/lib/wt/parse-questions";
import { questionStats, type QuestionStat } from "@/lib/wt/question-stats";
import { canRemark, marksOf, type KeyRow } from "@/lib/wt/remark";
import type { OptionValue } from "@/lib/wt/types";

/**
 * What the panel's "Question analysis" page of a practice paper shows:
 * how each question went, which answers are worth a second look, and
 * whether the marks on record still match the answers the paper has now.
 *
 * It reads the paper's newest attempts only, up to SHEETS_CAP of them. A
 * question's share of right answers settles long before that many, and a
 * paper that tens of thousands have sat would otherwise have every one of
 * its answer sheets read for one page.
 */

/** The most attempts the page reads: the newest ones. */
export const SHEETS_CAP = 2000;
const PAGE = 1000;

export interface PaperReview {
  paper: { id: string; slug: string; name: string };
  /** Question by question, the weakest first. */
  stats: QuestionStat[];
  /** Every attempt the paper has. */
  attempts: number;
  /** The newest attempts read for this page. */
  read: number;
  /** Of those, the ones whose answers count here. */
  counted: number;
  /** Of those read, the ones marking again can work on, and how many of them have marks that differ from what the answers give now. */
  markable: number;
  stale: number;
}

interface AttemptRow {
  marks: number;
  total: number;
  attempted: number;
  responses: Record<string, unknown> | null;
}

interface QuestionRow {
  id: string;
  position: number;
  prompt_en: string | null;
  answer: unknown;
  topic: string | null;
  options: unknown;
}

export async function loadPaperReview(slug: string): Promise<PaperReview | null> {
  // The service-role client: the answer column is kept from every signed-in role.
  const supabase = createAdminClient();
  const { data: paper } = await supabase.from("watch_papers").select("id, slug, display_name").eq("slug", slug).maybeSingle();
  if (!paper) return null;
  const paperId = paper.id as string;

  const [{ data: questionRows }, { count }] = await Promise.all([
    supabase.from("watch_questions").select("id, position, prompt_en, answer, topic, options").eq("paper_id", paperId).order("position"),
    supabase.from("watch_attempts").select("id", { count: "exact", head: true }).eq("paper_id", paperId),
  ]);
  const questions = (questionRows ?? []) as QuestionRow[];

  const rows: AttemptRow[] = [];
  for (let from = 0; from < SHEETS_CAP; from += PAGE) {
    const { data, error } = await supabase
      .from("watch_attempts")
      .select("marks, total, attempted, responses")
      .eq("paper_id", paperId)
      .order("submitted_at", { ascending: false })
      .order("id", { ascending: false })
      .range(from, Math.min(from + PAGE, SHEETS_CAP) - 1);
    if (error) throw new Error(error.message);
    rows.push(...((data ?? []) as AttemptRow[]));
    if ((data ?? []).length < PAGE) break;
  }

  const ids = new Set(questions.map((q) => q.id));
  // An attempt from before answers were kept arrives empty, and one of an
  // earlier set of questions answers ids the paper no longer has: counting
  // either would show every question as left unanswered.
  const sheets = rows.map((a) => (a.responses ?? {}) as Record<string, OptionValue>).filter((r) => Object.keys(r).some((k) => ids.has(k)));

  const key: KeyRow[] = questions.map((q) => ({ id: q.id, options: Array.isArray(q.options) ? (q.options.filter(isOptionValue) as OptionValue[]) : [], answer: q.answer as OptionValue }));
  let markable = 0;
  let stale = 0;
  for (const a of rows) {
    if (!canRemark(ids, a)) continue;
    markable += 1;
    if (marksOf(key, a.responses ?? {}) !== a.marks) stale += 1;
  }

  return {
    paper: { id: paperId, slug: paper.slug as string, name: paper.display_name as string },
    stats: questionStats(
      questions.map((q) => ({ id: q.id, position: q.position, promptEn: q.prompt_en ?? "", topic: q.topic ?? "", answer: q.answer as OptionValue })),
      sheets,
    ),
    attempts: Math.max(count ?? 0, rows.length),
    read: rows.length,
    counted: sheets.length,
    markable,
    stale,
  };
}
