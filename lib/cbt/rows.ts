import { isOption } from "./score";
import { four } from "./snapshot";
import type { CbtAnswers, CbtAttempt, CbtKey, CbtMarks, CbtQuestion, CbtQuestionDraft, CbtSection, CbtSectionMark, CbtTest, Lang } from "./types";

/**
 * The database's rows, and how each becomes what the rest of the code
 * uses. The student's side and the panel both read through here, so a
 * column is spelt in one place.
 */

/** Everything about a test but its two big blocks (the paper and the key), which only their own reads ask for. */
export const TEST_COLUMNS =
  "id, slug, title_en, title_hi, group_label, note_en, note_hi, duration_min, marks_right, neg_num, neg_den, sections, access, sort, is_published, published_at, version, question_count";

export interface TestRow {
  id: string;
  slug: string;
  title_en: string;
  title_hi: string | null;
  group_label: string | null;
  note_en: string | null;
  note_hi: string | null;
  duration_min: number;
  marks_right: number;
  neg_num: number;
  neg_den: number;
  sections: unknown;
  access: string | null;
  sort: number | null;
  is_published: boolean;
  published_at: string | null;
  version: number | null;
  question_count: number | null;
}

export function toTest(row: TestRow): CbtTest {
  return {
    id: row.id,
    slug: row.slug,
    titleEn: row.title_en,
    titleHi: row.title_hi ?? "",
    group: row.group_label ?? "",
    noteEn: row.note_en ?? "",
    noteHi: row.note_hi ?? "",
    durationMin: row.duration_min,
    marksRight: row.marks_right,
    negNum: row.neg_num,
    negDen: row.neg_den,
    sections: toSections(row.sections),
    access: row.access === "paid" ? "paid" : "free",
    questionCount: row.question_count ?? 0,
    isPublished: row.is_published,
    publishedAt: row.published_at,
    version: row.version ?? 0,
    sort: row.sort ?? 0,
  };
}

/** The sections as kept on the row: a list of { key, en, hi }. Anything else in the list is dropped. */
export function toSections(raw: unknown): CbtSection[] {
  if (!Array.isArray(raw)) return [];
  const out: CbtSection[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const s = item as Record<string, unknown>;
    const key = typeof s.key === "string" ? s.key.trim() : "";
    if (!key || out.some((x) => x.key === key)) continue;
    out.push({ key, en: typeof s.en === "string" ? s.en : "", hi: typeof s.hi === "string" ? s.hi : "" });
  }
  return out;
}

export const QUESTION_COLUMNS = "id, test_id, position, section, q_en, q_hi, options_en, options_hi, answer, explain_en, explain_hi, image_url";
/** The same with the topic: a column supabase/review.sql adds, so it is asked for only where that file has been run. */
export const QUESTION_COLUMNS_WITH_TOPIC = `${QUESTION_COLUMNS}, topic`;

export interface QuestionRow {
  id: string;
  test_id: string;
  position: number;
  section: string | null;
  q_en: string | null;
  q_hi: string | null;
  options_en: unknown;
  options_hi: unknown;
  answer: number;
  explain_en: string | null;
  explain_hi: string | null;
  image_url: string | null;
  /** Missing where the column was not asked for. */
  topic?: string | null;
}

export function toDraft(row: QuestionRow): CbtQuestionDraft {
  return {
    id: row.id,
    position: row.position,
    section: row.section ?? "",
    qEn: row.q_en ?? "",
    qHi: row.q_hi ?? "",
    optionsEn: four(Array.isArray(row.options_en) ? row.options_en : []),
    optionsHi: four(Array.isArray(row.options_hi) ? row.options_hi : []),
    answer: row.answer,
    explainEn: row.explain_en ?? "",
    explainHi: row.explain_hi ?? "",
    image: row.image_url || null,
    topic: (row.topic ?? "").trim(),
  };
}

/**
 * The paper block of a test's row as questions. Each is rebuilt from the
 * fields a student may see and nothing else, so an answer that found its
 * way into the block could still not travel on to a browser. What is not
 * a question is dropped, and every question leaves with four options in
 * each language.
 */
