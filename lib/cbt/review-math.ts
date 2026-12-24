import { isOption } from "./score";
import type { CbtAnswers, CbtKey, CbtMarks, CbtQuestion } from "./types";

/**
 * The arithmetic of a test's review: how a question went, which answers
 * look doubtful, how a topic went. Nothing here reads the database or the
 * clock, so the panel, the students' result and the checks all work the
 * same figures out the same way.
 */

/** How many students chose option A, B, C and D of one question. */
export type Split = [number, number, number, number];

export const NO_PICKS: Split = [0, 0, 0, 0];

/** A split as the database hands it over: four whole numbers, none below zero. */
export function toSplit(raw: unknown): Split {
  const list = Array.isArray(raw) ? raw : [];
  const at = (i: number) => {
    const n = Math.floor(Number(list[i]));
    return Number.isFinite(n) && n > 0 ? n : 0;
  };
  return [at(0), at(1), at(2), at(3)];
}

/** How one question went among the students counted. */
export interface Figures {
  /** Students who chose an option. */
  answered: number;
  right: number;
  wrong: number;
  /** Students who left it: the students counted, less those who answered. */
  skipped: number;
  /** The three as whole percentages of the students counted. */
  rightPct: number;
  wrongPct: number;
  skippedPct: number;
}

export function figuresOf(picks: Split, answer: number, students: number): Figures {
  const answered = picks[0] + picks[1] + picks[2] + picks[3];
  const right = isOption(answer) ? picks[answer] : 0;
  const wrong = answered - right;
  // A student removed since the count was made can leave more answers than students; the count of students never goes below them.
  const of = Math.max(students, answered);
  const skipped = of - answered;
  return { answered, right, wrong, skipped, rightPct: percent(right, of), wrongPct: percent(wrong, of), skippedPct: percent(skipped, of) };
}

/** A part of a whole as a whole percentage; 0 of nothing. */
export function percent(part: number, whole: number): number {
  return whole > 0 ? Math.round((part / whole) * 100) : 0;
}

/**
 * How many of a test's best students are looked at when its answers are
 * checked: the top 27 in a hundred, the share item analysis has always
 * used, never fewer than ten and never more than two hundred. None while
 * fewer than ten are ranked: ten students are not yet "the best" of anything.
 */
export function topTake(ranked: number): number {
  if (ranked < TOP_MIN) return 0;
  return Math.min(TOP_MAX, Math.max(TOP_MIN, Math.round(ranked * 0.27)));
}

const TOP_MIN = 10;
const TOP_MAX = 200;
/** A doubt is raised on the best students' answers only when this many of them answered the question. */
const BEST_ANSWERED_MIN = 5;
/** And on everyone's answers only from here up. */
const ALL_ANSWERED_MIN = 20;

/**
 * Why a question's right answer is worth a second look.
 *
 * best: most of the test's best students chose one option, and it is not
 *       the one the key calls right. The usual cause is a wrong key.
 * all:  of all the students, clearly more chose one wrong option than the
 *       right one. A wrong key, or a question that misleads.
 */
export interface Doubt {
  kind: "best" | "all";
  /** The option they chose instead, 0 to 3. */
  option: number;
  /** How many chose it, out of how many who answered. */
  chose: number;
  of: number;
  /** How many of the same students chose the keyed option. */
  keyed: number;
}

export function doubtOf(picks: Split, top: Split | null, answer: number): Doubt | null {
  if (!isOption(answer)) return null;
  if (top) {
    const of = top[0] + top[1] + top[2] + top[3];
    const option = most(top);
    // At least half of those who answered, and at least twice as many as chose the key.
    if (of >= BEST_ANSWERED_MIN && option !== answer && top[option] * 2 >= of && top[option] >= 2 * top[answer]) {
      return { kind: "best", option, chose: top[option], of, keyed: top[answer] };
    }
  }
  const of = picks[0] + picks[1] + picks[2] + picks[3];
  const option = most(picks);
  // Ahead by a real margin, not by two answers in two hundred: three answers, or a tenth of those who answered, whichever is more.
  if (of >= ALL_ANSWERED_MIN && option !== answer && picks[option] - picks[answer] >= Math.max(3, of / 10)) {
    return { kind: "all", option, chose: picks[option], of, keyed: picks[answer] };
  }
  return null;
}

/** The option chosen most; the earlier letter when two are level. */
function most(split: Split): number {
  let at = 0;
  for (let i = 1; i < 4; i++) if (split[i] > split[at]) at = i;
  return at;
}

/** A group of questions (a topic, a section) and how the students counted did on them together. */
export interface GroupFigures {
  name: string;
  questions: number;
  rightPct: number;
  wrongPct: number;
  skippedPct: number;
}

/** The questions' figures added up by group, the weakest group first. A question with no group name is left out. */
export function groupFigures(rows: { group: string; figures: Figures }[]): GroupFigures[] {
  const sums = new Map<string, { questions: number; right: number; wrong: number; skipped: number }>();
  for (const row of rows) {
    if (!row.group) continue;
    const sum = sums.get(row.group) ?? { questions: 0, right: 0, wrong: 0, skipped: 0 };
    sum.questions += 1;
    sum.right += row.figures.right;
    sum.wrong += row.figures.wrong;
    sum.skipped += row.figures.skipped;
    sums.set(row.group, sum);
  }
  return [...sums.entries()]
    .map(([name, s]) => {
      const of = s.right + s.wrong + s.skipped;
      return { name, questions: s.questions, rightPct: percent(s.right, of), wrongPct: percent(s.wrong, of), skippedPct: percent(s.skipped, of) };
    })
    .sort((a, b) => a.rightPct - b.rightPct || b.wrongPct - a.wrongPct || a.name.localeCompare(b.name));
}

/** One student's answers on the questions of one topic. */
export interface TopicMark {
  topic: string;
  total: number;
  right: number;
  wrong: number;
  blank: number;
}

/**
 * A student's own answers by topic, in the order the topics first come up
 * in the paper. Questions with no topic are left out, and so is every
 * question the key does not hold, as in the marking.
 */
export function topicMarks(questions: Pick<CbtQuestion, "id">[], key: CbtKey, answers: CbtAnswers): TopicMark[] {
  const byTopic = new Map<string, TopicMark>();
  for (const q of questions) {
    const entry = key[q.id];
    const topic = entry?.topic;
    if (!entry || !topic) continue;
    let row = byTopic.get(topic);
    if (!row) {
      row = { topic, total: 0, right: 0, wrong: 0, blank: 0 };
      byTopic.set(topic, row);
    }
    row.total += 1;
    const given = answers[q.id];
    if (!isOption(given)) row.blank += 1;
    else if (given === entry.answer) row.right += 1;
    else row.wrong += 1;
  }
  return [...byTopic.values()];
}

/** True when two markings of one attempt say the same, figure for figure. */
export function sameMarks(a: CbtMarks, b: CbtMarks): boolean {
  if (a.right !== b.right || a.wrong !== b.wrong || a.blank !== b.blank || a.maxScore !== b.maxScore || !sameScore(a.score, b.score)) return false;
  if (a.sections.length !== b.sections.length) return false;
  return a.sections.every((s, i) => {
    const t = b.sections[i];
    return s.key === t.key && s.total === t.total && s.right === t.right && s.wrong === t.wrong && s.blank === t.blank && sameScore(s.score, t.score);
  });
}

/** Scores are kept to two decimals: equal when they are the same hundredth. */
function sameScore(a: number, b: number): boolean {
  return Math.round(a * 100) === Math.round(b * 100);
}
