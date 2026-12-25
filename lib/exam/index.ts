/**
 * The questions the rest of the code asks about a kind of paper or an exam,
 * whichever exam it belongs to.
 *
 * ALP's own table (lib/wt/categories.ts) answers for ALP; the registry of
 * the other exams answers for theirs. A kind neither of them knows is
 * treated as ALP, exactly as it is today: old papers from before the
 * categories existed rely on those fallbacks.
 */

import { BATTERIES, CATEGORIES, HALL_ORDER, categoryKind } from "../wt/categories";
import { otherExam, otherExamOfKind, otherKind, otherTest } from "./others";
import type { Engine, HallShape } from "./types";

/** "asm" for a Station Master kind; "alp" for every ALP kind and for a kind nobody knows (as today). */
export function examOfKind(category: string | null | undefined): string {
  return otherExamOfKind(category)?.id ?? "alp";
}
/** True for every ALP kind and for a kind nobody knows: everything that behaves as it does today. */
export function isAlpKind(category: string | null | undefined): boolean {
  return otherKind(category) === undefined;
}
/** Which screen sits it. For ALP and unknown kinds: exactly categoryKind(). */
export function engineOf(category: string | null | undefined): Engine {
  return otherKind(category)?.engine ?? categoryKind(category);
}
export function shapeOf(category: string | null | undefined): HallShape | null {
  return otherKind(category)?.shape ?? null;
}
/** The number of the test a kind belongs to. ALP and unknown kinds: the battery, or 2, exactly as today. */
export function testKeyOf(category: string | null | undefined): number {
  const other = otherKind(category);
  if (other) return other.test;
  return CATEGORIES.find((c) => c.id === category)?.battery ?? 2;
}
/** False only for a kind whose test is not marked (Personality). */
export function isScoredKind(category: string | null | undefined): boolean {
  const other = otherKind(category);
  return other ? (otherTest(other.test)?.scored ?? true) : true;
}

export interface TestOfExam { key: number; order: number; title: string; hindi: string; scored: boolean }

/** The tests of an exam in the hall's order. "alp" (or anything unknown): the five batteries. */
export function testsOf(exam: string | null | undefined): TestOfExam[] {
  const other = otherExam(exam);
  if (other) return other.tests.map((t) => ({ key: t.key, order: t.order, title: t.title, hindi: t.hindi, scored: t.scored }));
  return HALL_ORDER.flatMap((id, i) => {
    const b = BATTERIES.find((x) => x.id === id);
    return b ? [{ key: b.id, order: i + 1, title: b.title, hindi: b.hindi, scored: true }] : [];
  });
}
/** The kinds of one test of an exam other than ALP, for the admin's lists. */
export function kindsOfTest(exam: string, testKey: number): { id: string; title: string }[] {
  return (otherExam(exam)?.kinds ?? []).filter((k) => k.test === testKey).map((k) => ({ id: k.id, title: k.title }));
}
