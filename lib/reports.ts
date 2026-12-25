import { createAdminClient } from "@/lib/supabase/admin";
import { fetchAll } from "@/lib/wt/cohort";
import { REVIEW_VERSION, reviewVersion } from "@/lib/wt/counters";
import { missingFunction } from "@/lib/wt/session";

/**
 * Question reports: a student's flag on a question from the review, and
 * the panel's view of the open flags, grouped per question.
 */

export const MAX_NOTE = 300;

/** Files the flag; a student flags a question once. Returns a message for the student. */
export async function fileReport(userId: string, paperId: string, questionId: string, note: string): Promise<string> {
  const supabase = createAdminClient();
  const { data: existing } = await supabase
    .from("question_reports")
    .select("id")
    .eq("user_id", userId)
    .eq("question_id", questionId)
    .is("resolved_at", null)
    .limit(1);
  if (existing?.length) return "You have already reported this question. The institute will look at it.";
  const { error } = await supabase.from("question_reports").insert({
    paper_id: paperId,
    question_id: questionId,
    user_id: userId,
    note: note.slice(0, MAX_NOTE),
  });
  if (error) {
    throw new Error(
      /relation .* does not exist|schema cache|PGRST205/i.test(error.message)
        ? "Reporting is not switched on yet. Tell the institute directly."
        : error.message,
    );
  }
  return "Reported. Thank you; the institute will check this question.";
}

/** One flagged question as the panel's page lists it. */
export interface ReportRow {
  questionId: string;
  paperId: string;
  paperName: string;
  paperSlug: string;
  /** The question's number on the paper, from 1; null when the question is no longer there. */
  number: number | null;
  /** The question's words, where it has any (a picture question has none). */
  prompt: string;
  /** The answer on record, as text. */
  answer: string;
  count: number;
  /** What students wrote, newest first, a few of them; and how many more there are. */
  notes: string[];
  moreNotes: number;
  latestAt: string;
}

export interface ReportsView {
  /** Every paper with open flags, the most flagged first: what the filter offers. */
  papers: { id: string; slug: string; name: string; questions: number; flags: number }[];
  /** All open flags, whatever the filter. */
  totals: { questions: number; flags: number; papers: number };
  /** The paper the list is narrowed to (with no flags, when its last were just cleared); null for all. */
  paper: { id: string; slug: string; name: string; questions: number; flags: number } | null;
  /** The flagged questions of this page, the most flagged first. */
  rows: ReportRow[];
  /** Flagged questions the filter leaves, and which of them this page shows. */
  found: number;
  page: number;
  pages: number;
}

export const REPORTS_PER_PAGE = 25;
const NOTES_SHOWN = 3;
/** A question with more flags than this has its notes read on their own, so one much-flagged question cannot crowd the others' notes out of the read. */
const BUSY = 20;

type Admin = ReturnType<typeof createAdminClient>;

/** The open flags of one question. */
interface Group {
  questionId: string;
  paperId: string;
  count: number;
  latestAt: string;
}

/** Ids in stretches a web address can carry. */
function chunks<T>(items: T[], size = 150): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

/**
 * The open flags, one entry per question.
 *
 * Where supabase/review.sql has been run the database groups them and
 * hands back one short list. Without it every open flag is read, three
 * small columns each, and grouped here: the same answer, at more cost
 * once the flags run into thousands.
 */
