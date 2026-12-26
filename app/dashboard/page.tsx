import { redirect } from "next/navigation";
import { indianDay } from "@/lib/format-time";
import { examSettings } from "@/lib/settings";
import { activeNotices, listNotices } from "@/lib/notices";
import { SiteHeader } from "@/components/SiteHeader";
import { Suspense } from "react";
import { DashboardView, LeaderBoard } from "@/components/dashboard/DashboardView";
import { photoUrlOf } from "@/lib/photo";
import { isConfigured, panelHome, requireUser } from "@/lib/auth";
import { hiddenBatteries, openToStudents } from "@/lib/wt/visibility";
import { listPublishedPapers } from "@/lib/wt/db";
import { allowancesFromRows } from "@/lib/wt/attempts";
import { batteryProgressWithAttempts } from "@/lib/wt/progress";
import { currentMockStep, listPublishedMocks, mockLeaderboard, mockResultsFor } from "@/lib/wt/mock";
import { accessFor, canPractice } from "@/lib/packages";
import { mocksIn, papersIn, studentScope } from "@/lib/series/student";
import { HallDashboardView } from "@/components/hall/lists/HallDashboardView";
import { examOfSeries, hallLists, hallMocks } from "@/lib/hall/lists";

export default async function DashboardPage() {
  if (!isConfigured()) {
    return (
      <div className="flex min-h-screen flex-col bg-gray-50">
        <SiteHeader />
        <main className="mx-auto w-full max-w-2xl flex-1 px-5 py-10">
          <div className="rounded border border-amber-300 bg-amber-50 p-5 text-[14px] text-amber-900">
            <p className="font-semibold">Accounts are not set up yet.</p>
          </div>
        </main>
      </div>
    );
  }

  const profile = await requireUser();
  // A helper account has one job, and its page is in the panel.
  if (profile.role !== "student" && profile.role !== "admin") redirect(panelHome(profile.role));

  const now = Date.now();
  const today = indianDay(now);
  const dayStart = new Date(`${today}T00:00:00+05:30`).toISOString();

  // Everything in one round. The student's attempts are read once and
  // serve both the progress figures and the attempts left per paper; the
  // mocks finished today are counted from the results already in hand.
  // The leaderboard streams in on its own after the page, under the
  // Suspense boundary.
  const [allPapers, scope] = await Promise.all([listPublishedPapers(), studentScope(profile)]);
  // A series of another exam (Station Master) has its own dashboard: the
  // tests of that exam and what the student has done on them. Everything
  // below is ALP's, as it was.
  const other = scope?.current ? await examOfSeries(scope.current) : undefined;
  if (scope?.current && other) {
    const [lists, notices, mocks] = await Promise.all([hallLists(scope, scope.current, other, profile.id, now), listNotices(), hallMocks(scope, scope.current, other, profile.id, now)]);
    return <HallDashboardView profile={{ full_name: profile.full_name, photoUrl: photoUrlOf(profile) }} lists={lists} notices={activeNotices(notices, today)} mocks={mocks} />;
  }
  const [hidden, { progress, attempts }, publishedMocks, mockResults, inMock, exam, allNotices, access] = await Promise.all([
    hiddenBatteries(),
    batteryProgressWithAttempts(profile.id),
    listPublishedMocks(),
    mockResultsFor(profile.id, 30),
    currentMockStep(profile.id),
    examSettings(),
    listNotices(),
    scope ? null : accessFor(profile.id, profile.role),
  ]);
  const allowances = allowancesFromRows(allPapers, attempts);
  const mocksToday = mockResults.filter((r) => Date.parse(r.submittedAt) >= Date.parse(dayStart)).length;
  // Papers of a battery the admin has not opened yet are not on offer, and
  // none are without the sectional package.
  const onOffer = allPapers.filter((p) => openToStudents(p.category, hidden));
  // Where the student pages read the test series: the papers and Full Mocks
  // of this student's series, and the ones among them they may sit.
  const [seriesPapers, seriesMocks] = scope?.current ? await Promise.all([papersIn(scope, scope.current, onOffer, now), mocksIn(scope, scope.current, publishedMocks, now)]) : [null, null];
  const practice = scope ? (seriesPapers !== null && (seriesPapers.holds || seriesPapers.takeable.length > 0)) : canPractice(access!, "alp");
  const papers = scope ? (seriesPapers?.takeable ?? []) : practice ? onOffer : [];
  const mocks = scope ? (seriesMocks?.rows ?? []).map((r) => r.test) : publishedMocks;
  const full = scope ? seriesMocks?.holds ?? false : access!.all || access!.full.has("alp");
  const newest = mockResults[0] ?? null;

  return (
    <DashboardView
      profile={{ id: profile.id, full_name: profile.full_name, phone: profile.phone, photoUrl: photoUrlOf(profile) }}
      now={now}
      today={today}
      notices={activeNotices(allNotices, today)}
      papers={papers}
      hidden={hidden}
      progress={progress}
      mocks={mocks}
      mockResults={mockResults}
      inMock={inMock}
      exam={exam}
      mocksToday={mocksToday}
      allowances={allowances}
      leadersSlot={
        newest ? (
          <Suspense fallback={null}>
            <Leaders mockId={newest.mockId} mockName={newest.mockName} mockSlug={newest.mockSlug} myId={profile.id} />
          </Suspense>
        ) : null
      }
      access={{ sectional: practice, full }}
      cbt={scope?.cbt?.status === "live"}
    />
  );
}

/** The newest mock's leaderboard, fetched after the page has gone out: it is the slowest read and the least urgent. */
async function Leaders({ mockId, mockName, mockSlug, myId }: { mockId: string; mockName: string; mockSlug: string; myId: string }) {
  const leaders = await mockLeaderboard(mockId, 5);
  if (leaders.length === 0) return null;
  return <LeaderBoard leaders={leaders} mockName={mockName} mockSlug={mockSlug} myId={myId} />;
}
