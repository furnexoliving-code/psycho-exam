import { redirect } from "next/navigation";
import { MocksView, type MockCard } from "@/components/student/MocksView";
import { isConfigured, panelHome, requireUser } from "@/lib/auth";
import { photoUrlOf } from "@/lib/photo";
import { examSettings } from "@/lib/settings";
import { currentMockStep, listPublishedMocks, mockResultsFor, mockSizes, mockStatus, scoreOutOf30 } from "@/lib/wt/mock";
import { accessFor, canSitMock } from "@/lib/packages";
import { mayTake } from "@/lib/series/rules";
import { mocksIn, studentScope } from "@/lib/series/student";
import { HallMocksView } from "@/components/hall/lists/HallMocksView";
import { examOfSeries, hallMocks } from "@/lib/hall/lists";

export default async function MocksPage({ searchParams }: { searchParams: Promise<{ show?: string }> }) {
  if (!isConfigured()) redirect("/dashboard");
  const profile = await requireUser("/mocks");
  if (profile.role !== "student" && profile.role !== "admin") redirect(panelHome(profile.role));
  const { show } = await searchParams;
  const filter = ["open", "upcoming", "done", "closed"].includes(show ?? "") ? (show as string) : "all";

  // Where the student pages read the test series, the Full Mocks are the
  // ones placed in this student's series, under their names and in their
  // order there; otherwise the old way: every published mock, by the package.
  const scope = await studentScope(profile);
  // A series of another exam (Station Master) has its own Full Mocks page: that exam's mocks, in its own words. Everything below is ALP's, as it was.
  const other = scope?.current ? await examOfSeries(scope.current) : undefined;
  if (scope?.current && other) return <HallMocksView profile={{ full_name: profile.full_name, photoUrl: photoUrlOf(profile) }} mocks={await hallMocks(scope, scope.current, other, profile.id)} />;
  const [published, results, inMock, exam, access] = await Promise.all([
    listPublishedMocks(),
    mockResultsFor(profile.id, 500),
    currentMockStep(profile.id),
    examSettings(),
    scope ? null : accessFor(profile.id, profile.role),
  ]);
  const inSeries = scope?.current ? await mocksIn(scope, scope.current, published) : null;
  const doors = new Map((inSeries?.rows ?? []).map((r) => [r.test.id, r]));
  const mocks = scope ? (inSeries?.rows ?? []).map((r) => r.test) : published;
  // Each mock's questions and minutes, for its line in the list.
  const sizes = await mockSizes(mocks);

  const cards: MockCard[] = mocks.map((mock) => {
    const mine = results.filter((r) => r.mockId === mock.id);
    const best = mine.reduce<(typeof mine)[number] | null>((b, r) => {
      const s = scoreOutOf30(r.tests) ?? -1;
      return b === null || s > (scoreOutOf30(b.tests) ?? -1) ? r : b;
    }, null);
    return {
      mock,
      status: mockStatus(mock),
      used: mine.length,
      latest: mine[0] ?? null,
      best,
      inProgress: inMock?.mock.id === mock.id,
      inPackage: scope ? mayTake(doors.get(mock.id)?.door ?? "hidden") : canSitMock(access!, mock),
      size: sizes.get(mock.id) ?? null,
      ...(scope ? { offer: inSeries?.offers.get(mock.id) ?? null, fresh: doors.get(mock.id)?.isNew ?? false } : {}),
    };
  });

  return (
    <MocksView
      profile={{ full_name: profile.full_name, photoUrl: photoUrlOf(profile) }}
      cards={cards}
      passT={exam.passT}
      filter={filter}
      hasPackage={scope ? inSeries?.holds ?? false : access!.all || access!.full.has("alp")}
      pack={scope ? inSeries?.offer ?? null : undefined}
      soon={inSeries?.soon}
    />
  );
}
