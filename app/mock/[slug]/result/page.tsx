import Link from "@/components/Link";
import { notFound } from "next/navigation";
import { StudentHeader } from "@/components/StudentHeader";
import { BTN_GO, EmptyState, LINK_GO, PAGE, WRAP } from "@/components/student/ui";
import { photoUrlOf } from "@/lib/photo";
import { requireUser } from "@/lib/auth";
import { formatDateTime } from "@/lib/format-time";
import { BATTERIES, BATTERIES_IN_HALL_ORDER } from "@/lib/wt/categories";
import { latestMockResult, loadMock, mockLeaderboard, mockMinutes, mockStanding } from "@/lib/wt/mock";
import { MockScorecard } from "@/components/MockScorecard";
import { ScorecardOffer } from "@/components/ScorecardOffer";
import { accessFor, canPractice, listPackages } from "@/lib/packages";
import { packageShelves, papersIn, studentScope } from "@/lib/series/student";
import { listPublishedPapers } from "@/lib/wt/db";
import { batteryOf } from "@/lib/wt/series";
import { hiddenBatteries, openToStudents } from "@/lib/wt/visibility";
import { HallMockResult } from "@/components/hall/lists/HallMockResult";
import { otherExam } from "@/lib/exam/others";

/** The scorecard: every test's T-score, the composite, the verdict and the percentile. */
export default async function MockResultPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const who = await requireUser(`/mock/${slug}/result`);
  const loaded = await loadMock(slug);
  if (!loaded) notFound();
  const { mock, papers } = loaded;

  // Where the student pages read the test series: this student's series,
  // whose practice sections and packages the offer below speaks of.
  const scope = await studentScope(who);
  const series = scope?.current ?? null;
  const result = await latestMockResult(mock.id, who.id);

  // A mock of another exam (Station Master) has its own scorecard: its own
  // tests, no mark out of 30, and a test that is not marked outside the
  // verdict. Everything below is ALP's, as it was.
  const other = otherExam(mock.exam);
  if (other) {
    if (!result) {
      if (who.role === "student" && !scope) notFound();
      return (
        <div className={PAGE}>
          <StudentHeader name={who.full_name || "Candidate"} active="mocks" photoUrl={photoUrlOf(who)} />
          <main className={`${WRAP} flex-1 pb-8 pt-4`}>
            <EmptyState emoji="⏳" title="You have not finished this mock yet." hindi="आपने यह मॉक अभी तक पूरा नहीं किया है।" text="The scorecard shows here after the last test.">
              <Link href={`/mock/${slug}`} className={BTN_GO}>
                Open it
              </Link>
            </EmptyState>
          </main>
        </div>
      );
    }
    return (
      <div className={PAGE}>
        <StudentHeader name={who.full_name || "Candidate"} active="mocks" photoUrl={photoUrlOf(who)} />
        <HallMockResult exam={other} mockName={mock.name} mockSlug={slug} candidate={who.full_name || "Candidate"} when={formatDateTime(result.submittedAt)} cutOffT={mock.cutOffT} result={result} standing={await mockStanding(mock.id, who.id)} />
      </div>
    );
  }
  const [standing, leaders, access] = result
    ? await Promise.all([mockStanding(mock.id, who.id), mockLeaderboard(mock.id, 10), scope ? null : accessFor(who.id, who.role)])
    : [null, [], null];
  const holdsPapers = scope ? scope.access.all || (series?.sections ?? []).some((x) => !x.archived && x.holds === "paper" && scope.access.sections.has(x.id)) : access ? canPractice(access, "alp") : true;
  const hasFull = scope ? scope.access.all || (series?.sections ?? []).some((x) => !x.archived && x.holds === "mock" && scope.access.sections.has(x.id)) : access ? access.all || access.full.has("alp") : true;

  // Without the practice papers, the scorecard ends with the way to them:
  // the weakest test by name, and how many papers the portal has for it.
  let offer: React.ReactNode = null;
  if (result && !holdsPapers && (!scope || series)) {
    // The packages on sale that open this series' practice papers, in the
    // order of the packages page (the student's own series first): the card
    // never names a package that would not open the papers it counts.
    const paperSections = new Set((series?.sections ?? []).filter((x) => !x.archived && x.holds === "paper").map((x) => x.id));
    const [packages, published, hidden] = await Promise.all([
      scope ? packageShelves(scope).then((x) => x.shelves.flatMap((shelf) => shelf.packages).filter((p) => (scope.ticks[p.id] ?? []).some((id) => paperSections.has(id)))) : listPackages("alp"),
      listPublishedPapers(),
      hiddenBatteries(),
    ]);
    const onOffer = published.filter((p) => !p.mockOnly && openToStudents(p.category, hidden));
    const papers = scope && series ? (await papersIn(scope, series, onOffer)).rows.map((r) => r.test) : onOffer;
    const measured = result.tests.filter((t) => t.tScore !== null);
    const weakest = (measured.length ? measured : result.tests).reduce<(typeof result.tests)[number] | null>((w, t) => (w === null || (t.tScore ?? 0) < (w.tScore ?? 0) ? t : w), null);
    const battery = weakest?.battery ?? null;
    const papersForIt = battery === null ? 0 : papers.filter((p) => !p.mockOnly && openToStudents(p.category, hidden) && batteryOf(p.category) === battery).length;
    const sectional = packages.find((p) => p.kind === "sectional") ?? null;
    const combo = packages.find((p) => p.kind === "combo") ?? null;
    const name = battery === null ? weakest?.name ?? "" : (BATTERIES.find((b) => b.id === battery)?.title ?? weakest?.name ?? "");
    offer = (
      <ScorecardOffer
        weakest={weakest ? { name, tScore: weakest.tScore } : null}
        papersForIt={papersForIt}
        cutOffT={mock.cutOffT}
        sectional={sectional ? { name: sectional.name, priceInr: sectional.priceInr } : null}
        combo={combo ? { name: combo.name, priceInr: combo.priceInr } : null}
        hasFull={hasFull}
      />
    );
  }

  return (
    <div className={PAGE}>
      <div className="no-print">
        <StudentHeader name={who.full_name || "Candidate"} active="mocks" photoUrl={photoUrlOf(who)} />
      </div>
      <main className={`${WRAP} flex-1 pb-8 pt-2 sm:pt-3`}>
        <Link href="/dashboard" className={`min-h-[44px] ${LINK_GO}`}>
          ← Dashboard
        </Link>

        {!result ? (
          <div className="mt-1">
            <EmptyState
              emoji="⏳"
              title="You have not finished this mock yet."
              hindi="आपने यह मॉक अभी तक पूरा नहीं किया है।"
              text={
                <span className="font-semibold text-brand-navy">
                  Whenever you are ready.{" "}
                  <span className="font-medium text-gray-500" lang="hi">
                    जब भी आप तैयार हों।
                  </span>
                </span>
              }
            >
              <Link href={`/mock/${slug}`} className={BTN_GO}>
                Open it
              </Link>
            </EmptyState>
          </div>
        ) : (
          <MockScorecard
            mockName={mock.name}
            mockSlug={slug}
            candidate={who.full_name || "Candidate"}
            rollNo={who.roll_no}
            when={formatDateTime(result.submittedAt)}
            cutOffT={mock.cutOffT}
            allowedMin={mockMinutes(mock, papers)}
            result={result}
            standing={standing}
            leaders={leaders}
            batteries={BATTERIES_IN_HALL_ORDER.map((b) => ({ id: b.id, title: b.title }))}
            myId={who.id}
          />
        )}
        {offer}
      </main>
    </div>
  );
}
