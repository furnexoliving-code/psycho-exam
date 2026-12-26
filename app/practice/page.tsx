import { redirect } from "next/navigation";
import { PracticeView } from "@/components/student/PracticeView";
import { isConfigured, panelHome, requireUser } from "@/lib/auth";
import { photoUrlOf } from "@/lib/photo";
import { examSettings } from "@/lib/settings";
import { listPublishedPapers } from "@/lib/wt/db";
import { batteryProgressWithAttempts, paperBestTFromRows } from "@/lib/wt/progress";
import { groupPapers } from "@/lib/wt/series";
import { hiddenBatteries, openToStudents } from "@/lib/wt/visibility";
import { STAGES } from "@/lib/wt/plan";
import { accessFor, canPractice } from "@/lib/packages";
import { papersIn, studentScope } from "@/lib/series/student";
import { HallPracticeView } from "@/components/hall/lists/HallPracticeView";
import { examOfSeries, hallLists } from "@/lib/hall/lists";

export default async function PracticePage() {
  if (!isConfigured()) redirect("/dashboard");
  const profile = await requireUser("/practice");
  if (profile.role !== "student" && profile.role !== "admin") redirect(panelHome(profile.role));

  // Where the student pages read the test series, the papers are the ones
  // placed in this student's series, under their names and in their order
  // there; otherwise the old way: every published paper, by the package.
  const scope = await studentScope(profile);
  // A series of another exam (Station Master) has its own page: the tests
  // of that exam and their papers. Everything below is ALP's, as it was.
  const other = scope?.current ? await examOfSeries(scope.current) : undefined;
  if (scope?.current && other) {
    return <HallPracticeView profile={{ full_name: profile.full_name, photoUrl: photoUrlOf(profile) }} lists={await hallLists(scope, scope.current, other, profile.id)} />;
  }
  // The student's attempts are read once, newest first, and serve the
  // progress figures, which papers were sat and when, and each paper's best.
  const [allPapers, hidden, { progress, attempts }, exam, access] = await Promise.all([
    listPublishedPapers(),
    hiddenBatteries(),
    batteryProgressWithAttempts(profile.id),
    examSettings(),
    scope ? null : accessFor(profile.id, profile.role),
  ]);
  const onOffer = allPapers.filter((p) => openToStudents(p.category, hidden));
  const inSeries = scope?.current ? await papersIn(scope, scope.current, onOffer) : null;
  // Without a package that opens them the whole page still shows, every
  // test the hall gives with its count and clock, but each card leads to
  // the packages instead of its papers. (A series with free papers opens
  // those to everyone; the rest stay locked inside each test's list.)
  const locked = scope ? !inSeries || (!inSeries.holds && inSeries.takeable.length === 0) : !canPractice(access!, "alp");
  const papers = scope ? (inSeries?.rows ?? []).map((r) => r.test) : onOffer;
  const offered = new Set(papers.map((p) => p.id));
  const mine = attempts.filter((a) => offered.has(a.paper_id));
  const sat = new Set(mine.map((a) => a.paper_id));
  // When each paper was last sat: the attempts come newest first.
  const lastAt = new Map<string, string>();
  for (const a of mine) {
    if (!lastAt.has(a.paper_id)) lastAt.set(a.paper_id, a.submitted_at);
  }
  // The best T-score of each paper sat, so every test type can show its own.
  const bestT = await paperBestTFromRows(mine);

  return (
    <PracticeView
      profile={{ full_name: profile.full_name, photoUrl: photoUrlOf(profile) }}
      groups={groupPapers(papers)}
      hidden={hidden}
      progress={progress}
      sat={sat}
      bestT={bestT}
      lastAt={lastAt}
      now={Date.now()}
      examDate={exam.examDate}
      stages={{ pass: exam.passT, average: STAGES.average, target: exam.targetT }}
      locked={locked}
      pack={scope ? (inSeries && !inSeries.holds ? inSeries.offer : null) : undefined}
      soon={inSeries?.soon}
    />
  );
}
