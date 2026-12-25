import Link from "@/components/Link";
import { formatDate, formatDateTime, formatDayMonth } from "@/lib/format-time";
import { brand } from "@/lib/fonts/brand";
import { LAUNCH } from "@/lib/launch";
import { daysUntil, type ExamSettings } from "@/lib/settings";
import type { Notice } from "@/lib/notices";
import { StudentHeader } from "@/components/StudentHeader";
import { CbtCard } from "@/components/dashboard/CbtCard";
import { NoticeBoard } from "@/components/dashboard/NoticeBoard";
import { BlockTitle, BTN_GO, BTN_LINE, BTN_NAVY, CARD, LINK_GO, Meter, PAGE, Pill, StatRow, Tricolour, WRAP } from "@/components/student/ui";
import { BATTERIES, CATEGORIES } from "@/lib/wt/categories";
import type { PaperSummary } from "@/lib/wt/db";
import type { AttemptAllowance } from "@/lib/wt/attempts";
import type { BatteryProgress } from "@/lib/wt/progress";
import { planFor, readiness, STAGES, type PlanRow } from "@/lib/wt/plan";
import { mockStatus, scoreOutOf30, type LeaderRow, type MockResult, type MockStatus, type MockStep, type MockTest } from "@/lib/wt/mock";

/**
 * The student's dashboard, drawn from what the page loaded. Everything
 * here is arithmetic and markup: no database, so the same screen can be
 * drawn from made-up figures to look at.
 */
export interface DashboardInput {
  profile: { id: string; full_name: string; phone: string; photoUrl: string | null };
  now: number;
  today: string;
  notices: Notice[];
  /** The papers on offer to this student (hidden batteries already left out). */
  papers: PaperSummary[];
  hidden: readonly number[];
  progress: BatteryProgress[];
  mocks: MockTest[];
  mockResults: (MockResult & { mockName: string; mockSlug: string })[];
  inMock: MockStep | null;
  exam: ExamSettings;
  mocksToday: number;
  allowances: Map<string, AttemptAllowance>;
  /** The newest mock's leaderboard, when the page fetched it itself. */
  leaders?: LeaderRow[];
  /** The leaderboard rendered elsewhere, streamed in after the page under a Suspense boundary. */
  leadersSlot?: React.ReactNode;
  /** What the student's packages open; both true for a Kautilya student. */
  access?: { sectional: boolean; full: boolean };
  /** Where the pages read the test series: a CBT series is live for this student, so its card shows. */
  cbt?: boolean;
}

const BATTERY_ICON: Record<number, string> = { 1: "🧠", 2: "🧭", 3: "🧊", 4: "👁️", 5: "🔍" };
const BATTERY_SOFT: Record<number, string> = { 1: "bg-violet-50", 2: "bg-sky-50", 3: "bg-cyan-50", 4: "bg-lime-50", 5: "bg-rose-50" };

/** The quiet button beside the warm one on the navy welcome block: glass, white words. */
const GLASS = "inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-white/30 bg-white/10 px-5 py-2.5 text-center text-[14px] font-bold text-white";
const BTN_GLASS = `${GLASS} transition hover:bg-white/20 active:translate-y-px`;

/** The small grey second line of a card's heading: its Hindi, or what the card is about. */
const SUB = "block text-[12.5px] font-medium leading-snug text-gray-500";

// A phone has no room for the plan's six columns. Below the tablet width
// each row of the table is drawn as a card (a grid of labelled cells) and
// its paper link as a button as wide as the card, tall enough for a
// thumb. From a tablet up none of the max-md classes apply and it is the
// table.
const PLAN_ROW = "border-t border-brand-line max-md:grid max-md:grid-cols-[auto_1fr] max-md:gap-x-5 max-md:gap-y-2.5 max-md:rounded-2xl max-md:border max-md:p-3.5";
const PLAN_CELL = "px-2.5 py-3 max-md:p-0";
const PLAN_GO =
  "font-bold text-brand-royal hover:underline max-md:flex max-md:min-h-[44px] max-md:w-full max-md:items-center max-md:justify-center max-md:rounded-xl max-md:px-4 max-md:py-2.5 max-md:text-center max-md:text-[13.5px] max-md:hover:no-underline";
const PLAN_GO_SOLID = "max-md:bg-brand-navy max-md:text-white";
const PLAN_GO_LINE = "max-md:border max-md:border-brand-line max-md:bg-white max-md:text-brand-navy";
const PLAN_NOTE = "text-gray-500 max-md:block max-md:rounded-xl max-md:bg-brand-mist max-md:px-3 max-md:py-3 max-md:text-center";
const PLAN_TRACK = "mr-1.5 inline-block h-1.5 w-[70px] overflow-hidden rounded-full bg-[#e8edf7] align-middle";

