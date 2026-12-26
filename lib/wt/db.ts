import { revalidateTag, unstable_cache } from "next/cache";
import { otherKind } from "@/lib/exam/others";
import { rehostDeep } from "@/lib/images/host";
import { requireEditor } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { SAMPLE_PAPER, defaultInstructions } from "./paper";
import { categoryKind, categoryTitle } from "./categories";
import { resolveFeatures, type OptionValue, type WatchCell, type WatchPaper, type WatchQuestion, type WatchTable } from "./types";
import { kindSettingsOf } from "@/lib/hall/paper";
import type { KindSettings, Stimulus } from "@/lib/hall/types";

/**
 * Loads Watch Table papers from Supabase, mapping them onto the same shape the
 * exam already renders. Candidates read `watch_questions_public`, a view that
 * omits the answer key; only the admin panel reads the key column.
 *
 * What every student sees is the same — the published papers and their
 * questions — and it changes a few times a day, when the institute edits
 * it. So those reads are served from a cache shared by every request and
 * emptied the moment an admin saves; a thousand students opening a paper
 * together cost the database one read, not a thousand. Anything about ONE
 * student — their attempts, their sitting, who they are — is never cached.
 */

/** Every cached read of published papers carries this tag. */
export const PAPERS_TAG = "papers";
/** ...and each paper its own, so one edit empties one paper. */
const paperTag = (slug: string) => `paper:${slug}`;

/** Even without an edit, nothing cached outlives this many seconds. */
const CACHE_SECONDS = 300;

/**
 * Called by every admin write that touches a paper or its questions, so the
 * next student request reads the new version. The slug is the paper edited;
 * without one, only the lists are emptied.
 */
export function paperChanged(slug?: string): void {
  revalidateTag(PAPERS_TAG);
  if (slug) revalidateTag(paperTag(slug));
}

interface PaperRow {
  mock_only?: boolean | null;
  exam?: string | null;
  id: string;
  slug: string;
  title: string;
  display_name: string;
  instruction_time_min: number;
  time_limit_min: number;
  is_published: boolean;
  features: WatchPaper["features"];
  cells: WatchCell[];
  example_cells: WatchCell[];
  image_url: string | null;
  instructions: { en: string; hi: string }[];
  example_text: { en: string; hi: string }[] | null;
  font_scale: number | null;
  image_width_pct: number | null;
  result_view: WatchPaper["resultView"];
  max_attempts: number | null;
  category?: string | null;
  /** A paper of another exam only (supabase/station-master.sql): its public settings. */
  kind_settings?: unknown;
}

interface QuestionRow {
  id: string;
  position: number;
  prompt_en: string;
  prompt_hi: string;
  options: OptionValue[];
  answer?: OptionValue;
  working_en?: string;
  working_hi?: string;
  topic?: string;
  image_url?: string | null;
  option_images?: string[] | null;
  prompt_image?: string | null;
  /** Read only for a paper of another exam: what the question shows, as data. Never a key. */
  stimulus?: unknown;
}

/**
 * Reads question rows, and reads again without the newest column on a
 * database the schema file has not been re-run on: a paper is never
 * refused for a column it does not have yet.
 */
export async function readQuestionRows<T>(
  query: (columns: string) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>,
  columns: string,
): Promise<{ data: T[] | null; error: { message: string } | null }> {
  const first = await query(columns);
  if (first.error && columns.includes("prompt_image") && /prompt_image/.test(first.error.message)) {
    return query(columns.replace(/,\s*prompt_image/, ""));
  }
  return first;
}

