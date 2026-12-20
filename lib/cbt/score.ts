import type { CbtAnswers, CbtKey, CbtMarks, CbtQuestion, CbtSection, CbtSectionMark, CbtStanding, CbtTest, Lang } from "./types";

/**
 * Marks an attempt. Only ever called on the server, with the key the
 * server kept back: the browser sends the options chosen and gets the
 * marks, never the other way round.
 *
 * The questions marked are the key's own. An answer to a question the
 * paper no longer holds counts for nothing; a question with no answer,
 * or one that is not 0 to 3, is blank.
 */
export function markAttempt(
  questions: Pick<CbtQuestion, "id" | "section">[],
  key: CbtKey,
  answers: CbtAnswers,
  test: Pick<CbtTest, "marksRight" | "negNum" | "negDen" | "sections">,
): CbtMarks {
  const bySection = new Map<string, CbtSectionMark>();
  const order: string[] = test.sections.map((s) => s.key);
  for (const k of order) bySection.set(k, emptyMark(k));

  let right = 0;
  let wrong = 0;
  let blank = 0;
  for (const q of questions) {
    const entry = key[q.id];
    if (!entry) continue;
    let row = bySection.get(q.section);
    if (!row) {
      row = emptyMark(q.section);
      bySection.set(q.section, row);
      order.push(q.section);
    }
    row.total += 1;
    const given = answers[q.id];
    if (!isOption(given)) {
      blank += 1;
      row.blank += 1;
    } else if (given === entry.answer) {
      right += 1;
      row.right += 1;
    } else {
      wrong += 1;
      row.wrong += 1;
    }
  }

  const sections = order.map((k) => bySection.get(k) as CbtSectionMark).filter((s) => s.total > 0);
  for (const s of sections) s.score = scoreOf(s.right, s.wrong, test);
  return {
    right,
    wrong,
    blank,
    score: scoreOf(right, wrong, test),
    maxScore: (right + wrong + blank) * test.marksRight,
    sections,
  };
}

function emptyMark(key: string): CbtSectionMark {
  return { key, total: 0, right: 0, wrong: 0, blank: 0, score: 0 };
}

/** True for 0, 1, 2 or 3 and nothing else. */
export function isOption(value: unknown): value is number {
  return value === 0 || value === 1 || value === 2 || value === 3;
}

/**
 * Right answers times the marks, less the part of a mark each wrong one
 * costs. Worked in whole numbers and divided once, so seven wrong at a
 * third each is 2.33 off and not 2.3299999.
 */
export function scoreOf(right: number, wrong: number, test: Pick<CbtTest, "marksRight" | "negNum" | "negDen">): number {
  const den = test.negDen > 0 ? test.negDen : 1;
  const num = test.negNum > 0 ? test.negNum : 0;
  return Math.round(((right * test.marksRight * den - wrong * num) / den) * 100) / 100;
}

/**
 * Keeps only what an answer sheet may hold: a known question id and an
 * option 0 to 3. Whatever else a browser sends is dropped, not stored.
 */
export function cleanAnswers(raw: unknown, questionIds: Iterable<string>): CbtAnswers {
  const out: CbtAnswers = {};
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out;
  const given = raw as Record<string, unknown>;
  for (const id of questionIds) {
    const value = given[id];
    if (isOption(value)) out[id] = value;
  }
  return out;
}

/** "1/3" for the marking line: what a wrong answer costs. Empty when it costs nothing. */
export function negativeLabel(test: Pick<CbtTest, "negNum" | "negDen">): string {
  if (test.negNum <= 0 || test.negDen <= 0) return "";
  return test.negDen === 1 ? String(test.negNum) : `${test.negNum}/${test.negDen}`;
}

/** The rank and percentile from how many ranked students scored more, out of how many. */
export function standingFrom(better: number, total: number): CbtStanding | null {
  if (total <= 0) return null;
  const behind = Math.max(0, total - better - 1);
  return { rank: better + 1, outOf: total, percentile: total > 1 ? Math.round((behind / (total - 1)) * 1000) / 10 : 100 };
}

/** The text in the language asked for, or in the other one when that was left blank. */
export function pick(lang: Lang, en: string, hi: string): string {
  if (lang === "hi") return hi.trim() ? hi : en;
  return en.trim() ? en : hi;
}

/** A section's name in the language asked for; its key when the test does not name it. */
export function sectionName(sections: CbtSection[], key: string, lang: Lang): string {
  const s = sections.find((x) => x.key === key);
  if (!s) return key || (lang === "hi" ? "प्रश्न" : "Questions");
  return pick(lang, s.en, s.hi) || s.key;
}

/** 5400 -> "1 h 30 min", 95 -> "1 min 35 s". */
export function spent(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const rest = s % 60;
  if (h > 0) return `${h} h ${m} min`;
  if (m > 0) return rest ? `${m} min ${rest} s` : `${m} min`;
  return `${rest} s`;
}
