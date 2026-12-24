import type { Metadata } from "next";
import { CbtListView } from "@/components/cbt/CbtListView";
import { requireUser } from "@/lib/auth";
import { STUDENTS_MIN } from "@/lib/cbt/rules";
import { attemptsOf, holdsPackage, listPublishedTests, stillRunning, studentCounts, type CbtAttemptSummary } from "@/lib/cbt/store";
import type { CbtListItem, CbtTest } from "@/lib/cbt/types";
import { accessFor } from "@/lib/packages";
import { cbtIn, studentScope } from "@/lib/series/student";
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
  const published = await listPublishedTests();
  // Where the student pages read the test series: the tests placed in the
  // CBT series this student may enter, named and ordered as there.
  const scope = await studentScope(profile);
  const inSeries = scope?.cbt ? await cbtIn(scope, scope.cbt, published) : null;
  const heading = scope?.cbt ? { title: scope.cbt.name, hindi: scope.cbt.nameHi } : undefined;
  const tests = scope ? (inSeries?.rows ?? []).map((r) => r.test) : published;
  if (tests.length === 0) return <CbtListView student={student} items={[]} heading={heading} soon={inSeries?.soon} />;
  const doors = new Map((inSeries?.rows ?? []).map((r) => [r.test.id, r]));

  // Side by side: this student's attempts (one read), the count of students
  // on each test (cached), and, only when a paid test is listed, what the
  // student holds (one read, used for every paid card).
  const [attempts, counts, access] = await Promise.all([
    attemptsOf(profile.id),
    studentCounts(),
    !scope && tests.some((t) => t.access === "paid") ? accessFor(profile.id, profile.role) : null,
  ]);
  const paidOpen = access !== null && holdsPackage(access);

  const items = tests.map((test) => {
    const card = cardOf(
      test,
      attempts.filter((a) => a.testId === test.id),
      scope ? doors.get(test.id)?.door === "locked" : test.access === "paid" && !paidOpen,
      counts[test.id] ?? 0,
    );
    return scope ? { ...card, offer: inSeries?.offers.get(test.id) ?? null, fresh: doors.get(test.id)?.isNew ?? false } : card;
  });
  return <CbtListView student={student} items={items} heading={heading} soon={inSeries?.soon} />;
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