function toPaper(row: PaperRow, rows: QuestionRow[]): WatchPaper {
  // A paper of another exam (Station Master). Everything it adds below is
  // added for such a paper only, so an ALP paper is built exactly as before.
  const hall = otherKind(row.category) !== undefined;
  const cells = row.cells?.length ? row.cells : SAMPLE_PAPER.tables[0].cells;
  const example = row.example_cells?.length ? row.example_cells : cells;
  // A paper in parts (the Letter Table Test Type-II): a table per part,
  // the first the paper's own picture, and each question against the
  // table of its part.
  const features = resolveFeatures(row.features ?? undefined);
  const partImages = features.partImages.filter((url) => typeof url === "string" && url);
  const perPart = Math.max(1, Math.floor(features.questionsPerPart) || 1);
  const tables: WatchTable[] = partImages.length
    ? [{ label: "Part 1", cells, imageUrl: row.image_url ?? undefined }, ...partImages.map((imageUrl, i) => ({ label: `Part ${i + 2}`, cells, imageUrl }))]
    : [{ label: "No. 1", cells }];

  const questions: WatchQuestion[] = rows.map((q, i) => ({
    id: q.id,
    tableIndex: partImages.length ? Math.min(Math.floor(i / perPart), tables.length - 1) : 0,
    prompt: { en: q.prompt_en, hi: q.prompt_hi },
    options: q.options,
    // Absent for candidates; the submit route scores server-side instead.
    answer: q.answer ?? -1,
    working: { en: q.working_en ?? "", hi: q.working_hi ?? "" },
    topic: q.topic ?? "",
    ...(q.image_url ? { image: q.image_url } : {}),
    ...(q.option_images?.length ? { optionImages: q.option_images } : {}),
    ...(q.prompt_image ? { promptImage: q.prompt_image } : {}),
    // Loose data from the database: the hall screen checks it (asHallPaper) before it draws anything.
    ...(hall && q.stimulus ? { stimulus: q.stimulus as Stimulus } : {}),
  }));

  return {
    id: row.slug,
    kind: categoryKind(row.category),
    category: row.category ?? "watch",
    dbId: row.id,
    maxAttempts: row.max_attempts ?? null,
    mockOnly: row.mock_only === true,
    exam: row.exam ?? "alp",
    title: row.title,
    displayName: row.display_name,
    features: row.features ?? {},
    timeLimitMin: row.time_limit_min,
    instructionTimeLimitMin: row.instruction_time_min,
    // A hall paper shows what is stored and nothing else: the Watch Table
    // sample's wording never stands in for it.
    instructions: hall
      ? Array.isArray(row.instructions) ? row.instructions : []
      : row.instructions?.length
        ? row.instructions
        : defaultInstructions(row.instruction_time_min, row.time_limit_min),
    example: {
      table: { label: "Example", cells: example },
      // Null means never set, and the sample's wording stands in. An empty
      // list is the institute's own choice — a cleared example stays cleared
      // rather than the sample coming back. (A hall paper: no example at all.)
      text: hall ? (Array.isArray(row.example_text) ? row.example_text : []) : row.example_text === null ? SAMPLE_PAPER.example.text : row.example_text,
    },
    tables,
    questions,
    imageUrl: row.image_url ?? undefined,
    fontScale: row.font_scale ?? undefined,
    imageWidthPct: row.image_width_pct ?? undefined,
    resultView: row.result_view ?? {},
    // As stored. Public by its own rule (never a key); the hall screen lets only the settings it knows through.
    ...(hall && row.kind_settings && typeof row.kind_settings === "object" ? { kindSettings: row.kind_settings as KindSettings } : {}),
  };
}

/** The columns of a question a candidate may see. The key is not among them. */
const PUBLIC_QUESTION_COLUMNS =
  "id, position, prompt_en, prompt_hi, options, topic, image_url, option_images, prompt_image";

/**
 * The question columns read for a candidate's paper of this kind: the public
 * ones, and for a paper of another exam (Station Master) also what its
 * questions show, kept as data in `stimulus`. Still no key. For every ALP
 * kind this is the same text as before, so the same query is sent.
 */
function columnsFor(category: string | null | undefined): string {
  return otherKind(category) ? `${PUBLIC_QUESTION_COLUMNS}, stimulus` : PUBLIC_QUESTION_COLUMNS;
}