async function openGroups(supabase: Admin): Promise<Group[]> {
  if ((await reviewVersion()) >= REVIEW_VERSION) {
    const { data, error } = await supabase.rpc("report_groups");
    if (!error && Array.isArray(data)) {
      return (data as [string, string, number, string][]).map(([paperId, questionId, count, latestAt]) => ({ paperId, questionId, count: Number(count) || 0, latestAt }));
    }
    // An earlier run of the file has no such function: the plain read below answers.
    if (error && !missingFunction(error)) throw new Error(error.message);
  }
  const flags = await fetchAll<{ paper_id: string; question_id: string; created_at: string }>((from, to) =>
    supabase.from("question_reports").select("paper_id, question_id, created_at").is("resolved_at", null).order("id").range(from, to),
  );
  const byQuestion = new Map<string, Group>();
  for (const f of flags) {
    const g = byQuestion.get(f.question_id) ?? { questionId: f.question_id, paperId: f.paper_id, count: 0, latestAt: f.created_at };
    g.count += 1;
    if (Date.parse(f.created_at) > Date.parse(g.latestAt)) g.latestAt = f.created_at;
    byQuestion.set(f.question_id, g);
  }
  return [...byQuestion.values()];
}

/** What students wrote about the questions shown: a few notes each, newest first, and how many more there are. */
async function notesOf(supabase: Admin, shown: Group[]): Promise<Map<string, { notes: string[]; more: number }>> {
  const out = new Map<string, { notes: string[]; more: number }>();
  const quiet = shown.filter((g) => g.count <= BUSY);
  const busy = shown.filter((g) => g.count > BUSY);
  const reads: Promise<void>[] = [];
  if (quiet.length > 0) {
    reads.push(
      (async () => {
        const { data } = await supabase
          .from("question_reports")
          .select("question_id, note")
          .in("question_id", quiet.map((g) => g.questionId))
          .is("resolved_at", null)
          .neq("note", "")
          .order("created_at", { ascending: false })
          .limit(quiet.length * BUSY);
        for (const r of (data ?? []) as { question_id: string; note: string }[]) {
          const entry = out.get(r.question_id) ?? { notes: [], more: 0 };
          if (entry.notes.length < NOTES_SHOWN) entry.notes.push(r.note);
          else entry.more += 1;
          out.set(r.question_id, entry);
        }
      })(),
    );
  }
  for (const g of busy) {
    reads.push(
      (async () => {
        const { data, count } = await supabase
          .from("question_reports")
          .select("note", { count: "exact" })
          .eq("paper_id", g.paperId)
          .eq("question_id", g.questionId)
          .is("resolved_at", null)
          .neq("note", "")
          .order("created_at", { ascending: false })
          .limit(NOTES_SHOWN);
        const notes = ((data ?? []) as { note: string }[]).map((r) => r.note);
        out.set(g.questionId, { notes, more: Math.max(0, (count ?? notes.length) - notes.length) });
      })(),
    );
  }
  await Promise.all(reads);
  return out;
}

/**
 * The open flags as the panel's page shows them: grouped by question, the
 * most flagged first, narrowed to one paper when asked, a page at a time.
 *
 * The questions' words and the students' notes are read for the page
 * shown and no further, so a thousand flagged questions cost the same to
 * show as twenty-five.
 */
