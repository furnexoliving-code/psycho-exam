import { after } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { homeCounts, ledgerCounts, profileCounts, withoutPackageCount } from "@/lib/admin-home";
import { formatDateTime, formatDayMonth, indianDay } from "@/lib/format-time";
import { TICK_LATE_MS, portalHealth, runTick } from "@/lib/health";
import { examOfKind, isAlpKind } from "@/lib/exam";
import { OTHER_EXAMS } from "@/lib/exam/others";
import { listPapersForAdmin } from "@/lib/wt/db";
import { REVIEW_VERSION, reviewVersion } from "@/lib/wt/counters";
import { listMocksForAdmin, mockStatus } from "@/lib/wt/mock";
import { recentActions } from "@/lib/audit";
import { openReportCount } from "@/lib/reports";
import { studentsWithoutPackage } from "@/lib/packages";
import { loadSeriesTree, sectionCounts } from "@/lib/series/store";
import { daysUntil, examSettings, reviewSettings } from "@/lib/settings";
import { BATTERIES } from "@/lib/wt/categories";
import { sectionOf, sectionsOfBattery } from "@/lib/wt/sections";
import { AdminHomeView, type HomeData } from "@/components/admin/AdminHomeView";

/** A Full Mock is over within these hours of its start: a sitting open for longer was left, not sat. */
const SITTING_HOURS = 6;

/**
 * The panel's front page: the counts that matter, the test series and
 * where each stands, what is live now, what needs a hand, which kinds of
 * test have papers, how the database is doing, and the things an admin
 * does most. Everything on it links to the page where it is done.
 *
 * On a database that has had supabase/review.sql, the day's figures come
 * from its ledger (a row a paper a day) and the students' from one pass
 * over the accounts; on one that has not, each is counted as before.
 */