export function DashboardView({ profile, now, today, notices, papers, hidden, progress, mocks, mockResults, inMock, exam, mocksToday, allowances, leaders = [], leadersSlot, access = { sectional: true, full: true }, cbt = false }: DashboardInput) {
  const stages = { pass: exam.passT, average: STAGES.average, target: exam.targetT };
  // A date that has gone by is not one to count down to: the page then reads as it does with no date set.
  const examDate = exam.examDate && daysUntil(exam.examDate, today) >= 0 ? exam.examDate : null;
  const daysLeft = examDate ? daysUntil(examDate, today) : null;

  const visibleBatteries = BATTERIES.filter((b) => !hidden.includes(b.id));
  const inPlay = progress.filter((p) => visibleBatteries.some((b) => b.id === p.battery));

  // The day's plan, from the institute's rule; each row gets the next paper
  // to open: one not yet sat today with attempts left, the least-sat first.
  const plan = planFor(
    inPlay.map((p) => ({ battery: p.battery, title: p.title, bestT: p.bestT, today: p.today, lastAt: p.lastAt })),
    mocksToday,
    now,
    stages,
  );
  const nextPaper = (row: PlanRow): { paper: PaperSummary; allowance: AttemptAllowance } | null => {
    const prog = progress.find((p) => p.battery === row.battery);
    const ids: string[] = CATEGORIES.filter((c) => c.battery === row.battery).map((c) => c.id);
    const candidates = papers
      .filter((p) => ids.includes(p.category))
      .map((paper) => ({ paper, allowance: allowances.get(paper.slug)! }))
      .filter(({ allowance }) => !allowance.exhausted)
      .sort((a, b) => {
        const aToday = prog?.todayPapers.includes(a.paper.id) ? 1 : 0;
        const bToday = prog?.todayPapers.includes(b.paper.id) ? 1 : 0;
        return aToday - bToday || a.allowance.used - b.allowance.used || a.paper.sortOrder - b.paper.sortOrder;
      });
    return candidates[0] ?? null;
  };
  const focus = plan.rows.find((r) => !r.keepSharp && r.done < r.target) ?? plan.rows.find((r) => r.due) ?? null;
  const focusNext = focus ? nextPaper(focus) : null;

  const passed = inPlay.filter((p) => p.bestT !== null && p.bestT >= stages.pass).length;
  const atTarget = inPlay.filter((p) => p.bestT !== null && p.bestT >= stages.target).length;
  const ready = readiness(
    inPlay.map((p) => p.bestT),
    stages.target,
  );
  const overallStage = inPlay.some((p) => p.bestT === null || p.bestT < stages.pass) ? 1 : inPlay.some((p) => p.bestT! < stages.average) ? 2 : inPlay.some((p) => p.bestT! < stages.target) ? 3 : 4;

  // Mocks: the one in progress, else the next open one.
  const latestByMock = new Map<string, (typeof mockResults)[number]>();
  for (const r of mockResults) if (!latestByMock.has(r.mockId)) latestByMock.set(r.mockId, r);
  const openMocks = mocks.filter((m) => mockStatus(m) === "live" || mockStatus(m) === "scheduled");
  const featured = (inMock && mocks.find((m) => m.id === inMock.mock.id)) || openMocks.find((m) => !latestByMock.has(m.id)) || openMocks[0] || null;
  // The free mock is open from day one, bar or no bar.
  const freeMock = mocks.find((m) => m.isFree && mockStatus(m) === "live") ?? null;
  // Not yet sat and not under way: shown large, as the first thing to do.
  const freeMockPending = freeMock !== null && !access.full && !latestByMock.has(freeMock.id) && !(inMock && inMock.mock.id === freeMock.id);
  const newest = mockResults[0] ?? null;
  const trend = mockResults
    .filter((r) => r.composite !== null)
    .slice()
    .reverse()
    .slice(-8);

  return (
    // The brand typeface is switched on here, on the page's own frame, so
    // the exam screen (which takes its font from <body>) is left alone.
    <div className={`${brand.variable} ${PAGE}`}>
      <StudentHeader name={profile.full_name || "Candidate"} photoUrl={profile.photoUrl} active="dashboard" />

      <main className={`${WRAP} flex-1 pb-10 pt-4 sm:pt-5`}>
        <NoticeBoard notices={notices} />

        {freeMockPending && freeMock && (
          // A new account's first step, on a card of its own: the free mock,
          // before anything that is locked.
          <section className="relative mb-4 overflow-hidden rounded-2xl border border-emerald-200 bg-gradient-to-r from-emerald-50 via-white to-amber-50 px-4 py-4 shadow-soft sm:px-6 sm:py-5">
            <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-emerald-500 via-emerald-300 to-brand-gold" aria-hidden="true" />
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-4">
              <div className="flex min-w-0 flex-1 items-start gap-3 sm:items-center sm:gap-4">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500 to-emerald-300 text-[23px] shadow-md sm:h-14 sm:w-14 sm:text-[28px]" aria-hidden="true">
                  🎁
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-emerald-700 sm:tracking-[0.18em]">
                    Your free Full Mock is ready{" "}
                    <span className="font-semibold normal-case tracking-normal" lang="hi">
                      · आपका फ्री फुल मॉक तैयार है
                    </span>
                  </p>
                  <h2 className="mt-0.5 text-[20px] font-extrabold leading-tight text-brand-ink">{freeMock.name}</h2>
                  <p className="mt-1 text-[13.5px] leading-relaxed text-gray-700">All {freeMock.paperIds.length} tests in the hall&apos;s order, one sitting, then a scorecard with every test&apos;s <span className="whitespace-nowrap">T-Score</span>. Free for every account, no package needed.</p>
                  <p className="mt-0.5 text-[12.5px] leading-relaxed text-gray-600" lang="hi">
                    पाँचों टेस्ट हॉल के क्रम में, एक बैठक में; अंत में हर टेस्ट का <span className="whitespace-nowrap">T-Score</span>। कोई पैकेज नहीं चाहिए।
                  </p>
                </div>
              </div>
              <div className="flex shrink-0 flex-col sm:items-end">
                <Link href={`/mock/${freeMock.slug}`} className="inline-flex min-h-[48px] items-center justify-center rounded-xl bg-emerald-700 px-6 py-3 text-center text-[15px] font-extrabold text-white shadow-lg shadow-emerald-700/25 transition hover:bg-emerald-800 active:translate-y-px">
                  Start the free Full Mock ▶
                </Link>
                {!access.sectional && (
                  <Link href="/packages" className="inline-flex min-h-[44px] items-center justify-center text-center text-[12.5px] font-semibold text-brand-navy underline sm:justify-end sm:text-right">
                    Practice papers and more mocks: see packages →
                  </Link>
                )}
              </div>
            </div>
          </section>
        )}

        {(!access.sectional || !access.full) && !freeMockPending && (
          <section className="mb-4 flex flex-wrap items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3.5 sm:px-5">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-[20px] ring-1 ring-amber-200" aria-hidden="true">
              🔒
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[14px] font-bold leading-snug text-amber-900">
                {!access.sectional && !access.full
                  ? freeMock
                    ? "Practice papers and the other Full Mocks come with a package."
                    : "Practice papers and Full Mocks come with a package. Ask at the institute, or see the packages."
                  : !access.sectional
                    ? "Practice papers come with the Sectional package. Your Full Mocks are open."
                    : "Full Mocks come with the Full Mock package. Your practice papers are open."}
              </p>
              <p className="mt-0.5 text-[12.5px] text-amber-800" lang="hi">
                {!access.sectional && !access.full
                  ? freeMock
                    ? "प्रैक्टिस पेपर और बाकी फुल मॉक पैकेज के साथ मिलते हैं।"
                    : "प्रैक्टिस पेपर और फुल मॉक पैकेज के साथ मिलते हैं। संस्थान से पूछें।"
                  : !access.sectional
                    ? "प्रैक्टिस पेपर सेक्शनल पैकेज के साथ मिलते हैं।"
                    : "फुल मॉक टेस्ट फुल मॉक पैकेज के साथ मिलते हैं।"}
              </p>
            </div>
            <Link href="/packages" className={`${BTN_NAVY} w-full sm:w-auto`}>
              See packages →
            </Link>
          </section>
        )}

        {/* ------------------------------ Hero ------------------------------ */}
        <section className="relative overflow-hidden rounded-3xl text-white shadow-lift kc-hero">
          <div className="pointer-events-none absolute inset-0 kc-grid" aria-hidden="true" />
          <div className="relative grid gap-4 px-4 py-5 sm:px-7 sm:py-7 lg:grid-cols-[1fr_230px] lg:gap-6">
            {/* On a phone the two buttons come before the four numbers, so the thing to press is on the first screen. */}
            <div className="flex min-w-0 flex-col">
              <div className="text-[10.5px] font-extrabold uppercase tracking-[0.14em] text-brand-gold sm:text-[11px] sm:tracking-[0.18em]">
                RRB ALP CBAT
                {examDate && (
                  <>
                    {" "}
                    &nbsp;·&nbsp;{" "}
                    <span className="whitespace-nowrap">
                      EXAM DATE <b className="text-[12px] text-white">{formatDate(examDate).toUpperCase()}</b>
                    </span>
                  </>
                )}
              </div>
              <h1 className="mt-1.5 break-words text-[26px] font-extrabold leading-tight tracking-tight sm:text-[32px]">
                Welcome{profile.full_name ? `, ${profile.full_name.split(" ")[0]}` : ""} <span aria-hidden="true">👋</span>
              </h1>
              <p className="mt-1 text-[13px] leading-relaxed text-blue-100">
                Ready when you are. Let&apos;s make today count.{" "}
                <span className="text-blue-200" lang="hi">
                  आइए, आज की तैयारी शुरू करें।
                </span>
              </p>

              <div className="mt-3.5 grid grid-cols-3 gap-1.5 sm:flex sm:flex-wrap sm:items-center sm:gap-2">
                {[
                  { n: 1, label: "Stage 1 · Pass", t: stages.pass },
                  { n: 2, label: "Stage 2 · Average", t: stages.average },
                  { n: 3, label: "Stage 3 · Target", t: stages.target },
                ].map((s, i) => (
                  <span key={s.n} className="flex min-w-0 items-stretch gap-2 sm:items-center">
                    {i > 0 && (
                      <span className="hidden text-[16px] text-brand-sky sm:inline" aria-hidden="true">
                        ›
                      </span>
                    )}
                    <span
                      className={`flex w-full flex-col items-center justify-center rounded-xl border px-1 py-1.5 text-center text-[11px] leading-tight sm:w-auto sm:flex-row sm:gap-1 sm:rounded-full sm:px-3 sm:text-[12px] sm:leading-normal ${
                        overallStage > s.n ? "border-emerald-400 text-emerald-200" : overallStage === s.n ? "border-white bg-white font-semibold text-brand-navy" : "border-white/25 bg-white/[0.08] text-blue-100"
                      }`}
                    >
                      <span>
                        {overallStage > s.n ? "✓ " : ""}
                        {s.label}
                      </span>{" "}
                      <b className={overallStage === s.n ? "text-brand-navy" : "text-white"}>T-Score: {s.t}</b>
                    </span>
                  </span>
                ))}
              </div>

              <div className="order-2 mt-4 sm:order-none">
                <StatRow count={4}>
                  <HeroStat emoji="📅" tone="navy" big={daysLeft === null ? "—" : String(daysLeft)} label={daysLeft === 0 ? "exam day is today" : "days to the exam"} />
                  <HeroStat emoji="✅" tone="green" big={String(passed)} suffix={`/${inPlay.length}`} label="tests passed" sub={`T-Score ${stages.pass}+`} />
                  <HeroStat emoji="🎯" tone="teal" big={String(atTarget)} suffix={`/${inPlay.length}`} label="tests at target" sub={`T-Score ${stages.target}+`} />
                  <HeroStat
                    emoji="🏁"
                    tone="violet"
                    big={newest && scoreOutOf30(newest.tests) !== null ? scoreOutOf30(newest.tests)!.toFixed(1) : "—"}
                    suffix={newest ? "/30" : ""}
                    label={newest ? "last Full Mock" : "no Full Mock yet"}
                    sub={newest ? newest.mockName : undefined}
                  />
                </StatRow>
              </div>

              <div className="order-1 mt-4 flex flex-col gap-2.5 sm:order-none sm:flex-row sm:flex-wrap">
                {inMock ? (
                  <Link href={`/test/${inMock.paper.slug}`} className={`${BTN_GO} text-center`}>
                    ▶ Continue {inMock.mock.name} · Test {inMock.step + 1} of {inMock.papers.length}
                  </Link>
                ) : focus && focusNext ? (
                  <Link href={`/test/${focusNext.paper.slug}`} className={`${BTN_GO} text-center`}>
                    ▶ Start today&apos;s plan · {focus.title.replace(" Test", "")}
                  </Link>
                ) : (
                  <Link href="#practice" className={`${BTN_GO} text-center`}>
                    ▶ Sectional practice
                  </Link>
                )}
                {featured &&
                  !inMock &&
                  (plan.mocksUnlocked ? (
                    <Link href={`/mock/${featured.slug}`} className={BTN_GLASS}>
                      {mockStatus(featured) === "live" ? `Start ${featured.name}` : `${featured.name} · opens ${featured.opensAt ? formatDateTime(featured.opensAt) : "soon"}`}
                    </Link>
                  ) : freeMock ? (
                    <Link href={`/mock/${freeMock.slug}`} className={BTN_GLASS}>
                      <span aria-hidden="true">🎁</span> Start the free Full Mock
                    </Link>
                  ) : (
                    <span className={GLASS}>
                      <span aria-hidden="true">🔒</span> Full Mock unlocks when every battery is {stages.pass}+
                    </span>
                  ))}
              </div>
            </div>

            <div className="flex items-center gap-4 border-t border-white/15 pt-4 lg:flex-col lg:justify-center lg:gap-0 lg:border-l lg:border-t-0 lg:pl-5 lg:pt-0">
              <Gauge percent={ready} />
              <p className="min-w-0 flex-1 text-[12.5px] leading-relaxed text-blue-100 lg:mt-2 lg:flex-none lg:text-center lg:text-[12px]">
                How ready you are: all 5 tests measured against <b className="whitespace-nowrap text-white">T-Score: {stages.target}</b>.
              </p>
            </div>
          </div>
          <Tricolour />
        </section>

        {/* The door to the CBT-2 practice section, once the section is switched on. */}
        {(LAUNCH.cbt || cbt) && <CbtCard />}

        {/* ---------------------------- Today's plan ---------------------------- */}
        <section className={`${CARD} mt-4 p-4 sm:p-5`} id="plan">
          <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between lg:gap-4">
            <BlockTitle
              emoji="📋"
              title={
                <>
                  Today&apos;s plan{" "}
                  <span className="text-[13px] font-medium text-gray-500" lang="hi">
                    / आज का प्लान
                  </span>{" "}
                  <span className="block text-[12.5px] font-medium text-gray-500 sm:inline sm:text-[13px]">
                    <span className="hidden sm:inline">· </span>
                    {formatDate(now)}
                  </span>
                </>
              }
            />
            <div className="text-[13px] text-gray-600">
              <b className="text-brand-ink">
                {plan.sectionalDone} of {plan.sectionalTarget}
              </b>{" "}
              practice tests done today
              {" · "}Full Mock <b className="text-brand-ink">{plan.mocksUnlocked ? `${mocksToday} of ${plan.mocksTarget}` : "locked"}</b>
            </div>
          </div>
          <p className="mt-2.5 text-[13px] leading-relaxed text-gray-600">
            Do the rows top to bottom: the weakest test comes first. Each row shows your best T-Score, the next goal to reach, how many papers to do today, and the paper to open.
            <span className="mt-0.5 block text-[12.5px] text-gray-500" lang="hi">
              ऊपर से नीचे करें: सबसे कमज़ोर टेस्ट सबसे ऊपर है। हर पंक्ति में आपका best T-Score, अगला लक्ष्य, आज कितने पेपर देने हैं, और कौन सा पेपर खोलना है।
            </span>
          </p>
          <Meter percent={plan.sectionalTarget ? Math.min(100, (plan.sectionalDone / plan.sectionalTarget) * 100) : 100} className="mt-3" />

          <div className="mt-4 md:overflow-x-auto">
            <table className="w-full border-collapse text-[13px] max-md:block">
              <thead className="max-md:hidden">
                <tr className="text-left text-[10.5px] font-bold uppercase tracking-wide text-gray-500">
                  <th className="px-2.5 py-2">Test</th>
                  <th className="whitespace-nowrap px-2.5 py-2">Best T-Score</th>
                  <th className="whitespace-nowrap px-2.5 py-2">Next goal</th>
                  <th className="whitespace-nowrap px-2.5 py-2">Do today</th>
                  <th className="whitespace-nowrap px-2.5 py-2">Done today</th>
                  <th className="whitespace-nowrap px-2.5 py-2">Open this paper</th>
                </tr>
              </thead>
              <tbody className="max-md:block max-md:space-y-3">
                {plan.rows.map((row) => {
                  const next = nextPaper(row);
                  const hot = focus?.battery === row.battery;
                  const tone = row.bestT === null ? "text-gray-500" : row.bestT < stages.pass ? "text-red-700" : row.bestT < stages.target ? "text-amber-700" : "text-green-700";
                  const pct = row.keepSharp ? 100 : row.target ? Math.min(100, (row.done / row.target) * 100) : 0;
                  return (
                    <tr key={row.battery} className={`${PLAN_ROW} ${hot ? "bg-[#f3f6ff] max-md:border-brand-royal max-md:shadow-soft" : "max-md:bg-white"} ${row.keepSharp && !row.due ? "text-gray-500" : ""}`}>
                      <td
                        className={`${PLAN_CELL} font-bold text-brand-ink max-md:col-span-2 max-md:flex max-md:flex-wrap max-md:items-center max-md:justify-between max-md:gap-2 max-md:text-[15px] max-md:font-extrabold lg:whitespace-nowrap ${
                          hot ? "border-l-[3px] border-brand-royal max-md:border-l-0" : ""
                        }`}
                      >
                        <span>
                          Test {row.battery} · {row.title.replace(" Test", "")}
                        </span>
                        {hot && <span className="mt-1 block w-fit rounded-md bg-brand-royal px-1.5 py-0.5 text-[9.5px] font-extrabold uppercase tracking-wide text-white max-md:mt-0 max-md:px-2 max-md:py-1 max-md:text-[10.5px]">Do this first</span>}
                      </td>
                      <td className={`${PLAN_CELL} font-bold tabular-nums ${tone}`}>
                        <CellLabel>Best T-Score</CellLabel>
                        <span className={row.bestT === null ? "" : "max-md:text-[22px] max-md:font-extrabold max-md:leading-none"}>{row.bestT === null ? "—" : row.bestT.toFixed(0)}</span>
                      </td>
                      <td className={`${PLAN_CELL} md:whitespace-nowrap`}>
                        <CellLabel>Next goal</CellLabel>
                        <StageChip row={row} stages={stages} />
                      </td>
                      <td className={`${PLAN_CELL} whitespace-nowrap`}>
                        <CellLabel>Do today</CellLabel>
                        {row.keepSharp ? (
                          row.due ? (
                            <b>1 paper</b>
                          ) : (
                            <span className="text-gray-500">1 every 3 days</span>
                          )
                        ) : (
                          <>
                            <b>{row.target}</b> paper{row.target === 1 ? "" : "s"}
                          </>
                        )}
                      </td>
                      <td className={`${PLAN_CELL} whitespace-nowrap`}>
                        <CellLabel>Done today</CellLabel>
                        <span className={PLAN_TRACK}>
                          <span className={`block h-full rounded-full ${row.keepSharp && !row.due ? "bg-emerald-500" : "bg-brand-royal"}`} style={{ width: `${pct}%` }} />
                        </span>
                        <span className="text-[12px] text-gray-600">{row.keepSharp && !row.due ? "✓" : `${row.done} / ${row.keepSharp ? 1 : row.target}`}</span>
                      </td>
                      <td className={`${PLAN_CELL} max-md:col-span-2`}>
                        {next ? (
                          <Link href={`/test/${next.paper.slug}`} className={`${PLAN_GO} ${hot ? PLAN_GO_SOLID : PLAN_GO_LINE}`}>
                            <span>
                              {row.keepSharp && !row.due ? "Revise" : "Start"} · {next.paper.displayName}{" "}
                              {/* The attempts and the arrow break onto the next line together, never the arrow alone. */}
                              <span className="whitespace-nowrap">
                                {next.allowance.max !== null && (
                                  <span className={`font-normal text-gray-500 ${hot ? "max-md:text-white/80" : ""}`}>
                                    ({next.allowance.remaining} of {next.allowance.max} attempts left){" "}
                                  </span>
                                )}
                                →
                              </span>
                            </span>
                          </Link>
                        ) : (
                          <span className={access.sectional ? PLAN_NOTE : "text-gray-500 max-md:block"}>
                            {access.sectional ? (
                              "No paper with attempts left"
                            ) : (
                              <Link href="/packages#sectional" className={`${PLAN_GO} ${PLAN_GO_LINE}`}>
                                In the Sectional package →
                              </Link>
                            )}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
                <tr className={`${PLAN_ROW} bg-brand-mist`}>
                  <td className={`${PLAN_CELL} font-bold text-brand-ink max-md:text-[15px] max-md:font-extrabold`}>Full Mock Tests</td>
                  <td className={`${PLAN_CELL} whitespace-nowrap max-md:text-right`} colSpan={2}>
                    <Pill tone="green">✓ Open</Pill>
                  </td>
                  <td className={`${PLAN_CELL} whitespace-nowrap`}>
                    <CellLabel>Do today</CellLabel>
                    <b>2</b> mocks
                  </td>
                  <td className={`${PLAN_CELL} whitespace-nowrap`}>
                    <CellLabel>Done today</CellLabel>
                    <span className={PLAN_TRACK}>
                      <span className="block h-full rounded-full bg-brand-royal" style={{ width: `${plan.mocksUnlocked ? Math.min(100, (mocksToday / 2) * 100) : 0}%` }} />
                    </span>
                    <span className="text-[12px] text-gray-600">{mocksToday} / 2</span>
                  </td>
                  <td className={`${PLAN_CELL} max-md:col-span-2`}>
                    {plan.mocksUnlocked && featured ? (
                      <Link href={`/mock/${featured.slug}`} className={`${PLAN_GO} ${PLAN_GO_LINE}`}>
                        Open · {featured.name} →
                      </Link>
                    ) : plan.mocksUnlocked ? (
                      <span className={PLAN_NOTE}>No Full Mock open right now</span>
                    ) : (
                      <span className={PLAN_NOTE}>
                        Reach T-Score {stages.pass} in{" "}
                        {plan.rows
                          .filter((r) => r.stage === 1)
                          .map((r) => r.title.replace(" Test", ""))
                          .join(", ")}{" "}
                        to unlock
                      </span>
                    )}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-[12px] leading-relaxed text-gray-600">
            T-Score colours: <span className="font-bold text-red-700">red</span> below {stages.pass} · <span className="font-bold text-amber-700">amber</span> {stages.pass}–{stages.target - 1}, passed · <span className="font-bold text-green-700">green</span>{" "}
            {stages.target}+, target reached.
            <span className="ml-1" lang="hi">
              लाल = {stages.pass} से कम · पीला = पास · हरा = लक्ष्य पूरा
            </span>
          </p>
        </section>

        {/* --------------------------- Battery tiles --------------------------- */}
        <div className="mt-6 px-1">
          <BlockTitle emoji="🧩" title="Your 5 tests" hindi="आपके 5 टेस्ट" />
          <p className="mt-2 text-[12.5px] leading-relaxed text-gray-600">
            The real exam has these 5 tests. Pass needs T-Score {stages.pass} in each; aim for {stages.target}. Bar: {stages.pass} pass · {stages.average} average · {stages.target} target. Lines below: your best score each day;{" "}
            <span className="font-bold text-red-500">|</span> = {stages.pass}, <span className="font-bold text-green-600">|</span> = {stages.target}.
          </p>
        </div>
        <section className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {visibleBatteries.map((battery) => {
            const p = progress.find((x) => x.battery === battery.id) as BatteryProgress;
            const t = p?.bestT ?? null;
            const hot = focus?.battery === battery.id;
            return (
              <div key={battery.id} className={`relative rounded-2xl bg-white p-3.5 ${hot ? "border-2 border-brand-royal shadow-lift" : "border border-brand-line shadow-soft"}`}>
                {hot && <span className="absolute -top-2.5 right-3 rounded-full bg-brand-royal px-2.5 py-0.5 text-[10px] font-extrabold tracking-wide text-white">FOCUS TODAY</span>}
                {/*
                  On a phone the tile is wide: the score sits beside the test's name, which saves a line a tile.
                  On a wide screen five tiles stand side by side: the name and the chip each keep room for two
                  lines, so the bars of all five line up whatever wraps.
                */}
                <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 sm:block">
                  <div className="flex items-center gap-2.5 lg:min-h-[50px] lg:gap-2">
                    <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[17px] ${BATTERY_SOFT[battery.id]}`} aria-hidden="true">
                      {BATTERY_ICON[battery.id]}
                    </span>
                    <span>
                      <span className="block text-[11px] font-semibold text-gray-500">Test {battery.id}</span>
                      <span className="block text-[13.5px] font-extrabold leading-tight text-brand-ink lg:text-[13px] lg:tracking-tight">{battery.title.replace(" Test", "")}</span>
                    </span>
                  </div>
                  <div className={`text-right leading-none sm:mt-2.5 sm:text-left ${t === null ? "text-[20px] font-bold text-gray-400" : "text-[28px] font-extrabold text-brand-ink"}`}>
                    {t === null ? "—" : t.toFixed(0)} <span className="block text-[11px] font-semibold leading-normal text-gray-500 sm:inline">your best T-Score</span>
                  </div>
                </div>
                <div className="mt-2.5 lg:min-h-[42px]">
                  <StageChip row={{ ...stageRow(t, stages) }} stages={stages} />
                </div>
                <StageBar t={t} stages={stages} />

                <div className="mt-3 border-t border-dashed border-brand-line pt-2.5">
                  <div className="flex justify-between text-[10.5px] font-bold uppercase tracking-wide text-gray-500">
                    <span>Last 3 days</span>
                    <span>T-Score</span>
                  </div>
                  {p?.days.map((d, i) => {
                    const scale = (v: number) => Math.max(0, Math.min(100, ((v - 20) / 60) * 100));
                    return (
                      <div key={d.day} className="mt-1.5 grid grid-cols-[46px_1fr_26px] items-center gap-1.5 text-[12px] text-gray-600 lg:grid-cols-[42px_1fr_24px] lg:text-[11px]">
                        <span>{i === 2 ? "Today" : formatDayMonth(`${d.day}T12:00:00+05:30`)}</span>
                        <span className="relative block h-1.5 rounded-full bg-[#e8edf7]">
                          {d.bestT !== null && <span className="absolute left-0 top-0 h-full rounded-full bg-brand-royal" style={{ width: `${Math.max(3, scale(d.bestT))}%` }} />}
                          <span className="absolute -top-0.5 h-2.5 w-0.5 bg-red-400" style={{ left: `${scale(stages.pass)}%` }} title={`Pass ${stages.pass}`} />
                          <span className="absolute -top-0.5 h-2.5 w-0.5 bg-green-600" style={{ left: `${scale(stages.target)}%` }} title={`Target ${stages.target}`} />
                        </span>
                        <b className={`text-right ${d.bestT === null ? "font-medium text-gray-500" : "text-brand-ink"}`}>{d.bestT === null ? "—" : d.bestT.toFixed(0)}</b>
                      </div>
                    );
                  })}
                  <div className="mt-2 text-[12px] leading-snug text-gray-600 lg:text-[11px]">
                    {(() => {
                      const seen = (p?.days ?? []).filter((d) => d.bestT !== null);
                      if (seen.length >= 2) {
                        const delta = (seen[seen.length - 1].bestT as number) - (seen[0].bestT as number);
                        return (
                          <>
                            <span aria-hidden="true">{delta >= 0 ? "📈" : "📉"}</span> {delta >= 0 ? "+" : ""}
                            {delta.toFixed(0)} over {seen.length} days · {p.today} today
                          </>
                        );
                      }
                      return p?.attempts ? `${p.attempts} attempt${p.attempts === 1 ? "" : "s"} on ${p.papersSat} paper${p.papersSat === 1 ? "" : "s"}` : "Not started yet · do one paper today";
                    })()}
                  </div>
                </div>
              </div>
            );
          })}
        </section>

        <div className="mt-6 grid gap-4">
          <div className="min-w-0">
            {/* ------------------ Full Mocks and Practice, in brief ------------------ */}
            <div className="grid gap-4 sm:grid-cols-2">
              <section className={`${CARD} flex flex-col p-4 sm:p-5`} id="mocks">
                <BlockTitle
                  emoji="🏁"
                  title={
                    <>
                      Full Mock Tests{" "}
                      <span className={SUB} lang="hi">
                        पूर्ण मॉक
                      </span>
                    </>
                  }
                  right={
                    <Link href="/mocks" className={`${LINK_GO} min-h-[44px]`}>
                      All mocks →
                    </Link>
                  }
                />
                <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                  <Mini big={String(mocks.length)} label="available" />
                  <Mini big={String(latestByMock.size)} label="completed" />
                  <Mini big={newest ? (scoreOutOf30(newest.tests) ?? 0).toFixed(1) : "—"} label="last / 30" tone={newest ? (newest.qualified ? "green" : "red") : "gray"} />
                </div>
                <div className="mt-3 flex flex-1 items-center rounded-xl bg-brand-mist px-3.5 py-3 text-[13px] leading-relaxed">
                  {inMock ? (
                    <p className="text-gray-700">
                      <Pill tone="navy">⏵ In progress</Pill> <b>{inMock.mock.name}</b> · Test {inMock.step + 1} of {inMock.papers.length}
                    </p>
                  ) : featured ? (
                    <p className="text-gray-700">
                      <b>{featured.name}</b> · {mockWindow(featured, mockStatus(featured))}
                    </p>
                  ) : (
                    <p className="text-gray-600">Full Mocks appear here when the institute opens them.</p>
                  )}
                </div>
                <Link
                  href={inMock ? `/mock/${inMock.mock.slug}` : plan.mocksUnlocked && featured && mockStatus(featured) === "live" ? `/mock/${featured.slug}` : "/mocks"}
                  className={`mt-3 w-full text-center ${inMock || (plan.mocksUnlocked && featured && mockStatus(featured) === "live") ? BTN_NAVY : BTN_LINE}`}
                >
                  {inMock ? "Continue the mock →" : plan.mocksUnlocked && featured && mockStatus(featured) === "live" ? `Start ${featured.name} →` : "See all Full Mocks →"}
                </Link>
              </section>

              <section className={`${CARD} flex flex-col p-4 sm:p-5`} id="practice">
                <BlockTitle
                  emoji="🎯"
                  title={
                    <>
                      Practice Tests{" "}
                      <span className={SUB} lang="hi">
                        अभ्यास
                      </span>
                    </>
                  }
                  right={
                    <Link href="/practice" className={`${LINK_GO} min-h-[44px]`}>
                      All practice →
                    </Link>
                  }
                />
                <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                  <Mini big={String(papers.length)} label="papers" />
                  <Mini big={String(inPlay.reduce((n, p) => n + p.papersSat, 0))} label="attempted" />
                  <Mini big={String(inPlay.reduce((n, p) => n + p.attempts, 0))} label="attempts" />
                </div>
                <ul className="mt-2 flex-1 text-[13px] xl:grid xl:grid-cols-2 xl:content-start xl:gap-x-6">
                  {visibleBatteries.map((b) => {
                    const n = papers.filter((p) => CATEGORIES.find((c) => c.id === p.category)?.battery === b.id).length;
                    const prog = progress.find((p) => p.battery === b.id);
                    return (
                      <li key={b.id} className="flex items-center gap-2 border-b border-brand-line">
                        <Link href={`/practice#battery-${b.id}`} className="flex min-h-[44px] min-w-0 flex-1 items-center font-semibold text-brand-ink hover:text-brand-royal hover:underline md:min-h-[36px]">
                          Test {b.id} · {b.title.replace(" Test", "")}
                        </Link>
                        <span className="tabular-nums text-gray-600">
                          {prog?.papersSat ?? 0}/{n}
                        </span>
                      </li>
                    );
                  })}
                </ul>
                <Link href={focusNext ? `/test/${focusNext.paper.slug}` : "/practice"} className={`${BTN_NAVY} mt-3 w-full text-center`}>
                  {focusNext ? `Start ${focusNext.paper.displayName} →` : "Open practice →"}
                </Link>
              </section>
            </div>
          </div>

          {/* ---- The three small cards: one under the other on a phone, side by side on a wide screen ---- */}
          <aside className="grid gap-4 lg:grid-cols-3">
            <section className={`${CARD} flex flex-col p-4`}>
              <BlockTitle
                emoji="📈"
                title={
                  <>
                    My progress <span className={SUB}>Full Mock average T-Score</span>
                  </>
                }
              />
              {trend.length === 0 ? (
                <div className="mt-3 flex flex-1 flex-col items-center justify-center rounded-xl bg-brand-mist px-4 py-5 text-center">
                  <span className="text-[26px] leading-none" aria-hidden="true">
                    🌱
                  </span>
                  <p className="mt-2 text-[12.5px] leading-relaxed text-gray-600">
                    The graph appears after your first Full Mock. Red line: pass (T-Score: {stages.pass}). Green line: target (T-Score: {stages.target}).
                  </p>
                </div>
              ) : (
                <div className="mt-2 flex flex-1 items-center">
                  <TrendChart
                    points={trend.map((r) => ({ label: r.mockName.replace(/full mock/i, "M").trim(), value: r.composite as number, at: new Date(r.submittedAt).getTime() }))}
                    bar={stages.pass}
                    target={stages.target}
                    examAt={examDate ? new Date(`${examDate}T09:00:00+05:30`).getTime() : null}
                  />
                </div>
              )}
            </section>

            {/* With no leaderboard after it, the road takes the free third column too. */}
            <section className={`${CARD} p-4 lg:last:col-span-2`}>
              <BlockTitle
                emoji="🛣️"
                title={
                  <>
                    Road to T-Score: {stages.target}{" "}
                    <span className={SUB} lang="hi">
                      लक्ष्य
                    </span>
                  </>
                }
              />
              <ul className="mt-2 divide-y divide-brand-line">
                {inPlay
                  .slice()
                  .sort((a, b) => (a.bestT ?? -1) - (b.bestT ?? -1))
                  .map((p) => {
                    const gap = p.bestT === null ? null : Math.max(0, stages.target - p.bestT);
                    const pct = p.bestT === null ? 0 : Math.max(4, Math.min(100, ((p.bestT - 20) / (stages.target - 20)) * 100));
                    return (
                      <li key={p.battery} className="pb-2 text-[13px] md:py-2">
                        <div className="flex items-center gap-2">
                          <Link href={`#battery-${p.battery}`} className="flex min-h-[44px] min-w-0 flex-1 items-center font-semibold text-brand-ink hover:underline md:min-h-0">
                            Test {p.battery} · {p.title.replace(" Test", "")}
                          </Link>
                          <span className={`shrink-0 font-bold tabular-nums ${gap === 0 ? "text-green-700" : p.bestT !== null && p.bestT < stages.pass ? "text-red-700" : gap === null ? "text-gray-500" : "text-amber-700"}`}>
                            {p.bestT === null || gap === null ? "not attempted" : gap === 0 ? "✓ done" : `+${gap.toFixed(0)} to go`}
                          </span>
                        </div>
                        <Meter percent={pct} tone={gap === 0 ? "green" : "navy"} className="md:mt-1.5" />
                      </li>
                    );
                  })}
              </ul>
            </section>

            {leadersSlot !== undefined ? leadersSlot : newest && leaders.length > 0 && <LeaderBoard leaders={leaders} mockName={newest.mockName} mockSlug={newest.mockSlug} myId={profile.id} />}
          </aside>
        </div>
      </main>
    </div>
  );
}

/** The newest mock's top five, with the student's own row marked. */
export function LeaderBoard({ leaders, mockName, mockSlug, myId }: { leaders: LeaderRow[]; mockName: string; mockSlug: string; myId: string }) {
  return (
    <section className={`${CARD} p-4`}>
      <BlockTitle
        emoji="🏆"
        title={
          <>
            Leaderboard <span className={`${SUB} max-w-[12rem] break-words`}>{mockName}</span>
          </>
        }
        right={
          <Link href={`/mock/${mockSlug}/result`} className={`${LINK_GO} min-h-[44px]`}>
            Full →
          </Link>
        }
      />
      <ol className="mt-2 divide-y divide-brand-line">
        {leaders.map((row) => (
          <li key={row.userId} className={`flex items-center gap-2.5 py-2 text-[13px] ${row.userId === myId ? "-mx-2 rounded-xl bg-[#e9effd] px-2 font-bold" : ""}`}>
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-mist text-[11.5px] font-bold text-gray-600 ring-1 ring-brand-line">{row.rank}</span>
            <span className="min-w-0 flex-1 break-words text-brand-ink">
              {row.name}
              {row.userId === myId ? " (you)" : ""}
            </span>
            <span className="whitespace-nowrap font-bold tabular-nums">{(((row.composite * 5) / 400) * 30).toFixed(1)} / 30</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

function mockWindow(mock: { opensAt: string | null; closesAt: string | null }, status: MockStatus): string {
  if (status === "scheduled" && mock.opensAt) return `Opens ${formatDateTime(mock.opensAt)}`;
  if (status === "live" && mock.closesAt) return `Till ${formatDateTime(mock.closesAt)}`;
  if (status === "closed") return "Over";
  return "Open now";
}

type Stages = { pass: number; average: number; target: number };

function stageRow(t: number | null, s: Stages): Pick<PlanRow, "bestT" | "stage" | "next" | "keepSharp"> {
  if (t === null || t < s.pass) return { bestT: t, stage: 1, next: s.pass, keepSharp: false };
  if (t < s.average) return { bestT: t, stage: 2, next: s.average, keepSharp: false };
  if (t < s.target) return { bestT: t, stage: 3, next: s.target, keepSharp: false };
  return { bestT: t, stage: 4, next: null, keepSharp: true };
}

/** The column's name, written inside the cell on a phone, where a plan row is a card and the table's heading row is hidden. */
function CellLabel({ children }: { children: React.ReactNode }) {
  return <span className="mb-1 hidden text-[10.5px] font-bold uppercase tracking-wide text-gray-500 max-md:block">{children}</span>;
}

/**
 * A chip that can be longer than the tile it sits in, so it is a box that
 * wraps as one piece (the shared Pill never wraps, and an inline pill
 * that does breaks into two ragged halves).
 */
const CHIP_BOX = "inline-block rounded-lg px-2 py-1 text-[11.5px] font-bold leading-snug";

function StageChip({ row, stages }: { row: Pick<PlanRow, "bestT" | "stage" | "next" | "keepSharp">; stages: Stages }) {
  if (row.bestT === null)
    return (
      <span className={`${CHIP_BOX} bg-gray-100 text-gray-600`}>
        Not attempted yet · first goal <span className="whitespace-nowrap">T-Score {stages.pass}</span>
      </span>
    );
  if (row.keepSharp)
    return (
      <span className={`${CHIP_BOX} bg-emerald-50 text-emerald-700`}>
        ✓ Target reached · <span className="whitespace-nowrap">T-Score {stages.target}+</span>
      </span>
    );
  const cls = row.stage === 1 ? "bg-rose-50 text-rose-700" : "bg-amber-50 text-amber-800";
  const gap = Math.max(1, Math.ceil((row.next as number) - row.bestT));
  const goal = row.stage === 1 ? "pass" : row.stage === 2 ? "average" : "target";
  return (
    <span className={`${CHIP_BOX} ${cls}`}>
      +{gap} more →{" "}
      <span className="whitespace-nowrap">
        T-Score {row.next} ({goal})
      </span>
    </span>
  );
}

/** Three segments, one per stage, filled as far as the best T-score reaches. */
function StageBar({ t, stages }: { t: number | null; stages: Stages }) {
  const fill = (lo: number, hi: number) => (t === null ? 0 : Math.max(0, Math.min(1, (t - lo) / (hi - lo))));
  const segs = [fill(30, stages.pass), fill(stages.pass, stages.average), fill(stages.average, stages.target)];
  return (
    <div className="mt-2.5">
      <div className="flex gap-[3px]">
        {segs.map((f, i) => (
          <span key={i} className="relative block h-1.5 flex-1 overflow-hidden rounded-full bg-[#e8edf7]">
            <span className={`absolute left-0 top-0 h-full rounded-full ${f >= 1 ? "bg-emerald-500" : "bg-brand-royal"}`} style={{ width: `${f * 100}%` }} />
          </span>
        ))}
      </div>
      <div className="mt-1 flex justify-between text-[11px] text-gray-500 lg:text-[10.5px]">
        <span>{stages.pass} pass</span>
        <span>{stages.average} avg</span>
        <span>{stages.target} target</span>
      </div>
    </div>
  );
}

const HERO_TONE = {
  navy: { ink: "text-brand-royal", bar: "bg-brand-royal" },
  green: { ink: "text-emerald-700", bar: "bg-emerald-500" },
  teal: { ink: "text-teal-700", bar: "bg-teal-500" },
  violet: { ink: "text-violet-700", bar: "bg-violet-500" },
} as const;

/**
 * One number on the welcome block, drawn like the shared Stat tile: white,
 * a coloured line on top, an emoji beside the number. It stays here
 * because its label has two parts, what is counted and under it the score
 * or the mock it refers to, each on a line of its own: as one run the
 * words broke in the middle of "T-Score" on a phone.
 */
function HeroStat({ emoji, big, suffix = "", label, sub, tone }: { emoji: string; big: string; suffix?: string; label: string; sub?: string; tone: keyof typeof HERO_TONE }) {
  const t = HERO_TONE[tone];
  return (
    <div className="flex flex-col overflow-hidden rounded-xl bg-white text-center shadow-lg shadow-black/15">
      <div className={`h-1 ${t.bar}`} aria-hidden="true" />
      <div className="flex flex-1 flex-col justify-center px-2 py-2.5 sm:py-3">
        <div className={`text-[22px] font-extrabold leading-none tabular-nums sm:text-[26px] ${t.ink}`}>
          <span className="mr-1 text-[16px] sm:text-[18px]" aria-hidden="true">
            {emoji}
          </span>
          {big}
          {suffix && <span className="text-[12.5px] font-bold text-gray-500">{suffix}</span>}
        </div>
        <div className="mt-1.5 text-[10.5px] font-bold uppercase leading-tight tracking-wide text-gray-700">{label}</div>
        {sub && <div className="mt-0.5 break-words text-[11.5px] font-semibold leading-tight text-gray-500">{sub}</div>}
      </div>
    </div>
  );
}

function Gauge({ percent }: { percent: number }) {
  const r = 52;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative h-[112px] w-[112px] shrink-0 lg:h-[140px] lg:w-[140px]">
      <svg viewBox="0 0 120 120" className="h-full w-full" aria-label={`${percent} percent exam ready`} role="img">
        <circle cx="60" cy="60" r={r} fill="none" stroke="rgba(255,255,255,.14)" strokeWidth="10" />
        <circle cx="60" cy="60" r={r} fill="none" stroke="#7fb0ff" strokeWidth="10" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - percent / 100)} transform="rotate(-90 60 60)" />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <b className="text-[26px] font-extrabold leading-none lg:text-[32px]">{percent}%</b>
        <span className="mt-1 text-[8.5px] font-bold tracking-[0.1em] text-blue-200 lg:text-[9.5px] lg:tracking-[0.15em]">EXAM READY</span>
      </div>
    </div>
  );
}

/** The composite, mock by mock, both bars drawn across, and the pace projected to exam day. */
function TrendChart({ points, bar, target, examAt }: { points: { label: string; value: number; at: number }[]; bar: number; target: number; examAt: number | null }) {
  const W = 296;
  const H = 130;
  const left = 32;
  const right = W - 8;
  const top = 14;
  const bottom = H - 24;
  const last = points[points.length - 1];
  // A straight line through the last two, carried to exam day, capped.
  let projected: number | null = null;
  if (points.length >= 2 && examAt && examAt > last.at) {
    const prev = points[points.length - 2];
    const perDay = (last.value - prev.value) / Math.max(1, (last.at - prev.at) / 86400000);
    projected = Math.max(20, Math.min(80, last.value + perDay * ((examAt - last.at) / 86400000)));
  }
  const values = [...points.map((p) => p.value), ...(projected !== null ? [projected] : [])];
  const lo = Math.min(30, ...values) - 2;
  const hi = Math.max(target + 5, ...values) + 2;
  const y = (v: number) => bottom - ((v - lo) / (hi - lo)) * (bottom - top);
  const n = points.length + (projected !== null ? 1 : 0);
  const x = (i: number) => (n === 1 ? (left + right) / 2 : left + (i / (n - 1)) * (right - left));
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="mx-auto h-auto w-full max-w-[440px]" role="img" aria-label="Composite T-score by mock">
      <line x1={left} y1={bottom} x2={right} y2={bottom} stroke="#e4e9f3" />
      <line x1={left} y1={y(bar)} x2={right} y2={y(bar)} stroke="#f87171" strokeDasharray="3 3" />
      <text x={0} y={y(bar) + 4} fontSize="10" fill="#b91c1c">
        T {bar}
      </text>
      <line x1={left} y1={y(target)} x2={right} y2={y(target)} stroke="#16a34a" strokeDasharray="3 3" />
      <text x={0} y={y(target) + 4} fontSize="10" fill="#15803d">
        T {target}
      </text>
      <polyline points={points.map((p, i) => `${x(i)},${y(p.value)}`).join(" ")} fill="none" stroke="#2447c9" strokeWidth="2.5" strokeLinejoin="round" />
      {projected !== null && (
        <>
          <line x1={x(points.length - 1)} y1={y(last.value)} x2={x(points.length)} y2={y(projected)} stroke="#16a34a" strokeWidth="2" strokeDasharray="4 3" />
          {/* Anchored at its end: the label sits on the picture's right edge and was cut off when centred there. */}
          <text x={x(points.length)} y={H - 8} fontSize="10" fill="#15803d" textAnchor="end">
            exam
          </text>
        </>
      )}
      {points.map((p, i) => (
        <g key={i}>
          <circle cx={x(i)} cy={y(p.value)} r="4" fill={i === points.length - 1 ? "#2447c9" : "#fff"} stroke="#2447c9" strokeWidth="2" />
          <text x={x(i)} y={H - 8} fontSize="10" fill="#6b7280" textAnchor="middle">
            {p.label}
          </text>
        </g>
      ))}
      {/* A white edge round the figure keeps it readable where it lands on one of the dashed lines. */}
      <text x={x(points.length - 1)} y={y(last.value) - 8} fontSize="11" fontWeight="700" fill="#071433" textAnchor="end" stroke="#fff" strokeWidth="3" paintOrder="stroke">
        {last.value.toFixed(1)}
      </text>
    </svg>
  );
}

function Mini({ big, label, tone = "gray" }: { big: string; label: string; tone?: "gray" | "green" | "red" }) {
  const color = tone === "green" ? "text-green-700" : tone === "red" ? "text-red-700" : "text-brand-ink";
  return (
    <div className="rounded-xl bg-brand-mist px-2 py-2">
      <div className={`text-[19px] font-extrabold leading-tight tabular-nums ${color}`}>{big}</div>
      <div className="text-[10.5px] font-bold uppercase tracking-wide text-gray-600">{label}</div>
    </div>
  );
}