/**
 * The paper a candidate sits. Never carries the answer key.
 *
 * Served from the shared cache: a published paper is the same for everyone.
 * Read with the service-role client because a cached read cannot depend on
 * the caller's cookies — and filtered to published papers, since that client
 * sees drafts too. Only the public columns are selected, so the key is not
 * merely stripped from the cached copy: it is never read into it.
 */
export async function loadPaperForCandidate(slug: string): Promise<WatchPaper | null> {
  try {
    // The links are rewritten to the picture domain (lib/images/host.ts)
    // on the way out, not inside the cached read: the cache then holds
    // the database's own links, and a change of domain — or a return to
    // Supabase — takes effect with the deploy, not when the cache turns.
    return rehostDeep(await unstable_cache(
      async () => {
        const supabase = createAdminClient();

        // A failed read is thrown, never returned: a thrown callback is not
        // cached, whereas a null returned on a passing timeout would have
        // made the paper vanish for every student for five minutes.
        const { data: row, error: rowError } = await supabase
          .from("watch_papers")
          .select("*")
          .eq("slug", slug)
          .eq("is_published", true)
          .maybeSingle();
        if (rowError) throw new Error(`Could not read the paper "${slug}": ${rowError.message}`);
        // Nor is "not published" memoised: a paper published a moment later
        // must not answer "not found" until the cache turns over.
        if (!row) throw new NotPublished();

        const { data: questions, error } = await readQuestionRows<QuestionRow>(
          (columns) => supabase.from("watch_questions").select(columns).eq("paper_id", (row as PaperRow).id).order("position") as unknown as PromiseLike<{ data: QuestionRow[] | null; error: { message: string } | null }>,
          columnsFor((row as PaperRow).category),
        );
        if (error) throw new Error(`Could not read the questions for "${slug}": ${error.message}`);

        return toPaper(row as PaperRow, (questions ?? []) as QuestionRow[]);
      },
      ["published-paper", slug],
      { tags: [PAPERS_TAG, paperTag(slug)], revalidate: CACHE_SECONDS },
    )());
  } catch (error) {
    if (error instanceof NotPublished) return null;
    throw error;
  }
}

/** Thrown inside a cached read so that an absence is not stored as an answer. */
class NotPublished extends Error {}

/**
 * The same paper, read live under the caller's own rights — for an admin
 * previewing a draft, which the cache above deliberately does not hold.
 */
export async function loadPaperLive(slug: string): Promise<WatchPaper | null> {
  const supabase = await createClient();

  const { data: row } = await supabase
    .from("watch_papers")
    .select("*")
    .eq("slug", slug)
    .maybeSingle();
  if (!row) return null;

  // What a question of another exam shows is kept in a column the public
  // view does not have and no signed-in account may read. The caller's own
  // read of the paper row has just succeeded, so the questions of such a
  // paper are read with the server's key: the same public columns and that
  // one, and still no answer.
  const hall = otherKind((row as PaperRow).category) !== undefined;
  const { data: questions, error } = hall
    ? await readQuestionRows<QuestionRow>(
        (columns) => createAdminClient().from("watch_questions").select(columns).eq("paper_id", (row as PaperRow).id).order("position") as unknown as PromiseLike<{ data: QuestionRow[] | null; error: { message: string } | null }>,
        columnsFor((row as PaperRow).category),
      )
    : await readQuestionRows<QuestionRow>(
        (columns) => supabase.from("watch_questions_public").select(columns).eq("paper_id", (row as PaperRow).id).order("position") as unknown as PromiseLike<{ data: QuestionRow[] | null; error: { message: string } | null }>,
        PUBLIC_QUESTION_COLUMNS,
      );

  // Ignoring this error made a failed read look exactly like a paper with no
  // questions, so the exam said "This paper has no questions yet" over a paper
  // holding twenty of them. A paper whose questions cannot be read is unusable
  // either way; saying so beats a wrong explanation.
  if (error) {
    throw new Error(`Could not read the questions for "${slug}": ${error.message}`);
  }

  return rehostDeep(toPaper(row as PaperRow, (questions ?? []) as QuestionRow[]));
}

