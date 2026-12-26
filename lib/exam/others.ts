/**
 * The registry of exams other than ALP.
 *
 * It imports nothing from lib/wt and must stay that way: lib/wt/categories.ts
 * is to ask this file about a kind it does not know itself, and the two
 * must never import each other in a circle.
 *
 * How the catalogue comes to know one more exam: write lib/exam/<id>.ts
 * with its tests (the next free hundred: 401 onward) and its kinds
 * ("<id>_<name>", where <id> is the slug of its test series), and add it to
 * OTHER_EXAMS below. The database allows every kind written that way and
 * ties it to its exam by the part before the underscore, so it needs no
 * step of its own (Section Controller and Metro had none).
 */

import { ASM } from "./asm";
import { METRO } from "./metro";
import { SC } from "./sc";
import type { ExamKind, ExamSpec, ExamTest } from "./types";

/** Every exam but ALP. ALP's own table is lib/wt/categories.ts and is always asked first. */
export const OTHER_EXAMS: readonly ExamSpec[] = [ASM, SC, METRO];

const KINDS = new Map<string, { exam: ExamSpec; kind: ExamKind }>();
const TESTS = new Map<number, { exam: ExamSpec; test: ExamTest }>();
for (const exam of OTHER_EXAMS) {
  for (const kind of exam.kinds) KINDS.set(kind.id, { exam, kind });
  for (const test of exam.tests) TESTS.set(test.key, { exam, test });
}

/** The kind, when the id belongs to an exam other than ALP. */
export function otherKind(id: string | null | undefined): ExamKind | undefined {
  return id ? KINDS.get(id)?.kind : undefined;
}
/** The exam a kind belongs to, when it is not ALP. */
export function otherExamOfKind(id: string | null | undefined): ExamSpec | undefined {
  return id ? KINDS.get(id)?.exam : undefined;
}
/** The test with this key, when it belongs to an exam other than ALP. */
export function otherTest(key: number | null | undefined): ExamTest | undefined {
  return key === null || key === undefined ? undefined : TESTS.get(key)?.test;
}
/** The exam with this id ("asm"), when it is not ALP. */
export function otherExam(id: string | null | undefined): ExamSpec | undefined {
  return OTHER_EXAMS.find((e) => e.id === id);
}
/** "Test 1 Intelligence Test बुद्धि परीक्षण": the label of the group on the tab and in the Exam Summary. */
export function groupLabel(test: ExamTest): string {
  return `Test ${test.order} ${test.title} ${test.hindi}`;
}
/** The tab's label: the group label cut to 20 characters, then three dots, as the hall does. */
export function tabLabel(test: ExamTest): string {
  const full = groupLabel(test);
  return full.length > 20 ? `${full.slice(0, 20)}...` : full;
}