export function toPaper(raw: unknown): CbtQuestion[] {
  if (!Array.isArray(raw)) return [];
  const paper: CbtQuestion[] = [];
  for (const item of raw as unknown[]) {
    if (!item || typeof item !== "object") continue;
    const q = item as Record<string, unknown>;
    if (typeof q.id !== "string" || !q.id) continue;
    paper.push({
      id: q.id,
      section: textOf(q.section),
      qEn: textOf(q.qEn),
      qHi: textOf(q.qHi),
      optionsEn: four(Array.isArray(q.optionsEn) ? q.optionsEn : null),
      optionsHi: four(Array.isArray(q.optionsHi) ? q.optionsHi : null),
      image: typeof q.image === "string" && q.image ? q.image : null,
    });
  }
  return paper;
}

/** The key block of a test's row, by question id. An entry whose answer is not 0 to 3 is dropped, and its question is then not marked at all. */
export function toKey(raw: unknown): CbtKey {
  const key: CbtKey = {};
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return key;
  for (const [id, value] of Object.entries(raw as Record<string, unknown>)) {
    if (!value || typeof value !== "object") continue;
    const entry = value as Record<string, unknown>;
    if (!isOption(entry.answer)) continue;
    const topic = textOf(entry.topic).trim();
    key[id] = { answer: entry.answer, explainEn: textOf(entry.explainEn), explainHi: textOf(entry.explainHi), ...(topic ? { topic } : {}) };
  }
  return key;
}

function textOf(value: unknown): string {
  return typeof value === "string" ? value : "";
}

export const ATTEMPT_COLUMNS =
  "id, user_id, test_id, started_at, ends_at, submitted_at, late, ranked, lang, answers, right_count, wrong_count, blank_count, score, max_score, sections, seconds_used";

export interface AttemptRow {
  id: string;
  user_id: string;
  test_id: string;
  started_at: string;
  ends_at: string;
  submitted_at: string | null;
  late: boolean;
  ranked: boolean;
  lang: string | null;
  answers: unknown;
  right_count: number | null;
  wrong_count: number | null;
  blank_count: number | null;
  /** A numeric column: the database hands it over as a number or as text. */
  score: number | string | null;
  max_score: number | null;
  sections: unknown;
  seconds_used: number | null;
}

export function toAttempt(row: AttemptRow): CbtAttempt {
  const lang: Lang = row.lang === "hi" ? "hi" : "en";
  return {
    id: row.id,
    testId: row.test_id,
    startedAt: row.started_at,
    endsAt: row.ends_at,
    submittedAt: row.submitted_at,
    late: row.late === true,
    ranked: row.ranked === true,
    lang,
    answers: toAnswers(row.answers),
    marks: row.submitted_at ? toMarks(row) : null,
    secondsUsed: row.seconds_used,
  };
}

function toAnswers(raw: unknown): CbtAnswers {
  const out: CbtAnswers = {};
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out;
  for (const [id, value] of Object.entries(raw as Record<string, unknown>)) {
    if (value === 0 || value === 1 || value === 2 || value === 3) out[id] = value;
  }
  return out;
}

function toMarks(row: AttemptRow): CbtMarks {
  return {
    right: row.right_count ?? 0,
    wrong: row.wrong_count ?? 0,
    blank: row.blank_count ?? 0,
    score: Number(row.score ?? 0) || 0,
    maxScore: row.max_score ?? 0,
    sections: toSectionMarks(row.sections),
  };
}

function toSectionMarks(raw: unknown): CbtSectionMark[] {
  if (!Array.isArray(raw)) return [];
  const out: CbtSectionMark[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const s = item as Record<string, unknown>;
    out.push({
      key: typeof s.key === "string" ? s.key : "",
      total: Number(s.total) || 0,
      right: Number(s.right) || 0,
      wrong: Number(s.wrong) || 0,
      blank: Number(s.blank) || 0,
      score: Number(s.score) || 0,
    });
  }
  return out;
}
