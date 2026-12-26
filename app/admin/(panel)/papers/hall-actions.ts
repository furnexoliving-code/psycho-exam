"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { SaveState } from "@/lib/admin-result";
import { logAction } from "@/lib/audit";
import { requireAdmin, requireEditor } from "@/lib/auth";
import { isScoredKind } from "@/lib/exam";
import { OTHER_EXAMS, otherExam, otherExamOfKind, otherKind, otherTest } from "@/lib/exam/others";
import type { ExamKind, ExamSpec } from "@/lib/exam/types";
import { loadHallPaperForAdmin, type AdminHallRow } from "@/lib/hall/db";
import { insertWarnings } from "@/lib/hall/inserts";
import { MEMORY_MINUTES_MAX, MEMORY_TIMES, memoryMinutes, memoryTimes } from "@/lib/hall/memory";
import { startingInstructions } from "@/lib/hall/instructions";
import { isTable1 } from "@/lib/hall/paper";
import { NOT_READY, stationMasterReady } from "@/lib/hall/ready";
import { checkGrids, checkMaps, checkParts, checkQuestions, gridHeader, gridNotes, isPictureAddress, mapHeader, partHeader, partNotes, readKey, shapeModule } from "@/lib/hall/shapes";
import { OFFICIAL_TABLE1, groupOf, type KindSettings, type ParsedQuestion, type ShapeModule, type StoredQuestion, type Table1 } from "@/lib/hall/types";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { seriesSettings } from "@/lib/settings";
import { paperChanged } from "@/lib/wt/db";
import type { InstructionBlock, OptionValue } from "@/lib/wt/types";
import { HALL_BATCH, HALL_TEXT_MAX, TOO_MUCH, storedLine, typedCount, withoutLine } from "./[slug]/hall/lines";
import { RESULT_VIEW_LABELS } from "./[slug]/labels";

/**
 * Everything the panel does to a paper of an exam other than ALP
 * (Station Master, Section Controller, Metro).
 *
 * Every action starts the same way: the caller must be an editor, the
 * database must have had supabase/station-master.sql, and the paper must be
 * a paper of such an exam. ALP's papers are never touched from here; ALP's
 * own actions (actions.ts, figure-actions.ts) are not changed and know
 * nothing of these.
 *
 * What the browser sends is never trusted. A line of a question is read
 * again here with the rules of its test, and where the portal can work the
 * answer out, it is worked out here and never taken from the browser.
 *
 * The paper's own row is written through the editor's session, so the
 * database's rule for watch_papers is the lock. The questions are written
 * with the server's key, as ALP's question actions do: no signed-in account
 * may read that table, since it holds the answers.
 *
 * Nothing here ever writes `category` or `exam` on a paper that exists: a
 * Station Master paper stays the kind it was made as. `is_published` is
 * written by one action only, publishHallPaper, which runs the check of the
 * paper first.
 */

const questionStore = createAdminClient;

/** What an action answers the form with. */
export interface HallOutcome {
  ok: boolean;
  /** One sentence: what was done, or why nothing was. */
  message: string;
  /** More sentences, one to a line: what must be put right. */
  list?: string[];
  /** The questions this call stored, so that a save sent in several calls can be taken back when a later call fails. */
  ids?: string[];
}

/** What the Published switch answers. */
export interface HallPublished extends HallOutcome {
  /** Said in amber under the answer: true, and stops nothing. */
  note?: string;
}

/** Said after Publish while the student pages still work the old way. The exam's tab says the same. */
function oldWayNote(exam: string): string {
  return `Students can open ${exam} only after the student pages are moved to Test Series (Test Series, then Move students to the series). Until then this paper stays hidden from students.`;
}

/** What "Check this paper" answers. */
export interface HallCheck extends HallOutcome {
  /** How many questions the paper has. */
  count: number;
  /** Things worth a look that stop nothing. */
  warnings: string[];
}

const NOT_HALL = "This is an ALP paper, and this form is not for it. Go back to Test papers and open the paper again.";
const GONE = "That paper no longer exists. Go back to Test papers and open it again.";
const QUESTION_GONE = "That question is no longer in the paper. Reload the page.";
const NOT_A_QUESTION = "The portal could not tell which question you mean. Reload the page and try again.";
const TROUBLE = "Something went wrong on the server. Reload the page to see what is saved, then try again. If it happens again, tell the developer.";
const NO_CHANGE =
  "The database accepted the request but changed nothing. This usually means your account is not an admin or a test setter in the database. Ask the admin to check your role.";
const PUT_RIGHT = "Nothing was saved. Put this right first:";

/** The longest a question's own data may be. The database allows a little more; a question never needs this much. */
const STIMULUS_MAX_BYTES = 16_000;
const PROMPT_MAX = 4_000;
const NAME_MAX = 200;
const BOXES = ["A", "B", "C", "D"] as const;

/** A refusal in the owner's words. Thrown inside an action and answered to the form as it stands. */
class Refusal extends Error {
  constructor(
    message: string,
    readonly list: string[] = [],
  ) {
    super(message);
  }
}

/** Turns whatever stopped an action into its answer. */
function failed(error: unknown): HallOutcome {
  // A redirect (to sign in again) and "not found" travel as throws that carry a digest. They must go through.
  if (typeof (error as { digest?: unknown } | null)?.digest === "string") throw error;
  if (error instanceof Refusal) return { ok: false, message: error.message, ...(error.list.length > 0 ? { list: error.list } : {}) };
  console.error("hall-actions:", error);
  return { ok: false, message: TROUBLE };
}

/**
 * A refusal of the database in the owner's words. The database's own words
 * go to the server's log, where the developer finds them.
 */
function databaseSaid(what: string, error: { message?: string; code?: string } | null | undefined): Refusal {
  const said = error?.message ?? "";
  console.error(`hall-actions: ${what}: ${said}`);
  if (/_stimulus_ck|_scoring_ck|_kind_settings_ck|too long|too large/i.test(said)) {
    return new Refusal("One question is too long to store. Shorten it and save again.");
  }
  if (/row-level security|permission denied/i.test(said)) return new Refusal(NO_CHANGE);
  return new Refusal(`${what} could not be saved: the database did not take the change. Try again in a minute. If it happens again, tell the developer${error?.code ? ` (code ${error.code})` : ""}.`);
}

function slugify(input: string): string {
  return (
    input
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60) || `paper-${Date.now()}`
  );
}

/** A few characters that differ from one moment to the next, for a web address that must not be taken already. */
function suffix(): string {
  return Date.now().toString(36).slice(-4);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isId(value: unknown): value is string {
  return typeof value === "string" && /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value);
}

function many(count: number, one: string, more: string = `${one}s`): string {
  return `${count} ${count === 1 ? one : more}`;
}