export default async function AdminHome() {
  await requireAdmin("/admin");
  const supabase = createAdminClient();
  const now = Date.now();
  const today = indianDay(now);
  const dayStart = new Date(`${today}T00:00:00+05:30`).toISOString();
  const weekStart = new Date(now - 7 * 86400000).toISOString();
  const monthStart = new Date(`${today.slice(0, 7)}-01T00:00:00+05:30`).toISOString();
  const weekAhead = indianDay(now + 7 * 86400000);

  // Asked afresh here, so the card below says how the database stands now.
  const [version, review] = await Promise.all([reviewVersion(true), reviewSettings()]);
  const hasReview = version >= REVIEW_VERSION;
  // The ledger is trusted with the counts it feeds: switched off together.
  const ledger = hasReview && review.quickRank ? ledgerCounts(today) : Promise.resolve(null);
  const attemptsSince = async (since: string) => (await supabase.from("watch_attempts").select("id", { count: "exact", head: true }).gte("submitted_at", since)).count ?? 0;

  // The series and how many tests each holds. Null before supabase/series.sql; a failed read leaves the strip out
  // (the Test Series page says what is wrong) rather than take this page down.
  const seriesNow = loadSeriesTree()
    .then(async (tree) => (tree ? { tree, counts: (await sectionCounts()) ?? {} } : null))
    .catch(() => undefined);

  const [everyPaper, mocks, log, exam, students, attemptsToday, attemptsWeek, counts, satToday, openSittings, mocksToday, mocksQualifiedToday, reportCount, withoutPackage, paidToday, health, seriesData] =
    await Promise.all([
      listPapersForAdmin(),
      listMocksForAdmin(),
      recentActions(8),
      examSettings(),
      profileCounts({ dayStart, weekStart, today, weekAhead }, hasReview),
      ledger.then((l) => l?.today ?? attemptsSince(dayStart)),
      ledger.then((l) => l?.week ?? attemptsSince(weekStart)),
      // The day's students are the ledger's where it has them: the day's attempts are then not read for it.
      ledger.then((l) => homeCounts(l?.students === null || l?.students === undefined ? dayStart : null, monthStart)),
      ledger.then((l) => l?.students ?? null),
      // In progress: started within the hours a mock can take. A sitting left open for days is not somebody sitting.
      supabase.from("mock_sittings").select("id", { count: "exact", head: true }).is("submitted_at", null).gte("started_at", new Date(now - SITTING_HOURS * 3600000).toISOString()),
      supabase.from("mock_results").select("id", { count: "exact", head: true }).gte("submitted_at", dayStart),
      supabase.from("mock_results").select("id", { count: "exact", head: true }).gte("submitted_at", dayStart).eq("qualified", true),
      openReportCount(),
      (hasReview ? withoutPackageCount() : Promise.resolve(null)).then(async (n) => n ?? (await studentsWithoutPackage()).length),
      supabase.from("orders").select("id", { count: "exact", head: true }).eq("status", "paid").gte("paid_at", dayStart),
      hasReview ? portalHealth() : Promise.resolve(null),
      seriesNow,
    ]);

  // The light job is the database's own, every ten minutes. Where it has not run (no scheduler, or the job was removed),
  // a visit to this page runs it once the answer has gone out, so the counts and the night's chores still move.
  if (health && (!health.tick || now - new Date(health.tick.at).getTime() > TICK_LATE_MS)) {
    after(async () => {
      await runTick();
    });
  }

  const live = mocks.filter((m) => mockStatus(m) === "live");
  const scheduled = mocks.filter((m) => mockStatus(m) === "scheduled");
  const closed = mocks.filter((m) => mockStatus(m) === "closed");
  // The counts of this page are ALP's, as they were before another exam had papers. The drafts of every other exam get a line of their own.
  const papers = everyPaper.filter((p) => isAlpKind(p.category));
  const otherDrafts = everyPaper.filter((p) => !isAlpKind(p.category) && !p.isPublished);
  const drafts = papers.filter((p) => !p.isPublished);
  const empty = papers.filter((p) => p.isPublished && p.questionCount === 0);

  // Published papers per kind of test, in the hall's order: where the
  // students still see "coming soon".
  const published = papers.filter((p) => p.isPublished && !p.mockOnly);
  const coverage = BATTERIES.map((b) => ({
    battery: b.id,
    title: b.title,
    kinds: sectionsOfBattery(b.id).map((s) => ({
      code: s.code,
      name: s.name,
      published: published.filter((p) => sectionOf(p.series, p.category)?.code === s.code).length,
    })),
  }));

  const attention: HomeData["attention"] = [];
  if (reportCount > 0) attention.push({ text: `${reportCount} question${reportCount === 1 ? "" : "s"} flagged by students as wrong`, href: "/admin/reports", label: "Reports →", tone: "warn" });
  if (withoutPackage) attention.push({ text: `${withoutPackage} active student${withoutPackage === 1 ? " has" : "s have"} no package: only the free tests are open to them`, href: "/admin/students?pkg=none", label: "Students →", tone: "warn" });
  if (empty.length) attention.push({ text: `${empty.length} published paper${empty.length === 1 ? " has" : "s have"} no questions: ${empty.slice(0, 3).map((p) => p.displayName).join(", ")}${empty.length > 3 ? " …" : ""}`, href: "/admin/papers", label: "Papers →", tone: "warn" });
  if (students.expiring7 > 0) attention.push({ text: `${students.expiring7} account${students.expiring7 === 1 ? "" : "s"} expire${students.expiring7 === 1 ? "s" : ""} within 7 days`, href: "/admin/students", label: "Students →", tone: "info" });
  if (drafts.length) attention.push({ text: `${drafts.length} paper${drafts.length === 1 ? " is" : "s are"} still a draft`, href: "/admin/papers", label: "Papers →", tone: "info" });
  for (const other of OTHER_EXAMS) {
    const mine = otherDrafts.filter((p) => examOfKind(p.category) === other.id);
    if (mine.length) attention.push({ text: `${mine.length} ${other.short} paper${mine.length === 1 ? " is a draft" : "s are drafts"}: students cannot see ${mine.length === 1 ? "it" : "them"} yet`, href: `/admin/papers?exam=${other.id}`, label: "Papers →", tone: "info" });
  }
  const emptyMocks = mocks.filter((m) => m.isPublished && m.paperIds.length < 5);
  if (emptyMocks.length) attention.push({ text: `${emptyMocks.map((m) => m.name).join(", ")}: fewer than 5 tests`, href: "/admin/mocks", label: "Mocks →", tone: "warn" });
  if ((openSittings.count ?? 0) > 0) attention.push({ text: `${openSittings.count} Full Mock sitting${openSittings.count === 1 ? "" : "s"} in progress right now`, href: "/admin/mocks", label: "Mocks →", tone: "info" });
  // A date gone by still shows on the students' pages until it is moved or cleared.
  const examIn = exam.examDate ? daysUntil(exam.examDate, today) : null;
  if (exam.examDate && examIn !== null && examIn < 0) attention.push({ text: `The exam date (${formatDayMonth(exam.examDate)}) has passed, and students still see it. Set the next date, or clear it`, href: "/admin/team", label: "Settings →", tone: "info" });

  const series: HomeData["series"] = seriesData
    ? seriesData.tree
        .filter((s) => !s.archived)
        .map((s) => {
          const sections = s.sections.filter((x) => !x.archived);
          const held = sections.map((x) => ({ free: x.isFree, count: seriesData.counts[x.id] }));
          return {
            slug: s.slug,
            name: s.name,
            kind: s.kind,
            status: s.status,
            own: s.audience === "own",
            sections: sections.length,
            tests: held.reduce((n, h) => n + (h.count?.tests ?? 0), 0),
            // In a free section every test is free, marked so or not.
            free: held.reduce((n, h) => n + (h.free ? (h.count?.tests ?? 0) : (h.count?.free ?? 0)), 0),
          };
        })
    : seriesData;

  const data: HomeData = {
    today,
    examDate: exam.examDate,
    examIn,
    series,
    students: {
      total: students.total,
      active: students.active,
      newWeek: students.newWeek,
      seenToday: students.seenToday,
      satToday: satToday ?? counts.studentsToday,
      withoutPackage,
      expiring7: students.expiring7,
    },
    papers: { total: papers.length, published: papers.length - drafts.length, drafts: drafts.length, empty: empty.length },
    mocks: {
      total: mocks.length,
      live: live.length,
      scheduled: scheduled.length,
      closed: closed.length,
      openSittings: openSittings.count ?? 0,
      finishedToday: mocksToday.count ?? 0,
      qualifiedToday: mocksQualifiedToday.count ?? 0,
    },
    attempts: { today: attemptsToday, week: attemptsWeek },
    money: { monthInr: counts.paidMonth.inr, monthOrders: counts.paidMonth.orders, todayOrders: paidToday.count ?? 0 },
    reports: reportCount,
    passT: exam.passT,
    liveMocks: [...live, ...scheduled].map((m) => ({
      slug: m.slug,
      name: m.name,
      window: m.closesAt ? `till ${formatDateTime(m.closesAt)}` : m.opensAt && mockStatus(m) === "scheduled" ? `from ${formatDateTime(m.opensAt)}` : "open",
      satBy: counts.mockStudents.get(m.id) ?? 0,
      status: mockStatus(m) === "live" ? "live" : "scheduled",
    })),
    coverage,
    attention,
    log: log.map((row) => ({ id: String(row.id), at: row.at, actor: row.actor_name || "", action: row.action, details: row.details })),
    health: { review: health, installed: hasReview, quickRank: review.quickRank, diskGb: review.diskGb, now },
  };

  return <AdminHomeView d={data} />;
}
