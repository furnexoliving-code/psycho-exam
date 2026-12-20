import type { Metadata } from "next";
import { CbtListView } from "@/components/cbt/CbtListView";
import { requireUser } from "@/lib/auth";
import { STUDENTS_MIN } from "@/lib/cbt/rules";
import { attemptsOf, holdsPackage, listPublishedTests, stillRunning, studentCounts, type CbtAttemptSummary } from "@/lib/cbt/store";
import type { CbtListItem, CbtTest } from "@/lib/cbt/types";
import { accessFor } from "@/lib/packages";
import { photoUrlOf } from "@/lib/photo";

export const metadata: Metadata = {
  title: "CBT Practice Tests | KAUTILYA CLASSES",
  robots: { index: false, follow: false },
};

/**
 * The CBT practice tests on offer, one card each, with what this student
 * has done on each of them.
 */
export default async function CbtListPage() {
  const profile = await requireUser("/cbt");
  const student = { name: profile.full_name || "Candidate", photoUrl: photoUrlOf(profile) };

  // The tests come from the shared cache. With none published there is
  // nothing to ask the database about, and the view says so.
  const tests = await listPublishedTests();
  if (tests.length === 0) return <CbtListView student={student} items={[]} />;

  // Side by side: this student's attempts (one read), the count of students
  // on each test (cached), and, only when a paid test is listed, what the
  // student holds (one read, used for every paid card).
  const [attempts, counts, access] = await Promise.all([
    attemptsOf(profile.id),
    studentCounts(),
    tests.some((t) => t.access === "paid") ? accessFor(profile.id, profile.role) : null,
  ]);
  const paidOpen = access !== null && holdsPackage(access);

  const items = tests.map((test) =>
    cardOf(
      test,
      attempts.filter((a) => a.testId === test.id),
      test.access === "paid" && !paidOpen,
      counts[test.id] ?? 0,
    ),
  );
  return <CbtListView student={student} items={items} />;
}

/** One test's card: the test, and this student's attempts at it (newest first) summed up. */
function cardOf(test: CbtTest, mine: CbtAttemptSummary[], locked: boolean, students: number): CbtListItem {
  const finished = mine.filter((a) => a.submittedAt !== null);
  // The highest score; between equal scores the earlier attempt, which got there first.
  const best = finished.reduce<CbtAttemptSummary | null>((top, a) => (top === null || a.score >= top.score ? a : top), null);
  return {
    test,
    locked,
    open: mine.some((a) => stillRunning(a)),
    attempts: finished.length,
    best: best ? { attemptId: best.id, score: best.score, maxScore: best.maxScore, at: best.submittedAt ?? best.startedAt } : null,
    // A small count is not shown: "3 students" tells a student nothing.
    students: students >= STUDENTS_MIN ? students : null,
  };
}
