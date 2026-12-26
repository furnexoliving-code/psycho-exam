import { notFound, redirect } from "next/navigation";
import { SeriesView, type PaperStat } from "@/components/student/SeriesView";
import { isConfigured, panelHome, requireUser } from "@/lib/auth";
import { photoUrlOf } from "@/lib/photo";
import { allowancesFromRows } from "@/lib/wt/attempts";
import { listPublishedPapers } from "@/lib/wt/db";
import { attemptRecordsFor } from "@/lib/wt/history";
import { paperBestTFromRows } from "@/lib/wt/progress";
import { examSettings } from "@/lib/settings";
import { STAGES } from "@/lib/wt/plan";
import { findSeries, groupPapers } from "@/lib/wt/series";
import { hiddenBatteries, openToStudents } from "@/lib/wt/visibility";
import { accessFor, canPractice } from "@/lib/packages";
import { papersIn, studentScope } from "@/lib/series/student";
import { examOfSeries } from "@/lib/hall/lists";

export default async function SeriesPage({ params }: { params: Promise<{ battery: string; series: string }> }) {
  if (!isConfigured()) redirect("/dashboard");
  const { battery: rawBattery, series: slug } = await params;
  const battery = Number(rawBattery);
  const profile = await requireUser(`/practice/${rawBattery}/${slug}`);
  if (profile.role !== "student" && profile.role !== "admin") redirect(panelHome(profile.role));

  const scope = await studentScope(profile);
  // A series of another exam (Station Master) lists its papers on the practice page itself.
  if (scope?.current && (await examOfSeries(scope.current))) redirect("/practice");
  const [allPapers, hidden, access] = await Promise.all([listPublishedPapers(), hiddenBatteries(), scope ? null : accessFor(profile.id, profile.role)]);
  const onOffer = allPapers.filter((p) => openToStudents(p.category, hidden));
  // Where the pages read the test series: the papers placed in this
  // student's series. A paper still locked is listed with its lock.
  const inSeries = scope?.current ? await papersIn(scope, scope.current, onOffer) : null;
  if (scope ? !inSeries || (!inSeries.holds && inSeries.takeable.length === 0) : !canPractice(access!, "alp")) redirect("/practice");
  if (hidden.includes(battery)) notFound();
  const papers = scope ? (inSeries?.rows ?? []).map((r) => r.test) : onOffer;
  const list = groupPapers(papers).get(battery) ?? [];
  const series = findSeries(list, slug);
  if (!series) notFound();

  // The student's attempts on this series are read once, newest first, and
  // serve the attempts left, each paper's figures and its best T-score.
  const [attempts, exam] = await Promise.all([
    attemptRecordsFor(profile.id, 3000, series.papers.map((p) => p.id)),
    examSettings(),
  ]);
  const allowances = allowancesFromRows(series.papers, attempts);
  const bestT = await paperBestTFromRows(attempts);
  const stats = new Map<string, PaperStat>();
  for (const p of series.papers) {
    const mine = attempts.filter((a) => a.paper_id === p.id);
    stats.set(p.id, {
      sat: mine.length,
      bestMarks: mine.length ? Math.max(...mine.map((a) => a.marks)) : null,
      total: mine[0]?.total ?? null,
      lastAt: mine[0]?.submitted_at ?? null,
      bestT: bestT.get(p.id) ?? null,
    });
  }

  return (
    <SeriesView
      profile={{ full_name: profile.full_name, photoUrl: photoUrlOf(profile) }}
      series={series}
      allowances={allowances}
      stats={stats}
      siblings={list.map((s) => ({ name: s.name, slug: s.slug }))}
      stages={{ pass: exam.passT, average: STAGES.average, target: exam.targetT }}
      marks={inSeries ? new Map(inSeries.rows.map((r) => [r.test.id, { free: r.free, fresh: r.isNew, locked: r.door === "locked", offer: inSeries.offers.get(r.test.id) ?? null }])) : undefined}
    />
  );
}