/** The paper an action works on. */
interface Opened {
  id: string;
  slug: string;
  name: string;
  kind: ExamKind;
  rules: ShapeModule;
  /** The settings of the kind, made safe to read. */
  settings: KindSettings;
  /** kind_settings exactly as stored: one part of it is written back without losing the rest. */
  rawSettings: Record<string, unknown>;
  minutes: number;
  instructions: InstructionBlock[];
  /** Every stored question in the order the student sees them, a damaged one too. */
  rows: AdminHallRow[];
  /** The exam the paper belongs to (Station Master, Section Controller). */
  exam: ExamSpec;
}

/**
 * Reads the paper and refuses what is not a paper of an exam other than ALP.
 *
 * Asked through the editor's own session first, so the database's rule for
 * watch_papers has its say, as in ALP's actions.
 */
async function openHallPaper(slug: unknown): Promise<Opened> {
  const asked = typeof slug === "string" ? slug : "";
  const supabase = await createClient();
  const { data, error } = await supabase.from("watch_papers").select("id, slug, display_name, category, kind_settings").eq("slug", asked).maybeSingle();
  if (error) throw databaseSaid("The paper", error);
  if (!data) throw new Refusal(GONE);
  const kind = otherKind(data.category as string | null);
  const exam = otherExamOfKind(kind?.id);
  if (!kind || !exam) throw new Refusal(NOT_HALL);

  const loaded = await loadHallPaperForAdmin(asked);
  if (!loaded || loaded.id !== data.id) throw new Refusal(NOT_HALL);
  return {
    id: loaded.id,
    slug: loaded.slug,
    name: String(data.display_name ?? ""),
    kind,
    rules: shapeModule(kind.shape),
    settings: loaded.paper.kindSettings,
    rawSettings: isRecord(data.kind_settings) ? data.kind_settings : {},
    minutes: loaded.paper.timeLimitMin,
    instructions: loaded.paper.instructions,
    rows: loaded.rows,
    exam,
  };
}

/** Tells every page that shows the paper to read it again, and writes the line of the activity log. */
async function finish(paper: { slug: string; name: string }, action: string, details = ""): Promise<void> {
  revalidatePath(`/admin/papers/${paper.slug}`);
  paperChanged(paper.slug);
  await logAction(action, `${paper.name} (${paper.slug})${details ? `: ${details}` : ""}`);
}

/** A stored row as the checks read it. The name of a station (Memory Test) is in its prompt, and the check of the parts asks for it. */
function asStored(row: AdminHallRow): StoredQuestion & { promptEn: string } {
  return { position: row.position, options: row.options, answer: row.answer, imageUrl: row.imageUrl, stimulus: row.stimulus, promptEn: row.promptEn };
}

/** The map (or the grid of dots) a stored question belongs to; null for a question of any other test. */
function mapOf(row: AdminHallRow): number | null {
  return groupOf(row.stimulus);
}

/** What a group of questions under one picture is called on this paper: a map, a grid, or a part of the Memory Test. */
function groupWord(paper: Opened): "Map" | "Grid" | "Part" {
  return paper.kind.shape === "dots" ? "Grid" : paper.kind.shape === "memory" ? "Part" : "Map";
}

/** How many parts (maps, grids) the stored questions make. */
function groupsOf(rows: readonly AdminHallRow[]): number {
  return new Set(rows.flatMap((row) => mapOf(row) ?? [])).size;
}

/**
 * The Memory Test only: the minutes of the test follow its parts, so they
 * are worked out here and written whenever the parts or the times of a
 * screen change. The paper is read again first: this runs after questions
 * were stored or removed. Answers the minutes the paper now has.
 */
async function syncMemoryMinutes(slug: string): Promise<number | null> {
  const paper = await openHallPaper(slug);
  if (paper.kind.shape !== "memory") return null;
  const minutes = memoryMinutes(memoryTimes(paper.settings), groupsOf(paper.rows));
  if (minutes === paper.minutes) return minutes;
  const supabase = await createClient();
  const { data, error } = await supabase.from("watch_papers").update({ time_limit_min: minutes }).eq("id", paper.id).select("id");
  if (error) throw databaseSaid("The time of the test", error);
  if (!data?.length) throw new Refusal(NO_CHANGE);
  return minutes;
}

/** Said after a change to the parts of a Memory paper: how long the test now runs. Empty for every other test. */
function minutesNote(minutes: number | null): string {
  return minutes === null ? "" : ` The test now runs for ${many(minutes, "minute")}.`;
}

/**
 * What is wrong with a paper besides its questions. Only the Memory Test
 * has such a thing: a clock that does not fit its parts would cut the last
 * part short, or leave its screen open too long.
 */
function clockProblems(paper: Opened): string[] {
  if (paper.kind.shape !== "memory" || paper.rows.length === 0) return [];
  const due = memoryMinutes(memoryTimes(paper.settings), groupsOf(paper.rows));
  return due === paper.minutes ? [] : [`The test is set to ${many(paper.minutes, "minute")}, but its parts need ${due}. Open Settings and press Save settings: the portal then sets the right time.`];
}

/**
 * The questions a typed text makes, read with the rules of the paper's
 * test. Refuses a text that is too much for one call, and a text with
 * anything wrong in it: nothing is saved until every line is in order.
 */
function readTyped(paper: Opened, text: unknown): ParsedQuestion[] {
  const typed = typeof text === "string" ? text : "";
  // Before anything is read: the form never sends this much in one call.
  if (typed.length > HALL_TEXT_MAX || typedCount(paper.kind.shape, typed) > HALL_BATCH) throw new Refusal(TOO_MUCH);
  const read = paper.rules.parse(typed, paper.settings);
  if (read.problems.length > 0) throw new Refusal(PUT_RIGHT, read.problems.map((problem) => problem.message));
  if (read.questions.length === 0) throw new Refusal("There is nothing to save. Type at least one question.");
  if (read.questions.length > HALL_BATCH) throw new Refusal(TOO_MUCH);
  return read.questions;
}

/**
 * The answer a question is stored with. Where the portal can work it out
 * (Tests 2 and 4) it is worked out here. Where it is typed (Tests 1 and 3)
 * it is what the line says, or "" while it is not set. A test that is not
 * marked always holds "". Never null: "" is the one value no choice equals.
 */
function answerOf(paper: Opened, question: ParsedQuestion, nth: number): OptionValue | "" {
  if (!paper.rules.scored) return "";
  if (!paper.rules.computed) return question.typedAnswer ?? "";
  const key = paper.rules.key(question.stimulus, paper.settings);
  if (key === null) throw new Refusal(`The portal could not work out the answer of question ${nth} of what you sent, so nothing was saved. Check that line and save again.`);
  return key;
}

