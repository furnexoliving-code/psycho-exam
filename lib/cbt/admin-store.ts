import { createAdminClient } from "@/lib/supabase/admin";
import { cbtChanged } from "./cache";
import { QUESTION_COLUMNS, TEST_COLUMNS, toDraft, toTest, type QuestionRow, type TestRow } from "./rows";
import { MAX_QUESTIONS } from "./rules";
import { buildSnapshot, four } from "./snapshot";
import type { CbtQuestionDraft, CbtQuestionInput, CbtTest } from "./types";

/**
 * What the panel reads and writes of the CBT tests.
 *
 * Everything here uses the server's own key, which no policy stops, so it
 * is only ever called from server code that has already checked who is
 * asking: the panel's pages and actions, after requireEditor.
 *
 * A student never reads through this file. What students get is the paper
 * frozen by publishTest below, so nothing typed in the panel reaches them
 * until the test is published again. The details of a test (its title,
 * time and marking) are not frozen: those are read off the row itself.
 */

/** What a database without the CBT tables answers with, in words the panel can show. */
export const SETUP_MESSAGE = "Run supabase/cbt.sql in the Supabase SQL editor first";

interface Failure {
  message: string;
  code?: string;
}

/**
 * A failed read or write, as an error fit to show. A table the database
 * does not know means the SQL file has not been run there yet, which no
 * one could tell from "relation does not exist".
 */
