import { MAX_QUESTIONS, MAX_TEXT, OPTION_LETTERS } from "./rules";
import { isOption } from "./score";
import type { CbtKey, CbtQuestion, CbtQuestionDraft, CbtSection } from "./types";

/**
 * Publishing a test freezes it: the questions as students get them (no
 * answers) and the key, each as one block kept on the test's own row.
 * A student's page then reads one row from the shared cache instead of a
 * hundred, and an edit in the panel changes nothing students see until
 * the test is published again.
 */
export interface Snapshot {
  paper: CbtQuestion[];
  key: CbtKey;
  /** What stops the test being published, one line each. Empty when it may go out. */
  problems: string[];
  /** What the test setter should know but may ignore. */
  warnings: string[];
}

export function buildSnapshot(drafts: CbtQuestionDraft[], sections: CbtSection[]): Snapshot {
  const problems: string[] = [];
  const warnings: string[] = [];
  const paper: CbtQuestion[] = [];
  const key: CbtKey = {};
  const known = new Set(sections.map((s) => s.key));
  const ordered = [...drafts].sort((a, b) => a.position - b.position);

  if (ordered.length === 0) problems.push("The test has no questions yet.");
  if (ordered.length > MAX_QUESTIONS) problems.push(`A test may hold at most ${MAX_QUESTIONS} questions; this one has ${ordered.length}.`);

  let noHindi = 0;
  let noEnglish = 0;
  let withTopic = 0;
  ordered.forEach((q, i) => {
    const n = i + 1;
    for (const line of problemsOf(q, known)) problems.push(`Question ${n}: ${line}`);
    if (!q.qHi.trim()) noHindi += 1;
    if (!q.qEn.trim()) noEnglish += 1;
    paper.push({ id: q.id, section: q.section, qEn: q.qEn, qHi: q.qHi, optionsEn: four(q.optionsEn), optionsHi: four(q.optionsHi), image: q.image });
    // The topic only where there is one: a test with no topics freezes to the key it always had.
    const topic = (q.topic ?? "").trim();
    key[q.id] = { answer: q.answer, explainEn: q.explainEn, explainHi: q.explainHi, ...(topic ? { topic } : {}) };
    if (topic) withTopic += 1;
  });

  if (noHindi > 0) warnings.push(`${noHindi} question${noHindi === 1 ? " has" : "s have"} no Hindi text: a student reading in Hindi sees the English there.`);
  if (noEnglish > 0) warnings.push(`${noEnglish} question${noEnglish === 1 ? " has" : "s have"} no English text: a student reading in English sees the Hindi there.`);
  for (const s of sections) {
    if (!ordered.some((q) => q.section === s.key)) warnings.push(`The section "${s.en || s.key}" has no questions.`);
  }
  // Said only of a test that uses topics: one with none is not asked to start.
  const noTopic = ordered.length - withTopic;
  if (withTopic > 0 && noTopic > 0) warnings.push(`${noTopic} question${noTopic === 1 ? " has" : "s have"} no topic: ${noTopic === 1 ? "it is" : "they are"} left out of the topic-wise figures.`);
  return { paper, key, problems, warnings };
}

/** What is wrong with one question, in words a test setter can act on. Empty when it is fit to publish. */
export function problemsOf(q: Pick<CbtQuestionDraft, "section" | "qEn" | "qHi" | "optionsEn" | "optionsHi" | "answer">, knownSections: Set<string>): string[] {
  const out: string[] = [];
  if (!q.qEn.trim() && !q.qHi.trim()) out.push("the question has no text in either language");
  if (q.qEn.length > MAX_TEXT || q.qHi.length > MAX_TEXT) out.push(`the question is longer than ${MAX_TEXT} characters`);
  const en = four(q.optionsEn);
  const hi = four(q.optionsHi);
  OPTION_LETTERS.forEach((letter, i) => {
    if (!en[i].trim() && !hi[i].trim()) out.push(`option ${letter} is empty`);
    if (en[i].length > MAX_TEXT || hi[i].length > MAX_TEXT) out.push(`option ${letter} is longer than ${MAX_TEXT} characters`);
  });
  if (!isOption(q.answer)) out.push("the right answer is not marked (A, B, C or D)");
  if (knownSections.size > 0 && !knownSections.has(q.section)) out.push(q.section ? `its section "${q.section}" is not one of the test's sections` : "it is not placed in a section");
  return out;
}

/** Exactly four strings: missing ones blank, extra ones dropped. */
export function four(options: readonly unknown[] | null | undefined): string[] {
  const list = Array.isArray(options) ? options : [];
  return [0, 1, 2, 3].map((i) => (typeof list[i] === "string" ? (list[i] as string) : ""));
}
