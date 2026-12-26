"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { attempt, type SaveState } from "@/lib/admin-result";
import { requireAdmin, requireEditor } from "@/lib/auth";
import { logAction } from "@/lib/audit";
import * as store from "@/lib/cbt/admin-store";
import { inputProblems, parseImport, tidyTopic } from "@/lib/cbt/import";
import { OPTION_LETTERS } from "@/lib/cbt/rules";
import type { CbtQuestionInput, CbtSection, CbtTest } from "@/lib/cbt/types";
import { NEGATIVE_CHOICES, parseSections } from "@/components/cbt/admin/form-fields";

/**
 * What the CBT pages of the panel can do. Each action checks who is asking
 * before anything else, and checks every field again here: what a browser
 * sends is whatever its user chose to send, not what the form allowed.
 */

const BACK = "/admin/cbt";

/** One field as text: no space round it, a line break as one character. */
function text(formData: FormData, name: string): string {
  return String(formData.get(name) ?? "").replace(/\r\n?/g, "\n").trim();
}

/** A field that must be a whole number between two ends. */
function whole(formData: FormData, name: string, min: number, max: number, what: string): number {
  const raw = text(formData, name);
  const n = Number(raw);
  if (raw === "" || !Number.isInteger(n) || n < min || n > max) throw new Error(`${what} must be a whole number from ${min} to ${max}`);
  return n;
}

/** A field that holds the id of a row. A page left open across a change can send one that is no longer there, or nothing at all. */
function idOf(formData: FormData, name: string): string {
  const id = text(formData, name);
  if (!store.isId(id)) throw new Error("This page is out of date. Reload it and try again.");
  return id;
}

function slugify(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80);
}

/** A title in English: every test must have one, since the panel and the address are made from it. */
function titleOf(formData: FormData): string {
  const title = text(formData, "title_en");
  if (!title) throw new Error("Give the test a title in English");
  if (title.length > 150) throw new Error("Keep the title under 150 characters");
  return title;
}

function readDetails(formData: FormData): store.CbtTestDetails {
  const titleEn = titleOf(formData);
  const titleHi = text(formData, "title_hi");
  const group = text(formData, "group");
  const noteEn = text(formData, "note_en");
  const noteHi = text(formData, "note_hi");
  if (titleHi.length > 150) throw new Error("Keep the Hindi title under 150 characters");
  if (group.length > 40) throw new Error("Keep the group under 40 characters");
  if (noteEn.length > 200 || noteHi.length > 200) throw new Error("Keep the line under the title under 200 characters");

  const negative = NEGATIVE_CHOICES.find((c) => c.value === text(formData, "negative"));
  if (!negative) throw new Error("Choose what a wrong answer costs from the list");
  const access = text(formData, "access");
  if (access !== "free" && access !== "paid") throw new Error("Choose who may take the test: every student, or students with a package");

  return {
    titleEn,
    titleHi,
    group,
    noteEn,
    noteHi,
    durationMin: whole(formData, "duration_min", 1, 300, "The time"),
    marksRight: whole(formData, "marks_right", 1, 10, "The marks for a right answer"),
    negNum: negative.negNum,
    negDen: negative.negDen,
    sections: parseSections(text(formData, "sections")),
    access,
    sort: whole(formData, "sort", 0, 9999, "The place on the list"),
  };
}

/** The question a form sent, refused with what is wrong when it could never be published as it stands. */
function readQuestion(formData: FormData, sections: CbtSection[]): CbtQuestionInput {
  const answer = text(formData, "answer");
  const input: CbtQuestionInput = {
    section: sections.length > 0 ? text(formData, "section") : "",
    qEn: text(formData, "q_en"),
    qHi: text(formData, "q_hi"),
    optionsEn: OPTION_LETTERS.map((_, i) => text(formData, `option_en_${i}`)),
    optionsHi: OPTION_LETTERS.map((_, i) => text(formData, `option_hi_${i}`)),
    // An empty field is not option A: Number("") is 0.
    answer: /^[0-3]$/.test(answer) ? Number(answer) : -1,
    explainEn: text(formData, "explain_en"),
    explainHi: text(formData, "explain_hi"),
    image: text(formData, "image") || null,
    topic: tidyTopic(text(formData, "topic")),
  };
  const problems = inputProblems(input, new Set(sections.map((s) => s.key)));
  if (problems.length > 0) throw new Error(problems.join("; "));
  return input;
}