/** A parsed question as the row the database keeps. */
function rowOf(paper: Opened, question: ParsedQuestion, position: number, nth: number) {
  const tooLong =
    Buffer.byteLength(JSON.stringify(question.stimulus), "utf8") > STIMULUS_MAX_BYTES || question.promptEn.length > PROMPT_MAX || question.promptHi.length > PROMPT_MAX;
  if (tooLong) throw new Refusal(`Question ${nth} of what you sent is too long to store. Shorten it and save again.`);
  return {
    paper_id: paper.id,
    position,
    prompt_en: question.promptEn,
    prompt_hi: question.promptHi,
    options: question.options,
    answer: answerOf(paper, question, nth),
    image_url: question.imageUrl,
    stimulus: question.stimulus,
  };
}

/** Stores the questions after the last one the paper has. Answers their ids. */
async function storeQuestions(paper: Opened, questions: ParsedQuestion[]): Promise<string[]> {
  const start = paper.rows.reduce((last, row) => Math.max(last, row.position), -1) + 1;
  const rows = questions.map((question, i) => rowOf(paper, question, start + i, i + 1));
  const { data, error } = await questionStore().from("watch_questions").insert(rows).select("id");
  if (error) throw databaseSaid("The questions", error);
  if ((data?.length ?? 0) !== rows.length) throw new Refusal("The database stored only a part of the questions. Reload the page to see what is there.");
  return (data ?? []).map((row) => String(row.id));
}

/** Removes questions of this paper by id, a hundred to a request. Answers how many went. */
async function removeQuestions(paper: Opened, ids: string[]): Promise<number> {
  let gone = 0;
  for (let i = 0; i < ids.length; i += 100) {
    const { data, error } = await questionStore()
      .from("watch_questions")
      .delete()
      .eq("paper_id", paper.id)
      .in("id", ids.slice(i, i + 100))
      .select("id");
    if (error) throw databaseSaid("The removal", error);
    gone += data?.length ?? 0;
  }
  return gone;
}

/** Writes new values into one question of this paper. */
async function writeQuestion(paper: Opened, id: string, values: Record<string, unknown>): Promise<void> {
  const { data, error } = await questionStore().from("watch_questions").update(values).eq("id", id).eq("paper_id", paper.id).select("id");
  if (error) throw databaseSaid("The question", error);
  if (!data?.length) throw new Refusal(QUESTION_GONE);
}

/** A whole number typed into a form, or what is wrong with it. */
function wholeFrom(value: FormDataEntryValue | null, name: string, min: number, max: number): number {
  const text = String(value ?? "").trim();
  const n = Number(text);
  if (text === "" || !Number.isInteger(n) || n < min || n > max) throw new Refusal(`${name} must be a whole number from ${min} to ${max}.`);
  return n;
}

/** A number typed into a form; null when the box was left blank. */
function numberOrNull(value: FormDataEntryValue | null, name: string): number | null {
  const text = String(value ?? "").trim();
  if (!text) return null;
  const n = Number(text);
  if (!Number.isFinite(n)) throw new Refusal(`${name}: "${text.slice(0, 40)}" is not a number.`);
  return n;
}

/**
 * Makes a paper of an exam other than ALP: an empty draft of one of its five tests,
 * with that test's instruction text. Then the browser goes to its page.
 */
export async function createHallPaper(formData: FormData): Promise<never> {
  await requireEditor();
  let made: { slug: string } | null = null;
  let problem = "";
  // The tab the form stands on, to come back to when the paper cannot be made.
  const tab = otherExam(String(formData.get("exam") ?? ""))?.id ?? OTHER_EXAMS[0].id;
  try {
    if (!(await stationMasterReady())) throw new Refusal(NOT_READY);

    const kind = otherKind(String(formData.get("kind") ?? ""));
    const exam = otherExamOfKind(kind?.id);
    const test = otherTest(kind?.test);
    if (!kind || !exam || !test) throw new Refusal("Choose which test the paper is for.");

    const name = String(formData.get("display_name") ?? "").trim();
    if (!name) throw new Refusal("Give the paper a name, for example Intelligence Test 1.");
    if (name.length > NAME_MAX) throw new Refusal(`The name is too long. Keep it under ${NAME_MAX} characters.`);

    // A box left blank takes the usual time of that test.
    const blank = (field: string) => String(formData.get(field) ?? "").trim() === "";
    const instructionMin = blank("instruction_time_min") ? kind.starts.instructionMin : wholeFrom(formData.get("instruction_time_min"), "Minutes for reading the instructions", 1, 120);
    // The minutes of a Memory paper follow its parts. It has none yet: it starts with the time of one.
    const testMin =
      kind.shape === "memory" ? memoryMinutes(MEMORY_TIMES, 1) : blank("time_limit_min") ? kind.starts.testMin : wholeFrom(formData.get("time_limit_min"), "Minutes for the test", 1, 300);

    const row = {
      title: test.title,
      display_name: name,
      instruction_time_min: instructionMin,
      time_limit_min: testMin,
      category: kind.id,
      exam: exam.id,
      series: test.title,
      cells: [],
      example_cells: [],
      instructions: startingInstructions(kind.id),
      example_text: [],
      features: {},
      kind_settings: {
        practice: { skipInstructions: true, submitEarly: true },
        ...(kind.shape === "ordering" ? { table1: OFFICIAL_TABLE1 } : {}),
        ...(kind.shape === "memory" ? { memory: { ...MEMORY_TIMES } } : {}),
      },
      is_published: false,
    };

    // The web address comes from the name. When another paper has it already, a few characters are added.
    const supabase = await createClient();
    let slug = slugify(name);
    let { data, error } = await supabase.from("watch_papers").insert({ ...row, slug }).select("id, slug").single();
    if (error && (error.code === "23505" || /duplicate|already exists/i.test(error.message))) {
      slug = `${slugify(name).slice(0, 55)}-${suffix()}`;
      ({ data, error } = await supabase.from("watch_papers").insert({ ...row, slug }).select("id, slug").single());
    }
    if (error) throw databaseSaid("The new paper", error);
    if (!data) throw new Refusal(NO_CHANGE);

    made = { slug: String(data.slug) };
    paperChanged(made.slug);
    await logAction("Paper created", `${name} (${made.slug}), ${exam.short} ${test.title}`);
  } catch (error) {
    const answer = failed(error);
    problem = answer.message;
  }
  // Outside the try: a redirect travels as a throw and must not be caught.
  if (!made) redirect(`/admin/papers?exam=${encodeURIComponent(tab)}&error=${encodeURIComponent(problem)}`);
  redirect(`/admin/papers/${made.slug}?saved=${encodeURIComponent("Paper made. It starts with the instructions of this test. Add its questions below.")}`);
}