export async function loadReports(ask: { paper?: string; page?: number } = {}): Promise<ReportsView> {
  const empty: ReportsView = { papers: [], totals: { questions: 0, flags: 0, papers: 0 }, paper: null, rows: [], found: 0, page: 1, pages: 1 };
  const supabase = createAdminClient();
  let groups: Group[] = [];
  try {
    groups = await openGroups(supabase);
  } catch {
    // A database without the reports table has nothing to show.
    return empty;
  }
  if (groups.length === 0) return empty;

  const paperIds = [...new Set(groups.map((g) => g.paperId))];
  const paperRows: { id: string; slug: string; display_name: string }[] = [];
  for (const part of chunks(paperIds)) {
    const { data } = await supabase.from("watch_papers").select("id, slug, display_name").in("id", part);
    paperRows.push(...((data ?? []) as typeof paperRows));
  }
  const paperOf = new Map(paperRows.map((p) => [p.id, p]));
  const tally = new Map<string, { questions: number; flags: number }>();
  for (const g of groups) {
    const t = tally.get(g.paperId) ?? { questions: 0, flags: 0 };
    t.questions += 1;
    t.flags += g.count;
    tally.set(g.paperId, t);
  }
  const papers = paperIds
    .map((id) => ({ id, slug: paperOf.get(id)?.slug ?? "", name: paperOf.get(id)?.display_name ?? "(deleted paper)", questions: tally.get(id)?.questions ?? 0, flags: tally.get(id)?.flags ?? 0 }))
    .sort((a, b) => b.flags - a.flags || a.name.localeCompare(b.name));

  let paper = ask.paper ? (papers.find((p) => p.slug !== "" && p.slug === ask.paper) ?? null) : null;
  if (ask.paper && !paper) {
    // A paper with no open flag left (they were just cleared): the page says so, and does not fall back to every paper.
    const { data } = await supabase.from("watch_papers").select("id, slug, display_name").eq("slug", ask.paper).maybeSingle();
    if (data) paper = { id: data.id as string, slug: data.slug as string, name: data.display_name as string, questions: 0, flags: 0 };
  }
  const wanted = (paper ? groups.filter((g) => g.paperId === paper.id) : groups).sort(
    (a, b) => b.count - a.count || Date.parse(b.latestAt) - Date.parse(a.latestAt) || a.questionId.localeCompare(b.questionId),
  );
  const pages = Math.max(1, Math.ceil(wanted.length / REPORTS_PER_PAGE));
  const page = Math.min(Math.max(1, Math.floor(Number(ask.page) || 1)), pages);
  const shown = wanted.slice((page - 1) * REPORTS_PER_PAGE, page * REPORTS_PER_PAGE);

  const ids = shown.map((g) => g.questionId);
  const [{ data: questions }, notes] = await Promise.all([supabase.from("watch_questions").select("id, position, prompt_en, answer").in("id", ids), notesOf(supabase, shown)]);
  const questionOf = new Map(((questions ?? []) as { id: string; position: number; prompt_en: string | null; answer: unknown }[]).map((q) => [q.id, q]));

  return {
    papers,
    totals: { questions: groups.length, flags: groups.reduce((sum, g) => sum + g.count, 0), papers: papers.length },
    paper,
    rows: shown.map((g) => {
      const q = questionOf.get(g.questionId);
      const said = notes.get(g.questionId) ?? { notes: [], more: 0 };
      return {
        questionId: g.questionId,
        paperId: g.paperId,
        paperName: paperOf.get(g.paperId)?.display_name ?? "(deleted paper)",
        paperSlug: paperOf.get(g.paperId)?.slug ?? "",
        number: q ? Number(q.position) + 1 : null,
        prompt: q?.prompt_en ?? "",
        answer: q && (typeof q.answer === "string" || typeof q.answer === "number") ? String(q.answer) : "",
        count: g.count,
        notes: said.notes,
        moreNotes: said.more,
        latestAt: g.latestAt,
      };
    }),
    found: wanted.length,
    page,
    pages,
  };
}

/** How many questions have open flags; 0 on a database without the table. */
export async function openReportCount(): Promise<number> {
  try {
    return (await openGroups(createAdminClient())).length;
  } catch {
    return 0;
  }
}

/** Clears every open flag on the questions named; hands back how many flags that was. */
export async function resolveQuestions(questionIds: string[]): Promise<number> {
  const supabase = createAdminClient();
  let cleared = 0;
  for (const part of chunks([...new Set(questionIds)], 100)) {
    const { error, count } = await supabase.from("question_reports").update({ resolved_at: new Date().toISOString() }, { count: "exact" }).in("question_id", part).is("resolved_at", null);
    if (error) throw new Error(error.message);
    cleared += count ?? 0;
  }
  return cleared;
}

/** Clears every open flag of a paper; hands back how many flags that was. */
export async function resolvePaper(paperId: string): Promise<number> {
  const { error, count } = await createAdminClient().from("question_reports").update({ resolved_at: new Date().toISOString() }, { count: "exact" }).eq("paper_id", paperId).is("resolved_at", null);
  if (error) throw new Error(error.message);
  return count ?? 0;
}