async function mustLoad(id: string): Promise<CbtTest> {
  const test = await store.loadTestDetails(id);
  if (!test) throw new Error("That test no longer exists");
  return test;
}

/** Enough of a question to know it by in the log. */
function short(value: string): string {
  const oneLine = value.replace(/\s+/g, " ");
  return oneLine.length > 60 ? `${oneLine.slice(0, 60)}…` : oneLine;
}

/** The pages that show a test: the list (its counts) and its own editor. */
function refresh(id: string): void {
  revalidatePath(BACK);
  revalidatePath(`${BACK}/${id}`);
}

/** Makes a draft with the usual marking and opens its editor. */
export async function createTest(_prev: SaveState | null, formData: FormData): Promise<SaveState> {
  return attempt("Test", async () => {
    await requireEditor(BACK);
    const titleEn = titleOf(formData);
    const slug = slugify(text(formData, "slug") || titleEn) || `test-${Date.now().toString(36)}`;
    if (!/^[a-z0-9-]{3,80}$/.test(slug)) throw new Error("The web address must be 3 to 80 small letters, digits or dashes");
    const durationMin = whole(formData, "duration_min", 1, 300, "The time");
    // One mark for a right answer and a third off for a wrong one, as the railway's own papers are marked; the editor changes it.
    const id = await store.createTest(slug, { titleEn, titleHi: "", group: "", noteEn: "", noteHi: "", durationMin, marksRight: 1, negNum: 1, negDen: 3, sections: [], access: "free", sort: 0 });
    revalidatePath(BACK);
    await logAction("CBT test created", `${titleEn} (${slug})`);
    redirect(`${BACK}/${id}`);
  });
}

export async function saveTest(_prev: SaveState | null, formData: FormData): Promise<SaveState> {
  return attempt("Details", async () => {
    await requireEditor(BACK);
    const id = idOf(formData, "test_id");
    const details = readDetails(formData);
    await store.saveTest(id, details);
    refresh(id);
    await logAction("CBT test details saved", details.titleEn);
  });
}

/** Saves the question form: over the question it was opened on, or as a new one at the end. */
export async function saveQuestion(_prev: SaveState | null, formData: FormData): Promise<SaveState> {
  return attempt("Question", async () => {
    await requireEditor(BACK);
    const testId = idOf(formData, "test_id");
    const questionId = text(formData, "id");
    const test = await mustLoad(testId);
    const input = readQuestion(formData, test.sections);
    if (questionId) await store.saveQuestion(testId, idOf(formData, "id"), input);
    else await store.addQuestions(testId, [input], "append");
    refresh(testId);
    await logAction(questionId ? "CBT question edited" : "CBT question added", `${test.titleEn}: ${short(input.qEn || input.qHi)}`);
    return questionId ? "saved" : "added";
  });
}

export async function deleteQuestion(_prev: SaveState | null, formData: FormData): Promise<SaveState> {
  return attempt("Question", async () => {
    await requireEditor(BACK);
    const testId = idOf(formData, "test_id");
    const test = await mustLoad(testId);
    await store.deleteQuestion(testId, idOf(formData, "id"));
    refresh(testId);
    await logAction("CBT question deleted", `${test.titleEn}: ${short(text(formData, "label"))}`);
    return "deleted";
  });
}