/**
 * The settings of a paper (block 1 of its page). The part about the result
 * and the T-score is read only for a test that is marked. Never `category`,
 * `exam` or `is_published`.
 */
export async function saveHallSettings(slug: string, _prev: SaveState | null, formData: FormData): Promise<SaveState> {
  await requireEditor();
  try {
    if (!(await stationMasterReady())) throw new Refusal(NOT_READY);
    const paper = await openHallPaper(slug);

    const name = String(formData.get("display_name") ?? "").trim();
    if (!name) throw new Refusal("The name of the paper cannot be blank.");
    if (name.length > NAME_MAX) throw new Refusal(`The name is too long. Keep it under ${NAME_MAX} characters.`);
    const instructionMin = wholeFrom(formData.get("instruction_time_min"), "Minutes for reading the instructions", 1, 120);
    // The Memory Test: the form gives the minutes of a screen, and the minutes of the test follow from them and the parts.
    const memory =
      paper.kind.shape === "memory"
        ? {
            studyMin: wholeFrom(formData.get("memory_study_min"), "Minutes of the Memory Screen", 1, MEMORY_MINUTES_MAX),
            answerMin: wholeFrom(formData.get("memory_answer_min"), "Minutes of the Test Screen", 1, MEMORY_MINUTES_MAX),
            gapMin: wholeFrom(formData.get("memory_gap_min"), "Minutes of the interval between two parts", 0, MEMORY_MINUTES_MAX),
          }
        : null;
    const testMin = memory ? memoryMinutes(memory, groupsOf(paper.rows)) : wholeFrom(formData.get("time_limit_min"), "Minutes for the test", 1, 300);
    if (testMin > 300) throw new Refusal(`With these minutes the test would run for ${testMin} minutes. The longest a test may run is 300.`);

    // Blank means no limit, as on every paper before limits existed.
    const attemptsText = String(formData.get("max_attempts") ?? "").trim();
    let maxAttempts: number | null = null;
    if (attemptsText) {
      const n = Number(attemptsText);
      if (!Number.isInteger(n) || n < 1 || n > 100) throw new Refusal("Attempts allowed must be a whole number from 1 to 100, or blank for no limit.");
      maxAttempts = n;
    }

    // Blank is 0, which is what every paper starts with.
    const orderText = String(formData.get("sort_order") ?? "").trim();
    const sortOrder = orderText ? Math.trunc(Number(orderText) || 0) : 0;
    if (Math.abs(sortOrder) > 1_000_000) throw new Refusal("The order in the list must be a number between -1000000 and 1000000.");

    // An unticked box sends nothing, so each tick is asked for by name.
    const values: Record<string, unknown> = {
      display_name: name,
      instruction_time_min: instructionMin,
      time_limit_min: testMin,
      max_attempts: maxAttempts,
      sort_order: sortOrder,
      mock_only: formData.get("mock_only") === "on",
      // Only the part about practice is replaced. Table 1 and anything else stored there stay as they are.
      kind_settings: {
        ...paper.rawSettings,
        practice: { skipInstructions: formData.get("practice_skip") === "on", submitEarly: formData.get("practice_submit") === "on" },
        ...(memory ? { memory } : {}),
      },
    };

    // A test that is not marked has no result to set up. Its form does not carry these boxes, and nothing of them is written.
    if (isScoredKind(paper.kind.id)) {
      const minAttemptsText = String(formData.get("stats_min_attempts") ?? "").trim();
      const minAttempts = minAttemptsText === "" ? 5 : Number(minAttemptsText);
      if (!Number.isInteger(minAttempts) || minAttempts < 1 || minAttempts > 100_000) {
        throw new Refusal("Students needed before the live figures are used: give a whole number from 1 to 100000.");
      }
      const cutOffMarks = numberOrNull(formData.get("cut_off_marks"), "Cut-off marks");
      if (cutOffMarks !== null && (!Number.isInteger(cutOffMarks) || cutOffMarks < 0)) throw new Refusal("Cut-off marks must be a whole number, 0 or more.");
      const spread = numberOrNull(formData.get("reference_sd"), "Reference spread");
      // A spread of zero would make every student exactly average, whatever the marks.
      if (spread !== null && spread <= 0) throw new Refusal("Reference spread must be greater than zero.");
      const comment = String(formData.get("expert_comment") ?? "").trim();
      if (comment.length > 2_000) throw new Refusal("The expert's comment is too long. Keep it under 2000 characters.");

      values.reference_mean = numberOrNull(formData.get("reference_mean"), "Reference mean");
      values.reference_sd = spread;
      values.stats_min_attempts = minAttempts;
      values.cut_off_marks = cutOffMarks;
      values.cut_off_tscore = numberOrNull(formData.get("cut_off_tscore"), "Cut-off T-score");
      values.expert_comment = comment || null;
      values.result_view = Object.fromEntries(RESULT_VIEW_LABELS.map((f) => [f.name, formData.get(`rv_${f.name}`) === "on"]));
    }

    const supabase = await createClient();
    const { data: updated, error } = await supabase.from("watch_papers").update(values).eq("id", paper.id).select("id");
    if (error) throw databaseSaid("The settings", error);
    if (!updated?.length) throw new Refusal(NO_CHANGE);

    await finish({ slug: paper.slug, name }, "Paper settings saved");
    return { ok: true, message: memory ? `Settings saved. The test runs for ${many(testMin, "minute")}.` : "Settings saved." };
  } catch (error) {
    const answer = failed(error);
    return { ok: false, message: answer.message };
  }
}

/**
 * Table 1 of an Information Ordering paper. The answer of every question
 * depends on it, so each one is worked out again with the new table. When
 * a question would be left without a right answer, nothing is changed and
 * the questions are named.
 */