/**
 * The paper as the admin edits it, answer key included. Its links are the
 * database's own, never rewritten: the editor's forms write them back.
 */
export async function loadPaperForAdmin(slug: string): Promise<WatchPaper | null> {
  await requireEditor();
  // SELECT on watch_questions is revoked from `authenticated` so a candidate
  // cannot read the answer column straight off the table. That revoke applies
  // to the admin's own session too, since an admin is an authenticated user —
  // so the panel reads through the service-role client, behind requireEditor().
  const supabase = createAdminClient();

  const { data: row } = await supabase
    .from("watch_papers")
    .select("*")
    .eq("slug", slug)
    .maybeSingle();
  if (!row) return null;

  const { data: questions } = await readQuestionRows<QuestionRow>(
    (columns) => supabase.from("watch_questions").select(columns).eq("paper_id", (row as PaperRow).id).order("position") as unknown as PromiseLike<{ data: QuestionRow[] | null; error: { message: string } | null }>,
    "id, position, prompt_en, prompt_hi, options, answer, working_en, working_hi, topic, image_url, option_images, prompt_image",
  );

  return toPaper(row as PaperRow, (questions ?? []) as QuestionRow[]);
}

export interface PaperSummary {
  id: string;
  /** watch | letter | number — which of the three this paper is. */
  category: string;
  /** Lower comes first; ties fall back to when the paper was created. */
  sortOrder: number;
  slug: string;
  displayName: string;
  isPublished: boolean;
  questionCount: number;
  instructionTimeMin: number;
  timeLimitMin: number;
  /** How many sittings the paper allows; null for no limit. */
  maxAttempts: number | null;
  /** Kept for Full Mocks: not in the sectional lists, opens only inside a mock. */
  mockOnly: boolean;
  /** The kind of test the paper is shown under in practice; the category's name unless the admin set one. */
  series: string;
}

const SUMMARY_COLUMNS =
  "id, slug, display_name, is_published, instruction_time_min, time_limit_min, category, sort_order, max_attempts, mock_only, series";
/** The same list on a database the series column has not reached yet. */
const SUMMARY_COLUMNS_NO_SERIES = SUMMARY_COLUMNS.replace(", series", "");

/**
 * Reads the paper summaries, with or without the series column: a
 * database the newest SQL has not been run on (or whose API has not yet
 * noticed the new column) must not take every student page down with it.
 */
async function selectSummaries(
  supabase: ReturnType<typeof createAdminClient>,
  shape: (q: ReturnType<ReturnType<typeof supabase.from>["select"]>) => ReturnType<ReturnType<typeof supabase.from>["select"]>,
): Promise<{ data: PaperRowLite[] | null; error: { message: string } | null }> {
  const first = await shape(supabase.from("watch_papers").select(SUMMARY_COLUMNS));
  if (!first.error) return first as unknown as { data: PaperRowLite[] | null; error: null };
  if (!/series/i.test(first.error.message)) return first as unknown as { data: PaperRowLite[] | null; error: { message: string } };
  console.error(`watch_papers.series not readable yet (${first.error.message}); reading without it`);
  const second = await shape(supabase.from("watch_papers").select(SUMMARY_COLUMNS_NO_SERIES));
  return second as unknown as { data: PaperRowLite[] | null; error: { message: string } | null };
}

/** Every paper, published or not, with its real question count. Admin and editor only. */
export async function listPapersForAdmin(): Promise<PaperSummary[]> {
  await requireEditor();
  const supabase = createAdminClient();

  const { data: rows } = await selectSummaries(supabase, (q) => q.order("category").order("sort_order").order("created_at"));
  if (!rows?.length) return [];

  const { data: counts } = await supabase
    .from("watch_question_counts")
    .select("paper_id, question_count")
    .in("paper_id", rows.map((r) => r.id));
  return withCounts(rows, counts ?? []);
}