export async function moveQuestion(_prev: SaveState | null, formData: FormData): Promise<SaveState> {
  return attempt("Question", async () => {
    await requireEditor(BACK);
    const testId = idOf(formData, "test_id");
    const direction = text(formData, "direction");
    if (direction !== "up" && direction !== "down") throw new Error("Choose up or down");
    const moved = await store.moveQuestion(testId, idOf(formData, "id"), direction);
    refresh(testId);
    if (moved) await logAction("CBT question moved", `${short(text(formData, "label"))}: ${direction}`);
    return moved ? "moved" : direction === "up" ? "it is already the first" : "it is already the last";
  });
}

/** Brings in a pasted sheet: added after the questions there, or in their place. All of it or none. */
export async function importQuestions(_prev: SaveState | null, formData: FormData): Promise<SaveState> {
  // A Word file reaches here as the rows of its table, its pictures already uploaded and given as links: it is checked as a sheet is.
  const from = text(formData, "source") === "word" ? "Word file" : "sheet";
  return attempt(`Questions from your ${from}`, async () => {
    await requireEditor(BACK);
    const testId = idOf(formData, "test_id");
    const mode = text(formData, "mode");
    if (mode !== "append" && mode !== "replace") throw new Error("Choose to add the questions or to replace the ones there");
    const test = await mustLoad(testId);

    // The browser checked this text before sending it. It is checked again
    // here all the same: a browser saying a sheet is fine proves nothing.
    const { rows, errors } = parseImport(String(formData.get("text") ?? ""), test.sections);
    if (errors.length > 0) {
      const more = errors.length - 3;
      throw new Error(`Nothing was saved. ${errors.slice(0, 3).join("; ")}${more > 0 ? `; and ${more} more` : ""}`);
    }
    const added = await store.addQuestions(testId, rows, mode);
    refresh(testId);
    await logAction(mode === "replace" ? `CBT questions replaced from a ${from}` : `CBT questions added from a ${from}`, `${test.titleEn}: ${added} question${added === 1 ? "" : "s"}`);
    return mode === "replace" ? `the test now holds these ${added} and no others` : `${added} added`;
  });
}

export async function publishTest(_prev: SaveState | null, formData: FormData): Promise<SaveState> {
  return attempt("Publish", async () => {
    await requireEditor(BACK);
    const id = idOf(formData, "test_id");
    const { test, version, questions, answersChanged } = await store.publishTest(id);
    refresh(id);
    revalidatePath(`${BACK}/${id}/review`);
    const changed = answersChanged > 0 ? `, the right answer of ${answersChanged} changed` : "";
    await logAction("CBT test published", `${test.titleEn}: version ${version}, ${questions} question${questions === 1 ? "" : "s"}${changed}`);
    const sent = `students now see version ${version}, with ${questions} question${questions === 1 ? "" : "s"}`;
    // Attempts handed in before this keep the marks they were given: the review page marks them again.
    return answersChanged > 0
      ? `${sent}. The right answer of ${answersChanged} question${answersChanged === 1 ? "" : "s"} changed: open "Review and re-mark" above to mark again the attempts already handed in`
      : sent;
  });
}

export async function unpublishTest(_prev: SaveState | null, formData: FormData): Promise<SaveState> {
  return attempt("Unpublish", async () => {
    await requireEditor(BACK);
    const id = idOf(formData, "test_id");
    const test = await mustLoad(id);
    await store.unpublishTest(id);
    refresh(id);
    await logAction("CBT test unpublished", test.titleEn);
    return "students no longer see this test";
  });
}

/** The admin alone: every student's attempts at the test go with it. */
export async function deleteTest(_prev: SaveState | null, formData: FormData): Promise<SaveState> {
  return attempt("Test", async () => {
    await requireAdmin(BACK);
    const id = idOf(formData, "test_id");
    const test = await mustLoad(id);
    await store.deleteTest(id);
    revalidatePath(BACK);
    await logAction("CBT test deleted", `${test.titleEn} (${test.slug})`);
    redirect(BACK);
  });
}