export async function saveTable1(slug: string, table: unknown): Promise<HallOutcome> {
  await requireEditor();
  try {
    if (!(await stationMasterReady())) throw new Refusal(NOT_READY);
    const paper = await openHallPaper(slug);
    if (paper.kind.shape !== "ordering") throw new Refusal("Only the Information Ordering Test has a Table 1.");

    // The value as it came, before anything is made of it.
    const given = isTable1(table) ? table : null;
    if (!given || !BOXES.every((box) => given[box].every((n) => n >= -9 && n <= 9))) {
      throw new Refusal("Table 1 needs twelve whole numbers, each from -9 to 9. Check the boxes and save again.");
    }
    const table1: Table1 = { A: [given.A[0], given.A[1], given.A[2]], B: [given.B[0], given.B[1], given.B[2]], C: [given.C[0], given.C[1], given.C[2]], D: [given.D[0], given.D[1], given.D[2]] };
    const next: KindSettings = { ...paper.settings, table1 };

    // A damaged question has no answer to lose. "Check this paper" speaks of it.
    const keys: { id: string; key: OptionValue; was: OptionValue | "" }[] = [];
    const left: string[] = [];
    paper.rows.forEach((row, i) => {
      if (!row.stimulus) return;
      const key = paper.rules.key(row.stimulus, next);
      if (key !== null) {
        keys.push({ id: row.id, key, was: row.answer });
        return;
      }
      // Why, in the words the form uses for a typed line: the question is read again as its own line under the new table.
      const why = paper.rules.parse(paper.rules.line(storedLine(row)) ?? "", next).problems[0]?.message;
      left.push(`Question ${i + 1}: ${why ? why.replace(/^Line \d+: /, "") : "it would have no right answer."}`);
    });
    if (left.length > 0) {
      throw new Refusal(
        `Nothing was changed. With this table ${left.length === 1 ? "one question" : `${left.length} questions`} would have no right answer. Change the table, or change or delete ${left.length === 1 ? "that question" : "those questions"} first.`,
        left,
      );
    }

    const supabase = await createClient();
    const { data: updated, error } = await supabase
      .from("watch_papers")
      .update({ kind_settings: { ...paper.rawSettings, table1 } })
      .eq("id", paper.id)
      .select("id");
    if (error) throw databaseSaid("Table 1", error);
    if (!updated?.length) throw new Refusal(NO_CHANGE);

    const changed = keys.filter((k) => k.key !== k.was);
    try {
      for (const k of changed) await writeQuestion(paper, k.id, { answer: k.key });
    } catch (error) {
      console.error("hall-actions: answers after Table 1:", error);
      throw new Refusal("Table 1 was saved, but the answers of some questions could not be worked out again. Press Save Table 1 once more.");
    }

    await finish(paper, "Table 1 saved", `${many(keys.length, "answer")} worked out again, ${changed.length} changed`);
    return {
      ok: true,
      message:
        keys.length === 0
          ? "Table 1 saved."
          : `Table 1 saved. The ${keys.length === 1 ? "answer of the one question was" : `answers of all ${keys.length} questions were`} worked out again: ${changed.length === 0 ? "none changed" : `${changed.length} changed`}.`,
    };
  } catch (error) {
    return failed(error);
  }
}

/**
 * Adds questions after the last one. The text is the form's: typed lines
 * for Tests 2, 4 and 5, a map with its routes for Test 3, and for Test 1
 * one line a picture, written by the form after the pictures are uploaded.
 * At most 50 questions a call; the form sends a longer paste in pieces.
 */
export async function addHallQuestions(slug: string, payload: { text: string }): Promise<HallOutcome> {
  await requireEditor();
  try {
    if (!(await stationMasterReady())) throw new Refusal(NOT_READY);
    const paper = await openHallPaper(slug);
    const questions = readTyped(paper, payload?.text);

    // A new map takes a number no map of the paper has: two maps with one number would be shown as one.
    const taken = new Set(paper.rows.map(mapOf));
    const twice = questions.map((q) => groupOf(q.stimulus)).find((group) => group !== null && taken.has(group));
    if (twice !== undefined && twice !== null) {
      const word = groupWord(paper);
      throw new Refusal(`${word} ${twice} is already on this paper. Reload the page and add the ${word.toLowerCase()} again: it will get the next free number.`);
    }

    const ids = await storeQuestions(paper, questions);
    const minutes = await syncMemoryMinutes(paper.slug);
    await finish(paper, "Questions added", many(ids.length, "question"));
    return { ok: true, message: `${many(ids.length, "question")} saved.${minutesNote(minutes)}`, ids };
  } catch (error) {
    return failed(error);
  }
}

/**
 * Puts a set of questions in place of the saved ones ("Edit all"). The new
 * ones are stored first; only when they are in are the old ones removed, so
 * a save that fails half way loses nothing. A long set comes in several
 * calls: the last one names the old questions to remove.
 */
export async function replaceHallQuestions(slug: string, payload: { text: string; remove?: string[] }): Promise<HallOutcome> {
  await requireEditor();
  try {
    if (!(await stationMasterReady())) throw new Refusal(NOT_READY);
    const paper = await openHallPaper(slug);
    if (paper.kind.shape === "strip") throw new Refusal("The questions of this test are pictures. Add, replace or delete them one by one in the list.");
    const last = Array.isArray(payload?.remove);
    const old = last ? (payload.remove as unknown[]).filter(isId) : [];
    if (old.length > 5_000) throw new Refusal(TOO_MUCH);

    const questions = readTyped(paper, payload?.text);
    const ids = await storeQuestions(paper, questions);

    let removed = 0;
    if (old.length > 0) {
      try {
        // Never one of the questions this call has just stored.
        removed = await removeQuestions(
          paper,
          old.filter((id) => !ids.includes(id)),
        );
      } catch (error) {
        console.error("hall-actions: old questions after a replace:", error);
        await finish(paper, "Questions replaced in part", `${many(ids.length, "question")} added, the old ones not removed`);
        throw new Refusal("The new questions were saved, but the old ones could not be removed. Reload the page and delete the old ones in the list.");
      }
    }

    const minutes = await syncMemoryMinutes(paper.slug);
    await finish(paper, last ? "Questions replaced" : "Questions added", `${many(ids.length, "question")} saved${last ? `, ${removed} removed` : ""}`);
    return { ok: true, message: `${many(ids.length, "question")} saved.${last ? minutesNote(minutes) : ""}`, ids };
  } catch (error) {
    return failed(error);
  }
}

/**
 * Changes one question: its line is read again with the rules of its test,
 * and its answer is worked out again or taken from the line, as for a new
 * question. For a route the line is the route alone; its map stays.
 */