/**
 * The papers a signed-in student may open, optionally of one kind. The same
 * list for everyone, so it is served from the shared cache.
 *
 * Counts come from a grouped view rather than one row per question: the
 * dashboard used to pull every question of every paper to count them.
 */
async function readPublishedPapers(category?: string): Promise<PaperSummary[]> {
  return unstable_cache(
    async () => {
      const supabase = createAdminClient();

      const { data: rows, error } = await selectSummaries(supabase, (q) => {
        const base = q.eq("is_published", true);
        return (category ? base.eq("category", category) : base).order("sort_order").order("created_at");
      });
      // Thrown, not returned as an empty list: a failed read cached as "no
      // papers" would tell every student there is nothing to sit.
      if (error) throw new Error(`Could not read the papers: ${error.message}`);
      if (!rows?.length) return [];
      // A paper kept for Full Mocks is not on offer in sectional practice.
      const open = rows.filter((r) => !r.mock_only);
      if (!open.length) return [];

      const { data: counts, error: countError } = await supabase
        .from("watch_question_counts")
        .select("paper_id, question_count")
        .in("paper_id", open.map((r) => r.id));
      if (countError) throw new Error(`Could not count the questions: ${countError.message}`);
      return withCounts(open, counts ?? []);
    },
    ["published-papers", category ?? "all"],
    { tags: [PAPERS_TAG], revalidate: CACHE_SECONDS },
  )();
}

/**
 * The published papers of ALP, in the same order as the read above. Every
 * page of today asks this, so a paper of another exam can never show among
 * ALP's tests, not even one published by a slip.
 */
export async function listPublishedPapers(category?: string): Promise<PaperSummary[]> {
  return (await readPublishedPapers(category)).filter((p) => !otherKind(p.category));
}

/** The published papers of every exam: the read above, whole. For the pages of the other exams. */
export async function listPublishedPapersOfEveryExam(category?: string): Promise<PaperSummary[]> {
  return readPublishedPapers(category);
}

interface PaperRowLite {
  id: string;
  slug: string;
  display_name: string;
  is_published: boolean;
  instruction_time_min: number;
  time_limit_min: number;
  category: string | null;
  sort_order: number | null;
  max_attempts: number | null;
  mock_only?: boolean | null;
  series?: string | null;
}

function withCounts(
  rows: PaperRowLite[],
  counts: { paper_id: string; question_count: number }[],
): PaperSummary[] {
  const perPaper = new Map(counts.map((c) => [c.paper_id, c.question_count]));

  return rows.map((r) => ({
    id: r.id,
    slug: r.slug,
    displayName: r.display_name,
    isPublished: r.is_published,
    category: r.category ?? "watch",
    sortOrder: r.sort_order ?? 0,
    questionCount: perPaper.get(r.id) ?? 0,
    instructionTimeMin: r.instruction_time_min,
    timeLimitMin: r.time_limit_min,
    maxAttempts: r.max_attempts === null || r.max_attempts === undefined ? null : Number(r.max_attempts),
    mockOnly: r.mock_only === true,
    series: (r.series ?? "").trim() || categoryTitle(r.category ?? "watch"),
  }));
}

/** What the result page shows beside the review: the diagram and the name. No questions, no key. */
export interface PaperHeader {
  displayName: string;
  timeLimitMin: number;
  /** A Perceptual Speed paper's review has no diagram to show beside it. */
  kind: WatchPaper["kind"];
  table: WatchPaper["tables"][number];
  imageUrl?: string;
  imageWidthPct?: number;
  /** A Memory Test paper's study screens, one per part, for the review. */
  studyImages: string[];
  /**
   * A paper in parts on the Following Directions engine (Letter Table Test
   * Type-II): the tables of the parts after the first, each a picture; the
   * first part's is imageUrl. Empty for a paper of one table.
   */
  partImages: string[];
  questionsPerPart: number;
  /** Which battery's paper it is, for the window title. */
  category: string | null;
  /** A paper of another exam only: its public settings, for the review (Table 1 of the Information Ordering Test). */
  kindSettings?: KindSettings;
}

