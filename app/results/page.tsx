import { redirect } from "next/navigation";
import { ResultsView } from "@/components/dashboard/ResultsView";
import { isConfigured, panelHome, requireUser } from "@/lib/auth";
import { studentScope } from "@/lib/series/student";
import { photoUrlOf } from "@/lib/photo";
import { examSettings } from "@/lib/settings";
import { isAlpKind } from "@/lib/exam";
import { HallResultsView } from "@/components/hall/lists/HallResultsView";
import { examOfSeries, hallLists, hallMocks } from "@/lib/hall/lists";
import { attemptsFor } from "@/lib/wt/history";
import { mockResultsFor } from "@/lib/wt/mock";

export default async function ResultsPage({ searchParams }: { searchParams: Promise<{ battery?: string }> }) {
  if (!isConfigured()) redirect("/dashboard");
  const profile = await requireUser("/results");
  // For the header: which test series are this student's (null: the old way).
  const scope = await studentScope(profile);
  if (profile.role !== "student" && profile.role !== "admin") redirect(panelHome(profile.role));
  // A series of another exam (Station Master) has its own list of results. Everything below is ALP's, as it was.
  const other = scope?.current ? await examOfSeries(scope.current) : undefined;
  if (scope?.current && other) {
    const [lists, mocks] = await Promise.all([hallLists(scope, scope.current, other, profile.id), hallMocks(scope, scope.current, other, profile.id)]);
    return <HallResultsView profile={{ full_name: profile.full_name, photoUrl: photoUrlOf(profile) }} lists={lists} mocks={mocks} />;
  }
  const { battery: raw } = await searchParams;
  const battery = [1, 2, 3, 4, 5].includes(Number(raw)) ? Number(raw) : 0;

  const [mockResults, attempts, exam] = await Promise.all([mockResultsFor(profile.id, 100), attemptsFor(profile.id, 300), examSettings()]);
  return (
    <ResultsView
      profile={{ full_name: profile.full_name, photoUrl: photoUrlOf(profile) }}
      mockResults={mockResults}
      // This view sorts attempts into ALP's five tests: an attempt on a paper of another exam is not its to show.
      attempts={attempts.filter((a) => isAlpKind(a.category))}
      battery={battery}
      passT={exam.passT}
    />
  );
}