export async function updateHallQuestion(slug: string, id: string, line: string): Promise<HallOutcome> {
  await requireEditor();
  try {
    if (!(await stationMasterReady())) throw new Refusal(NOT_READY);
    const paper = await openHallPaper(slug);
    if (!isId(id)) throw new Refusal(NOT_A_QUESTION);
    const at = paper.rows.findIndex((row) => row.id === id);
    if (at < 0) throw new Refusal(QUESTION_GONE);
    const row = paper.rows[at];

    const typed = typeof line === "string" ? line.replace(/[\r\n]+/g, " ").trim() : "";
    if (typed.length > HALL_TEXT_MAX) throw new Refusal(TOO_MUCH);
    if (typed === "") throw new Refusal("The line is empty. Type the question, or use Delete to remove it.");

    // A route is read under the line of its own map: the same picture and the same number of houses.
    // A question about a grid of dots likewise, under the line of its own grid, and a station of
    // the Memory Test under the line of its own part: the same two pictures and the same letters.
    let text = typed;
    const grouped = paper.kind.shape === "route" || paper.kind.shape === "dots" || paper.kind.shape === "memory";
    if (grouped) {
      const group = mapOf(row);
      if (group === null) throw new Refusal("The data of this question is damaged, so it cannot be changed. Delete it and add it again.");
      const header =
        paper.kind.shape === "route"
          ? mapHeader(group, row.imageUrl, row.options.length)
          : paper.kind.shape === "dots"
            ? gridHeader(group, row.imageUrl)
            : partHeader(group, row.stimulus?.t === "memory" ? row.stimulus.study || null : null, row.imageUrl, row.options.length);
      text = `${header}\n${typed}`;
    }
    const read = paper.rules.parse(text, paper.settings);
    if (read.problems.length > 0) throw new Refusal(PUT_RIGHT, read.problems.map((problem) => withoutLine(problem.message)));
    if (read.questions.length !== 1) throw new Refusal("Type one question, on one line.");
    const values = rowOf(paper, read.questions[0], row.position, at + 1);

    // A change must not bring a new fault into its map or grid (the same route, or the same size of group, asked twice).
    if (grouped) {
      const whole = paper.kind.shape === "route" ? checkMaps : paper.kind.shape === "dots" ? checkGrids : checkParts;
      const before = paper.rows.map(asStored);
      const after = before.map((stored, i) => (i === at ? { ...stored, options: values.options, answer: values.answer, imageUrl: values.image_url, stimulus: values.stimulus, promptEn: values.prompt_en } : stored));
      const known = new Set(whole(before));
      const fresh = whole(after).filter((message) => !known.has(message));
      if (fresh.length > 0) throw new Refusal(PUT_RIGHT, fresh);
    }

    const { paper_id: _paper, position: _position, ...changes } = values;
    await writeQuestion(paper, row.id, changes);
    await finish(paper, "Question changed", `question ${at + 1}`);
    return { ok: true, message: "Question saved." };
  } catch (error) {
    return failed(error);
  }
}

/**
 * Sets typed answers: the whole key in one text ("3 1 5 2 4"), or the
 * answer of one question. Only where the answer is typed (Tests 1 and 3).
 */
export async function setHallAnswers(slug: string, keys: { text: string } | { id: string; answer: string | number }): Promise<HallOutcome> {
  await requireEditor();
  try {
    if (!(await stationMasterReady())) throw new Refusal(NOT_READY);
    const paper = await openHallPaper(slug);
    if (!paper.rules.scored) throw new Refusal("This test has no right answers.");
    if (paper.rules.computed) throw new Refusal("The portal works out this answer itself.");

    // Read as loose data: it comes from a browser.
    const asked: Record<string, unknown> = isRecord(keys) ? keys : {};
    if (typeof asked.id === "string") {
      const id = asked.id;
      if (!isId(id)) throw new Refusal(NOT_A_QUESTION);
      const at = paper.rows.findIndex((row) => row.id === id);
      if (at < 0) throw new Refusal(QUESTION_GONE);
      const row = paper.rows[at];
      const typed = String(asked.answer ?? "").trim();
      // An empty answer takes the answer away again: "not set".
      const answer = typed === "" ? "" : row.options.find((option) => String(option).toUpperCase() === typed.toUpperCase());
      if (answer === undefined) {
        throw new Refusal(row.options.length > 0 ? `Answer ${typed.slice(0, 20)} is not one of the choices ${row.options[0]} to ${row.options[row.options.length - 1]}.` : "This question has no choices to pick from. Delete it and add it again.");
      }
      await writeQuestion(paper, row.id, { answer });
      await finish(paper, answer === "" ? "Answer taken away" : "Answer set", `question ${at + 1}`);
      return { ok: true, message: answer === "" ? `Question ${at + 1} has no answer now.` : `Answer ${answer} saved for question ${at + 1}.` };
    }

    const text = typeof asked.text === "string" ? asked.text : "";
    if (text.length > HALL_TEXT_MAX) throw new Refusal(TOO_MUCH);
    if (text.trim() === "") throw new Refusal("The key is empty. Type the right choice of every question in order, for example 3 1 5 2 4.");
    if (paper.rows.length === 0) throw new Refusal("This paper has no questions yet. Add the questions first, then the key.");
    const read = readKey(text, paper.rows);
    if (read.problems.length > 0) throw new Refusal(PUT_RIGHT, read.problems.map((problem) => problem.message));
    for (let i = 0; i < paper.rows.length; i++) {
      if (paper.rows[i].answer !== read.answers[i]) await writeQuestion(paper, paper.rows[i].id, { answer: read.answers[i] });
    }
    await finish(paper, "Answer key saved", many(paper.rows.length, "question"));
    return { ok: true, message: `The key is saved for ${paper.rows.length === 1 ? "the one question" : `all ${paper.rows.length} questions`}.` };
  } catch (error) {
    return failed(error);
  }
}

/**
 * Moves a question one place up or down. On a Spatial Scanning paper a
 * route moves inside its map only: the screen shows a map with all of its
 * questions, so they must stand together.
 */
export async function moveHallQuestion(slug: string, id: string, direction: "up" | "down"): Promise<HallOutcome> {
  await requireEditor();
  try {
    if (!(await stationMasterReady())) throw new Refusal(NOT_READY);
    const paper = await openHallPaper(slug);
    if (!isId(id)) throw new Refusal(NOT_A_QUESTION);
    const at = paper.rows.findIndex((row) => row.id === id);
    if (at < 0) throw new Refusal(QUESTION_GONE);
    const up = direction === "up";
    const to = up ? at - 1 : at + 1;
    if (to < 0 || to >= paper.rows.length) throw new Refusal(up ? "This question is already the first." : "This question is already the last.");
    if (paper.rules.paging === "group" && mapOf(paper.rows[at]) !== mapOf(paper.rows[to])) {
      const word = groupWord(paper).toLowerCase();
      throw new Refusal(`This is the ${up ? "first" : "last"} ${paper.kind.shape === "route" ? "route" : "question"} of its ${word}. To change the order of the ${word}s, use Edit all.`);
    }

    // The two questions change places. The places themselves are kept when
    // they are all different; a paper whose places repeat is numbered afresh.
    const order = [...paper.rows];
    [order[at], order[to]] = [order[to], order[at]];
    const places = paper.rows.map((row) => row.position);
    const distinct = places.every((place, i) => i === 0 || place > places[i - 1]);
    for (let i = 0; i < order.length; i++) {
      const place = distinct ? places[i] : i;
      if (order[i].position !== place) await writeQuestion(paper, order[i].id, { position: place });
    }
    await finish(paper, "Question moved", `question ${at + 1} ${up ? "up" : "down"}`);
    return { ok: true, message: `Question ${at + 1} is now question ${to + 1}.` };
  } catch (error) {
    return failed(error);
  }
}