function fail(error: Failure): Error {
  const noTable = error.code === "PGRST205" || error.code === "42P01" || /schema cache|does not exist/i.test(error.message);
  return new Error(noTable ? SETUP_MESSAGE : error.message);
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** True for the shape every id here has. Anything else is asked of the database as an id and refused with an error no one can read. */
export function isId(value: string): boolean {
  return UUID.test(value);
}

/** What the details form of a test holds. Its address is set once, when it is made. */
export type CbtTestDetails = Pick<
  CbtTest,
  "titleEn" | "titleHi" | "group" | "noteEn" | "noteHi" | "durationMin" | "marksRight" | "negNum" | "negDen" | "sections" | "access" | "sort"
>;

function detailColumns(d: CbtTestDetails) {
  return {
    title_en: d.titleEn,
    title_hi: d.titleHi,
    group_label: d.group,
    note_en: d.noteEn,
    note_hi: d.noteHi,
    duration_min: d.durationMin,
    marks_right: d.marksRight,
    neg_num: d.negNum,
    neg_den: d.negDen,
    sections: d.sections,
    access: d.access,
    sort: d.sort,
  };
}

function questionColumns(q: CbtQuestionInput) {
  return {
    section: q.section,
    q_en: q.qEn,
    q_hi: q.qHi,
    options_en: four(q.optionsEn),
    options_hi: four(q.optionsHi),
    answer: q.answer,
    explain_en: q.explainEn,
    explain_hi: q.explainHi,
    image_url: q.image,
  };
}

export interface CbtAdminListItem {
  test: CbtTest;
  /** Questions in the draft, whether or not they have been published. */
  draftCount: number;
  /** Attempts handed in, by every student together. */
  finished: number;
}

/** Every test, published or not, with how many questions its draft holds and how many attempts were finished. */
export async function listTestsForAdmin(): Promise<CbtAdminListItem[]> {
  const supabase = createAdminClient();
  const { data, error } = await supabase.from("cbt_tests").select(TEST_COLUMNS).order("sort").order("created_at");
  if (error) throw fail(error);
  const tests = (data as unknown as TestRow[]).map(toTest);

  // Counted by the database, two small requests a test: reading the rows
  // to count them would pull every attempt of every student to this page.
  return Promise.all(
    tests.map(async (test) => {
      const [drafts, finished] = await Promise.all([
        supabase.from("cbt_questions").select("id", { count: "exact", head: true }).eq("test_id", test.id),
        supabase.from("cbt_attempts").select("id", { count: "exact", head: true }).eq("test_id", test.id).not("submitted_at", "is", null),
      ]);
      return { test, draftCount: drafts.count ?? 0, finished: finished.count ?? 0 };
    }),
  );
}

/** One test as its row stands, without its questions: what an action needs to check a question against. */
export async function loadTestDetails(id: string): Promise<CbtTest | null> {
  if (!isId(id)) return null;
  const { data, error } = await createAdminClient().from("cbt_tests").select(TEST_COLUMNS).eq("id", id).maybeSingle();
  if (error) throw fail(error);
  return data ? toTest(data as unknown as TestRow) : null;
}

export interface CbtAdminTest {
  test: CbtTest;
  /** The questions as the panel holds them, in order. */
  drafts: CbtQuestionDraft[];
  /** True when the questions here are not the ones students have. Never true of a test that is not published. */
  unpublishedChanges: boolean;
}

/** One test with its draft questions, for the editor. Null when there is no such test. */
export async function loadTestForAdmin(id: string): Promise<CbtAdminTest | null> {
  if (!isId(id)) return null;
  const supabase = createAdminClient();
  const [testRead, questionRead] = await Promise.all([
    supabase.from("cbt_tests").select(`${TEST_COLUMNS}, paper, answer_key`).eq("id", id).maybeSingle(),
    supabase.from("cbt_questions").select(QUESTION_COLUMNS).eq("test_id", id).order("position").order("created_at").order("id"),
  ]);
  if (testRead.error) throw fail(testRead.error);
  if (questionRead.error) throw fail(questionRead.error);
  if (!testRead.data) return null;

  const row = testRead.data as unknown as TestRow & { paper: unknown; answer_key: unknown };
  const test = toTest(row);
  const drafts = ((questionRead.data ?? []) as unknown as QuestionRow[]).map(toDraft);

  // Measured against the frozen paper itself, not against dates: an edit
  // taken back again is not a change, and a question deleted is one.
  const now = buildSnapshot(drafts, test.sections);
  const unpublishedChanges = test.isPublished && !(sameData(now.paper, row.paper) && sameData(now.key, row.answer_key));
  return { test, drafts, unpublishedChanges };
}

/**
 * True when two values hold the same data. The database hands a stored
 * block back with its keys in an order of its own, so the two cannot be
 * compared as text.
 */
function sameData(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (typeof a !== "object" || typeof b !== "object" || a === null || b === null) return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const keys = Object.keys(a);
  if (keys.length !== Object.keys(b).length) return false;
  return keys.every((k) => sameData((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k]));
}

/** Makes a test, as a draft with no questions, and hands back its id. */
export async function createTest(slug: string, details: CbtTestDetails): Promise<string> {
  const { data, error } = await createAdminClient()
    .from("cbt_tests")
    .insert({ slug, ...detailColumns(details) })
    .select("id")
    .single();
  if (error) {
    // Asked before the missing-table check: this message names the table too.
    if (/duplicate|unique/i.test(error.message)) throw new Error(`A test with the web address "${slug}" already exists. Give this one another address.`);
    throw fail(error);
  }
  return (data as { id: string }).id;
}

/**
 * Saves the details of a test. Students read these off the row, so a
 * published test shows them at once, with no publishing: the shared cache
 * is cleared here for that.
 */
export async function saveTest(id: string, details: CbtTestDetails): Promise<void> {
  const { data, error } = await createAdminClient()
    .from("cbt_tests")
    .update({ ...detailColumns(details), updated_at: new Date().toISOString() })
    .eq("id", id)
    .select("id");
  if (error) throw fail(error);
  if (!data?.length) throw new Error("That test no longer exists");
  cbtChanged();
}

/** A sheet of questions goes in a hundred rows at a time: one request of two hundred long questions is more than a request should carry. */
const BATCH = 100;

/**
 * Adds questions after the ones a test has, or in their place. All of
 * them or none: when one batch fails, what went in before it is taken out
 * again, so pressing the button a second time cannot double the sheet.
 * In place of the old ones, the old ones go last, once every new question
 * is safely in. Hands back how many were added.
 */
export async function addQuestions(testId: string, inputs: CbtQuestionInput[], mode: "append" | "replace"): Promise<number> {
  if (inputs.length === 0) throw new Error("There are no questions to add");
  const supabase = createAdminClient();
  const { data, error } = await supabase.from("cbt_questions").select("position").eq("test_id", testId);
  if (error) throw fail(error);
  const positions = (data as { position: number }[]).map((r) => r.position);

  // New questions get new ids. A sheet already handed in, or being filled
  // in right now, is keyed by the old ids, so replacing the questions
  // would turn those students' answers into blanks.
  if (mode === "replace") {
    const sat = await supabase.from("cbt_attempts").select("id", { count: "exact", head: true }).eq("test_id", testId);
    if (sat.error) throw fail(sat.error);
    if ((sat.count ?? 0) > 0) {
      throw new Error("Students have already taken this test, so its questions cannot be replaced. Make a new test for the new sheet, or edit the questions one by one.");
    }
  }

  const kept = mode === "replace" ? 0 : positions.length;
  if (kept + inputs.length > MAX_QUESTIONS) {
    throw new Error(
      mode === "replace"
        ? `A test may hold at most ${MAX_QUESTIONS} questions; these are ${inputs.length}.`
        : `A test may hold at most ${MAX_QUESTIONS} questions. This one has ${kept}, so ${MAX_QUESTIONS - kept} more would fit, and these are ${inputs.length}.`,
    );
  }

  // The order of the questions is the order of their positions, and the
  // numbers a setter sees are counted off that order, so the positions
  // themselves may start anywhere: new ones simply go after the last.
  const last = positions.length > 0 ? Math.max(...positions) : 0;
  const rows = inputs.map((q, i) => ({ test_id: testId, position: last + 1 + i, ...questionColumns(q) }));
  for (let from = 0; from < rows.length; from += BATCH) {
    const { error: failed } = await supabase.from("cbt_questions").insert(rows.slice(from, from + BATCH));
    if (failed) {
      await supabase.from("cbt_questions").delete().eq("test_id", testId).gt("position", last);
      throw fail(failed);
    }
  }

  if (mode === "replace" && positions.length > 0) {
    const { error: failed } = await supabase.from("cbt_questions").delete().eq("test_id", testId).lte("position", last);
    if (failed) throw fail(failed);
  }
  return rows.length;
}

/** Saves one question over itself. The test is named too, so an id from another test changes nothing. */
export async function saveQuestion(testId: string, id: string, input: CbtQuestionInput): Promise<void> {
  const { data, error } = await createAdminClient()
    .from("cbt_questions")
    .update({ ...questionColumns(input), updated_at: new Date().toISOString() })
    .eq("id", id)
    .eq("test_id", testId)
    .select("id");
  if (error) throw fail(error);
  if (!data?.length) throw new Error("That question no longer exists. Reload the page.");
}

export async function deleteQuestion(testId: string, id: string): Promise<void> {
  const { error } = await createAdminClient().from("cbt_questions").delete().eq("id", id).eq("test_id", testId);
  if (error) throw fail(error);
}

/** Moves a question one place up or down by trading positions with the one beside it. False when it is already at that end. */
export async function moveQuestion(testId: string, id: string, direction: "up" | "down"): Promise<boolean> {
  const supabase = createAdminClient();
  const { data, error } = await supabase.from("cbt_questions").select("id, position").eq("test_id", testId).order("position").order("created_at").order("id");
  if (error) throw fail(error);
  const rows = data as { id: string; position: number }[];
  const at = rows.findIndex((r) => r.id === id);
  if (at < 0) throw new Error("That question no longer exists. Reload the page.");
  const to = direction === "up" ? at - 1 : at + 1;
  if (to < 0 || to >= rows.length) return false;

  const place = async (questionId: string, position: number) => {
    const { error: failed } = await supabase.from("cbt_questions").update({ position }).eq("id", questionId).eq("test_id", testId);
    if (failed) throw fail(failed);
  };
  const mine = rows[at];
  const other = rows[to];
  if (mine.position !== other.position) {
    await Promise.all([place(mine.id, other.position), place(other.id, mine.position)]);
    return true;
  }
  // Two questions on one position (two sheets brought in at the same
  // moment) have nothing to trade: the whole test is numbered afresh, in
  // the order asked for.
  const order = [...rows];
  order[at] = other;
  order[to] = mine;
  await Promise.all(order.map((r, i) => place(r.id, i + 1)));
  return true;
}

/**
 * Freezes the draft as the paper students get: the questions without
 * their answers, and the key, each as one block on the test's row. A
 * draft with anything wrong in it is refused, with what is wrong.
 */
export async function publishTest(id: string): Promise<{ test: CbtTest; version: number; questions: number }> {
  const loaded = await loadTestForAdmin(id);
  if (!loaded) throw new Error("That test no longer exists");
  const { test, drafts } = loaded;
  const snapshot = buildSnapshot(drafts, test.sections);
  if (snapshot.problems.length > 0) {
    const more = snapshot.problems.length - 5;
    throw new Error(`Put these right first. ${snapshot.problems.slice(0, 5).join("; ")}${more > 0 ? `; and ${more} more` : ""}`);
  }

  const version = test.version + 1;
  const at = new Date().toISOString();
  // Only over the version that was read: two people publishing at the same
  // moment would otherwise both write "version 4", with different papers.
  const { data, error } = await createAdminClient()
    .from("cbt_tests")
    .update({ paper: snapshot.paper, answer_key: snapshot.key, question_count: snapshot.paper.length, version, is_published: true, published_at: at, updated_at: at })
    .eq("id", id)
    .eq("version", test.version)
    .select("id");
  if (error) throw fail(error);
  if (!data?.length) throw new Error("Someone else published this test at the same moment. Reload the page and look again.");
  cbtChanged();
  return { test, version, questions: snapshot.paper.length };
}

/** Takes a test off the students' list. Its paper and its results are kept. */
export async function unpublishTest(id: string): Promise<void> {
  const { data, error } = await createAdminClient().from("cbt_tests").update({ is_published: false, updated_at: new Date().toISOString() }).eq("id", id).select("id");
  if (error) throw fail(error);
  if (!data?.length) throw new Error("That test no longer exists");
  cbtChanged();
}

/** Deletes a test for good. The database deletes its questions and every student's attempts with it. */
export async function deleteTest(id: string): Promise<void> {
  const { error } = await createAdminClient().from("cbt_tests").delete().eq("id", id);
  if (error) throw fail(error);
  cbtChanged();
}
