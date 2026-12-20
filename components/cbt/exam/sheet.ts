import { cleanAnswers, isOption } from "@/lib/cbt/score";
import type { CbtAnswers, CbtQuestion, CbtSection, Lang } from "@/lib/cbt/types";

/**
 * The answer sheet as the browser holds it while a test runs: what was
 * chosen, what is marked for review, what has been opened, which question
 * is on screen and in which language.
 *
 * The server hears nothing of it until the test is submitted, so it is
 * written to localStorage after every change. A refresh, a closed tab or
 * a phone that ran out of battery loses nothing.
 */
export interface Sheet {
  answers: CbtAnswers;
  /** The ids of the questions marked for review. */
  marked: Record<string, true>;
  /** The ids of the questions that have been on screen. */
  visited: Record<string, true>;
  /** The question on screen, counted from 0. */
  current: number;
  lang: Lang;
}

/** A clean sheet: nothing answered, the first question on screen. */
export function freshSheet(questions: CbtQuestion[]): Sheet {
  const first = questions[0];
  return { answers: {}, marked: {}, visited: first ? { [first.id]: true } : {}, current: 0, lang: "en" };
}

/** The sheet with another question on screen. Opening a question is what makes it visited. */
export function openQuestion(sheet: Sheet, questions: CbtQuestion[], index: number): Sheet {
  const question = questions[index];
  if (!question) return sheet;
  const visited = sheet.visited[question.id] ? sheet.visited : { ...sheet.visited, [question.id]: true as const };
  return { ...sheet, current: index, visited };
}

/** The sheet with one question answered, or with its answer taken off (null). */
export function setAnswer(sheet: Sheet, id: string, option: number | null): Sheet {
  const answers = { ...sheet.answers };
  if (option === null) delete answers[id];
  else answers[id] = option;
  return { ...sheet, answers };
}

/** The sheet with one question marked for review, or with the mark taken off. */
export function setMark(sheet: Sheet, id: string, on: boolean): Sheet {
  if (Boolean(sheet.marked[id]) === on) return sheet;
  const marked = { ...sheet.marked };
  if (on) marked[id] = true;
  else delete marked[id];
  return { ...sheet, marked };
}

/** The five states a question can be in, as the real console's palette shows them. */
export type Status = "notVisited" | "notAnswered" | "answered" | "review" | "reviewAnswered";

/** In the order the legend lists them. */
export const STATUSES: readonly Status[] = ["notVisited", "notAnswered", "answered", "review", "reviewAnswered"];

/** The real console's own words for each state. */
export const STATUS_LABEL: Record<Status, string> = {
  notVisited: "Not Visited",
  notAnswered: "Not Answered",
  answered: "Answered",
  review: "Marked for Review",
  reviewAnswered: "Answered & Marked for Review",
};

export function statusOf(sheet: Sheet, id: string): Status {
  const answered = isOption(sheet.answers[id]);
  if (sheet.marked[id]) return answered ? "reviewAnswered" : "review";
  if (answered) return "answered";
  return sheet.visited[id] ? "notAnswered" : "notVisited";
}

/** How many questions are in each state. */
export type Tally = Record<Status, number>;

export function tallyOf(questions: CbtQuestion[], sheet: Sheet): Tally {
  const tally: Tally = { notVisited: 0, notAnswered: 0, answered: 0, review: 0, reviewAnswered: 0 };
  for (const q of questions) tally[statusOf(sheet, q.id)] += 1;
  return tally;
}

/** One section's questions, by their place in the paper (counted from 0). */
export interface SectionGroup {
  key: string;
  indexes: number[];
}

/**
 * The paper cut into its sections: the test's own sections in the test's
 * order, then any section a question names that the test does not list,
 * the same way the marking does it. A test with no sections is one group
 * with an empty key.
 */
export function groupBySection(questions: CbtQuestion[], sections: CbtSection[]): SectionGroup[] {
  const bySection = new Map<string, number[]>();
  for (const s of sections) bySection.set(s.key, []);
  questions.forEach((q, i) => {
    const list = bySection.get(q.section);
    if (list) list.push(i);
    else bySection.set(q.section, [i]);
  });
  return Array.from(bySection, ([key, indexes]) => ({ key, indexes })).filter((g) => g.indexes.length > 0);
}

/** Where one attempt's sheet is kept in this browser. */
function storageKey(attemptId: string): string {
  return `cbt:${attemptId}`;
}

/**
 * The sheet this browser kept for the attempt, or null when it kept none.
 * Only what fits the paper in hand comes back: an answer, a mark or a
 * visit for a question the paper does not hold is dropped, so a paper
 * published again in the middle of an attempt cannot leave stray entries.
 */
export function loadSheet(attemptId: string, questions: CbtQuestion[]): Sheet | null {
  let raw: unknown;
  try {
    const text = window.localStorage.getItem(storageKey(attemptId));
    if (!text) return null;
    raw = JSON.parse(text);
  } catch {
    // Private mode, storage switched off or a damaged entry: the test starts on a clean sheet.
    return null;
  }
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const saved = raw as Record<string, unknown>;
  const ids = questions.map((q) => q.id);
  const current = typeof saved.current === "number" && Number.isInteger(saved.current) && saved.current >= 0 && saved.current < questions.length ? saved.current : 0;
  const sheet: Sheet = {
    answers: cleanAnswers(saved.answers, ids),
    marked: knownIds(saved.marked, ids),
    visited: knownIds(saved.visited, ids),
    current,
    lang: saved.lang === "hi" ? "hi" : "en",
  };
  return openQuestion(sheet, questions, current);
}

function knownIds(raw: unknown, ids: string[]): Record<string, true> {
  const out: Record<string, true> = {};
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out;
  const given = raw as Record<string, unknown>;
  for (const id of ids) {
    if (given[id] === true) out[id] = true;
  }
  return out;
}

export function saveSheet(attemptId: string, sheet: Sheet): void {
  try {
    window.localStorage.setItem(storageKey(attemptId), JSON.stringify(sheet));
  } catch {
    // Private mode or a full store: the sheet lives on in the page, and only a refresh would lose it.
  }
}

/** Once the attempt is in, the browser's copy has no more use. */
export function forgetSheet(attemptId: string): void {
  try {
    window.localStorage.removeItem(storageKey(attemptId));
  } catch {
    // Nothing was kept, then.
  }
}