/** Deletes one question, or several at once (every route of a map; the rows of a save that stopped half way). */
export async function deleteHallQuestion(slug: string, ids: string | string[]): Promise<HallOutcome> {
  await requireEditor();
  try {
    if (!(await stationMasterReady())) throw new Refusal(NOT_READY);
    const paper = await openHallPaper(slug);
    const asked = (Array.isArray(ids) ? ids : [ids]).filter(isId);
    if (asked.length === 0) throw new Refusal(NOT_A_QUESTION);
    if (asked.length > 5_000) throw new Refusal(TOO_MUCH);
    const gone = await removeQuestions(paper, asked);
    if (gone === 0) throw new Refusal(QUESTION_GONE);
    // A Memory paper that lost a whole part runs shorter.
    const minutes = paper.kind.shape === "memory" ? await syncMemoryMinutes(paper.slug) : null;
    await finish(paper, gone === 1 ? "Question deleted" : "Questions deleted", many(gone, "question"));
    return { ok: true, message: `${many(gone, "question")} deleted.${minutes !== null && minutes !== paper.minutes ? minutesNote(minutes) : ""}` };
  } catch (error) {
    return failed(error);
  }
}

/**
 * Puts another picture on a question. A map of the Spatial Scanning Test
 * is one picture for all of its questions, so there every question of the
 * map gets the new picture.
 */
export async function replaceHallPicture(slug: string, id: string, url: string, which: "test" | "study" = "test"): Promise<HallOutcome> {
  await requireEditor();
  try {
    if (!(await stationMasterReady())) throw new Refusal(NOT_READY);
    const paper = await openHallPaper(slug);
    if (paper.kind.shape !== "strip" && paper.kind.shape !== "route" && paper.kind.shape !== "dots" && paper.kind.shape !== "memory") throw new Refusal("The questions of this test have no pictures.");
    if (!isId(id)) throw new Refusal(NOT_A_QUESTION);
    const at = paper.rows.findIndex((row) => row.id === id);
    if (at < 0) throw new Refusal(QUESTION_GONE);
    const link = typeof url === "string" ? url.trim() : "";
    if (!isPictureAddress(link)) throw new Refusal("That is not the address of a picture. Upload the picture again.");

    const group = mapOf(paper.rows[at]);
    const targets = paper.rules.paging === "group" && group !== null ? paper.rows.filter((row) => mapOf(row) === group) : [paper.rows[at]];

    // The Memory Test: a part has two pictures. The one the student memorises is kept in the question's own data, and
    // the two must not be the same picture: the Test Screen is the map without the names.
    if (paper.kind.shape === "memory") {
      const study = which === "study";
      const part = [...new Set(paper.rows.flatMap((row) => mapOf(row) ?? []))].indexOf(group ?? -1) + 1;
      const other = targets.map((row) => (study ? row.imageUrl : row.stimulus?.t === "memory" ? row.stimulus.study : null));
      if (other.includes(link)) throw new Refusal("That is the other picture of this part. The Memory Screen shows the names of the stations; the Test Screen shows letters in their place.");
      for (const row of targets) {
        if (!study) await writeQuestion(paper, row.id, { image_url: link });
        else if (row.stimulus?.t === "memory") await writeQuestion(paper, row.id, { stimulus: { ...row.stimulus, study: link } });
      }
      const name = `${study ? "Memory Screen" : "Test Screen"} picture of Part ${part}`;
      await finish(paper, "Picture replaced", name);
      return { ok: true, message: `The ${name} is replaced on ${targets.length === 1 ? "its one question" : `all ${targets.length} of its questions`}.` };
    }

    for (const row of targets) await writeQuestion(paper, row.id, { image_url: link });
    const what = group !== null ? `${groupWord(paper)} ${group}` : `question ${at + 1}`;
    await finish(paper, "Picture replaced", what);
    return { ok: true, message: group !== null ? `The picture of ${groupWord(paper)} ${group} is replaced on ${targets.length === 1 ? "its one question" : `all ${targets.length} of its questions`}.` : `The picture of question ${at + 1} is replaced.` };
  } catch (error) {
    return failed(error);
  }
}

/**
 * "consisting of 2 questions" on a paper of 12: a number typed into the
 * instructions that no longer fits the paper. The starting text of a test
 * holds marks ({questions}, {minutes}) that follow the paper, so this is
 * only ever about words the owner typed himself. A warning, not a fault:
 * the number may mean something else.
 */
function staleNumbers(blocks: readonly InstructionBlock[], counts: { questions: number; minutes: number }): string[] {
  const out: string[] = [];
  blocks.forEach((block, i) => {
    const text = `${block?.en ?? ""}\n${block?.hi ?? ""}`;
    const where = `Instructions, line ${i + 1}: `;
    const asked = [...text.matchAll(/(\d+)\s*(?:questions?\b|प्रश्न)/gi)].map((found) => Number(found[1])).find((n) => n !== counts.questions);
    if (asked !== undefined && counts.questions > 0) {
      out.push(`${where}it speaks of ${many(asked, "question")}, but this paper has ${counts.questions}. If the number means the whole paper, change it, or write {questions} in its place and the portal fills in the right number.`);
    }
    const timed = [...text.matchAll(/(\d+)\s*(?:minutes?\b|मिनट)/gi)].map((found) => Number(found[1])).find((n) => n !== counts.minutes);
    if (timed !== undefined) {
      out.push(`${where}it speaks of ${many(timed, "minute")}, but the test runs for ${many(counts.minutes, "minute")}. If the number means the time of the test, change it, or write {minutes} in its place and the portal fills in the right number.`);
    }
  });
  return out;
}

/**
 * "Check this paper": every stored question against the rules of its test
 * (which also compare each answer the portal can work out with the stored
 * one), then what is worth a look in the instructions. It changes nothing,
 * so it writes no line into the activity log.
 */
export async function checkHallPaper(slug: string): Promise<HallCheck> {
  await requireEditor();
  try {
    if (!(await stationMasterReady())) throw new Refusal(NOT_READY);
    const paper = await openHallPaper(slug);
    const count = paper.rows.length;

    const problems = [...checkQuestions(paper.kind.shape, paper.rows.map(asStored), paper.settings), ...clockProblems(paper)];
    if (count === 0) problems.unshift("This paper has no questions yet. Add at least one.");
    const warnings = [
      ...(paper.kind.shape === "dots" ? gridNotes(paper.rows.map(asStored)) : []),
      ...(paper.kind.shape === "memory" ? partNotes(paper.rows.map(asStored)) : []),
      ...staleNumbers(paper.instructions, { questions: count, minutes: paper.minutes }),
      ...insertWarnings(paper.instructions, paper.kind.shape, paper.settings),
    ];

    if (problems.length > 0) return { ok: false, message: "This paper is not in order yet. Put these right:", list: problems, count, warnings };
    return { ok: true, message: count === 1 ? "The one question is in order." : `All ${count} questions are in order.`, count, warnings };
  } catch (error) {
    return { ...failed(error), count: 0, warnings: [] };
  }
}