/**
 * The result page used to load the whole paper, questions included, and use
 * five fields of it — while the score route fetched the same questions again
 * with the key. This reads the five fields.
 */
export async function loadPaperHeader(slug: string): Promise<PaperHeader | null> {
  try {
    return rehostDeep(await unstable_cache(
      async () => {
        const header = await readHeader(createAdminClient(), slug, true);
        if (!header) throw new NotPublished();
        return header;
      },
      ["published-paper-header", slug],
      { tags: [PAPERS_TAG, paperTag(slug)], revalidate: CACHE_SECONDS },
    )());
  } catch (error) {
    if (error instanceof NotPublished) return null;
    throw error;
  }
}

/** The header read live, under the caller's rights — for an admin's draft. */
export async function loadPaperHeaderLive(slug: string): Promise<PaperHeader | null> {
  return rehostDeep(await readHeader(await createClient(), slug, false));
}

async function readHeader(
  supabase: ReturnType<typeof createAdminClient> | Awaited<ReturnType<typeof createClient>>,
  slug: string,
  publishedOnly: boolean,
): Promise<PaperHeader | null> {
  let query = supabase
    .from("watch_papers")
    .select("display_name, time_limit_min, cells, image_url, image_width_pct, category, features")
    .eq("slug", slug);
  if (publishedOnly) query = query.eq("is_published", true);
  const { data: row, error } = await query.maybeSingle();
  if (error) throw new Error(`Could not read the paper "${slug}": ${error.message}`);
  if (!row) return null;

  const cells = (row.cells as WatchCell[] | null)?.length
    ? (row.cells as WatchCell[])
    : SAMPLE_PAPER.tables[0].cells;
  const headerFeatures = resolveFeatures((row.features ?? {}) as WatchPaper["features"]);
  // Asked only for a paper of another exam, and in a read of its own: the
  // read above stays the one every ALP paper has always had.
  let kindSettings: KindSettings | undefined;
  if (otherKind(row.category as string | null)) {
    const { data: more, error: moreError } = await supabase.from("watch_papers").select("kind_settings").eq("slug", slug).maybeSingle();
    if (moreError) throw new Error(`Could not read the paper "${slug}": ${moreError.message}`);
    kindSettings = kindSettingsOf((more as { kind_settings?: unknown } | null)?.kind_settings);
  }

  return {
    displayName: row.display_name,
    timeLimitMin: row.time_limit_min,
    kind: categoryKind(row.category as string | null),
    table: { label: "No. 1", cells },
    imageUrl: row.image_url ?? undefined,
    imageWidthPct: row.image_width_pct ?? undefined,
    studyImages: headerFeatures.studyImages,
    partImages: headerFeatures.partImages.filter((url) => typeof url === "string" && url),
    questionsPerPart: headerFeatures.questionsPerPart,
    category: (row.category as string | null) ?? null,
    ...(kindSettings ? { kindSettings } : {}),
  };
}

export function headerOf(paper: WatchPaper): PaperHeader {
  return {
    displayName: paper.displayName,
    timeLimitMin: paper.timeLimitMin,
    kind: paper.kind ?? "directions",
    table: paper.tables[0],
    imageUrl: paper.imageUrl,
    imageWidthPct: paper.imageWidthPct,
    studyImages: resolveFeatures(paper.features).studyImages,
    partImages: resolveFeatures(paper.features).partImages,
    questionsPerPart: resolveFeatures(paper.features).questionsPerPart,
    category: paper.category ?? null,
  };
}