/**
 * The Published switch.
 *
 * Turning it on runs the check of the paper first and refuses, with the
 * list, when anything is not in order: a student must never be handed a
 * paper with a question that cannot be drawn or marked. Turning it off
 * always works. Publishing puts the paper on no list by itself: a student
 * reaches it through the test series, and the answer says so while the
 * student pages still work the old way.
 */
export async function publishHallPaper(slug: string, on: boolean): Promise<HallPublished> {
  await requireEditor();
  try {
    if (!(await stationMasterReady())) throw new Refusal(NOT_READY);
    const paper = await openHallPaper(slug);
    const publish = on === true;

    if (publish) {
      const problems = [...checkQuestions(paper.kind.shape, paper.rows.map(asStored), paper.settings), ...clockProblems(paper)];
      if (paper.rows.length === 0) problems.unshift("This paper has no questions yet. Add at least one.");
      if (problems.length > 0) throw new Refusal("Not published. Put these right first:", problems);
    }

    const supabase = await createClient();
    const { data: changed, error } = await supabase.from("watch_papers").update({ is_published: publish }).eq("id", paper.id).select("id");
    if (error) throw databaseSaid("The change", error);
    if (!changed?.length) throw new Refusal(NO_CHANGE);

    await finish(paper, publish ? `${paper.exam.short} paper published` : `${paper.exam.short} paper taken back to draft`);
    revalidatePath("/admin/papers");
    if (!publish) return { ok: true, message: "This paper is a draft again. Students can no longer open it; the results already recorded are kept." };
    const oldWay = !(await seriesSettings()).students;
    return { ok: true, message: "Published.", ...(oldWay ? { note: oldWayNote(paper.exam.short) } : {}) };
  } catch (error) {
    return failed(error);
  }
}

/**
 * Deletes such a paper, with its questions and its results (the
 * database removes those with the paper). For the admin only, as for an
 * ALP paper. It lands on the tab of the paper's exam.
 */
export async function deleteHallPaper(slug: string): Promise<never> {
  await requireAdmin();
  let gone = "";
  let tab = "";
  let problem = "";
  try {
    if (!(await stationMasterReady())) throw new Refusal(NOT_READY);
    const paper = await openHallPaper(slug);
    tab = paper.exam.id;
    const supabase = await createClient();
    const { data: removed, error } = await supabase.from("watch_papers").delete().eq("id", paper.id).select("id");
    if (error) throw databaseSaid("The deletion", error);
    if (!removed?.length) throw new Refusal(NO_CHANGE);
    paperChanged(paper.slug);
    revalidatePath("/admin/papers");
    await logAction("Paper deleted", `${paper.name} (${paper.slug}), with its questions and results`);
    gone = paper.name;
  } catch (error) {
    problem = failed(error).message;
  }
  // Outside the try: a redirect travels as a throw and must not be caught.
  if (problem) redirect(`/admin/papers/${encodeURIComponent(String(slug ?? ""))}?error=${encodeURIComponent(problem)}`);
  redirect(`/admin/papers?exam=${encodeURIComponent(tab)}&saved=${encodeURIComponent(`Deleted: ${gone}, with its questions and results`)}`);
}

/**
 * A copy of the paper as a new draft: every setting, the instructions and
 * every question with all it holds (what it shows, its answer, its
 * scoring). ALP's own copy action leaves those columns out, so it is not
 * used for a paper of another exam.
 */
export async function duplicateHallPaper(slug: string, formData: FormData): Promise<never> {
  await requireEditor();
  let copied: { slug: string } | null = null;
  let problem = "";
  try {
    if (!(await stationMasterReady())) throw new Refusal(NOT_READY);
    const paper = await openHallPaper(slug);

    const supabase = await createClient();
    const { data: source, error: readError } = await supabase.from("watch_papers").select("*").eq("id", paper.id).maybeSingle();
    if (readError) throw databaseSaid("The copy", readError);
    if (!source) throw new Refusal(GONE);

    // Everything but the row's own identity. The copy is a draft whatever the paper is.
    const { id: _id, slug: _slug, created_at: _created, updated_at: _updated, is_published: _published, display_name: _name, ...rest } = source as Record<string, unknown>;
    const name = String(formData?.get?.("display_name") ?? "").trim() || `${paper.name} (copy)`;
    if (name.length > NAME_MAX) throw new Refusal(`The name is too long. Keep it under ${NAME_MAX} characters.`);
    const newSlug = `${slugify(name).slice(0, 55)}-${suffix()}`;

    const { data: copy, error: insertError } = await supabase
      .from("watch_papers")
      .insert({ ...rest, slug: newSlug, display_name: name, is_published: false })
      .select("id, slug")
      .single();
    if (insertError) throw databaseSaid("The copy", insertError);
    if (!copy) throw new Refusal(NO_CHANGE);

    const { data: questions, error: questionsError } = await questionStore()
      .from("watch_questions")
      .select("position, prompt_en, prompt_hi, options, answer, working_en, working_hi, topic, image_url, option_images, prompt_image, stimulus, scoring")
      .eq("paper_id", paper.id)
      .order("position");
    let copyError = questionsError;
    if (!copyError && questions?.length) {
      ({ error: copyError } = await questionStore()
        .from("watch_questions")
        .insert(questions.map((q) => ({ ...q, paper_id: copy.id }))));
    }
    // A copy without its questions looks whole in the list and is empty when opened: better no copy at all.
    if (copyError) {
      await supabase.from("watch_papers").delete().eq("id", copy.id);
      throw databaseSaid("The copy", copyError);
    }

    copied = { slug: String(copy.slug) };
    paperChanged(copied.slug);
    await logAction("Paper copied", `${paper.name} (${paper.slug}) to ${name} (${copied.slug}), with ${many(questions?.length ?? 0, "question")}`);
  } catch (error) {
    const answer = failed(error);
    problem = answer.message;
  }
  // Outside the try: a redirect travels as a throw and must not be caught.
  if (!copied) redirect(`/admin/papers/${encodeURIComponent(String(slug ?? ""))}?error=${encodeURIComponent(problem)}`);
  redirect(`/admin/papers/${copied.slug}?saved=${encodeURIComponent("This is the copy. It is a draft with the same questions and answers.")}`);
}
