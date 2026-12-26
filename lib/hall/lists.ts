import { otherExam, otherExamOfKind, otherKind, otherTest } from "@/lib/exam/others";
import type { ExamSpec, ExamTest } from "@/lib/exam/types";
import { mocksIn, papersIn, type Offer, type StudentScope } from "@/lib/series/student";
import { seriesPlacements } from "@/lib/series/store";
import type { TestSeries } from "@/lib/series/types";
import { allowancesFromRows, type AttemptAllowance } from "@/lib/wt/attempts";
import { tScoresOf } from "@/lib/wt/cohorts";
import { listPublishedPapersOfEveryExam, type PaperSummary } from "@/lib/wt/db";
import { attemptRecordsFor, type AttemptRecord } from "@/lib/wt/history";
import { paperBestTFromRows } from "@/lib/wt/progress";
import { currentMockStep, listPublishedMocksOfEveryExam, mockResultsOfEveryExam, mockSizes, mockStatus, type MockResult, type MockSize, type MockStatus, type MockStep, type MockTest } from "@/lib/wt/mock";

/**
 * The lists of a student whose test series is of another exam than ALP
 * (Station Master): the papers of the series under the exam's own tests,
 * with what the student has done on each.
 *
 * ALP's lists (lib/wt/series.ts, lib/wt/progress.ts) know five batteries
 * and nothing else, and are not touched. These read the published papers
 * of every exam, keep the ones of this exam, and ask the test series what
 * it asks for every paper: its name and order there, whether it is free,
 * and whether this student's packages open it.
 *
 * A test that is not marked (the Personality Test) never gets a T-score
 * here: every mark on it is 0, and a T-score worked from that would print
 * 50 for everyone. It is printed as "Not marked".
 */

/** The exam a series' pages are drawn for; undefined: ALP, and every page stays as it is. */
export async function examOfSeries(series: TestSeries | null | undefined): Promise<ExamSpec | undefined> {
  if (!series) return undefined;
  const named = otherExam(series.slug);
  if (named) return named;
  // A series under a name of the owner's own: it is of another exam when
  // every published paper placed in it is of that one exam.
  const placed = new Set((await seriesPlacements(series)).filter((p) => p.kind === "paper").map((p) => p.testId));
  if (placed.size === 0) return undefined;
  const exams = new Set<string>();
  for (const p of await listPublishedPapersOfEveryExam()) {
    if (!placed.has(p.id)) continue;
    exams.add(otherExamOfKind(p.category)?.id ?? "alp");
    if (exams.size > 1) return undefined;
  }
  const only = [...exams][0];
  return only && only !== "alp" ? otherExam(only) : undefined;
}

/** One paper on a student's list. */
export interface HallListPaper {
  id: string;
  slug: string;
  /** Its name in this series. */
  name: string;
  questions: number;
  minutes: number;
  /** Free in this series. */
  free: boolean;
  /** Placed in the last few days. */
  fresh: boolean;
  /** Locked for this student; `offer` is the package that opens it, when one is on sale. */
  locked: boolean;
  offer: Offer | null;
  allowance: AttemptAllowance | null;
  /** How many times the student has sat it. */
  sat: number;
  /** The last sitting. Null before the first. */
  last: { marks: number; total: number; attempted: number; at: string } | null;
  /** The best marks over every sitting; null for a test that is not marked, or before the first sitting. */
  bestMarks: number | null;
  /** The best T-score; null when none can be measured yet, and always for a test that is not marked. */
  bestT: number | null;
}

/** One test of the exam with its papers. */
export interface HallListTest {
  test: ExamTest;
  papers: HallListPaper[];
  /** How many of them the student has sat at least once. */
  sat: number;
  /** The best T-score over its papers; null when none, and always for a test that is not marked. */
  bestT: number | null;
}

/** One sitting, for the list of results. */
export interface HallListAttempt {
  id: string;
  slug: string;
  name: string;
  test: ExamTest | null;
  marks: number;
  total: number;
  attempted: number;
  at: string;
  /** Null: not measured yet, or a test that is not marked. */
  t: number | null;
}

export interface HallLists {
  exam: ExamSpec;
  series: TestSeries;
  tests: HallListTest[];
  /** Placed, and opening on a day still to come. */
  soon: { name: string; opensAt: string }[];
  /** One package that opens what is locked here; null: nothing locked, or nothing on sale. */
  offer: Offer | null;
  /** A package of theirs opens the papers here (or this is the admin). */
  holds: boolean;
  /** How many papers are on the list, and how many the student may sit now. */
  count: number;
  takeable: number;
  /** The student's sittings of these papers, newest first. */
  attempts: HallListAttempt[];
}

/** The papers of this exam that are on offer: published, and not kept for Full Mocks. */
async function papersOf(exam: ExamSpec): Promise<PaperSummary[]> {
  return (await listPublishedPapersOfEveryExam()).filter((p) => !p.mockOnly && otherExamOfKind(p.category)?.id === exam.id);
}

export async function hallLists(scope: StudentScope, series: TestSeries, exam: ExamSpec, userId: string, now: number = Date.now()): Promise<HallLists> {
  const inSeries = await papersIn(scope, series, await papersOf(exam), now);
  const papers = inSeries.rows.map((r) => r.test);
  const records: AttemptRecord[] = await attemptRecordsFor(userId, 3000, papers.map((p) => p.id));
  const allowances = allowancesFromRows(papers, records);
  const testOf = (p: PaperSummary) => otherTest(otherKind(p.category)?.test) ?? null;
  const marked = new Set(papers.filter((p) => testOf(p)?.scored !== false).map((p) => p.id));
  const scoredRecords = records.filter((a) => marked.has(a.paper_id));
  const [bestT, ts] = await Promise.all([paperBestTFromRows(scoredRecords), tScoresOf(scoredRecords.map((a) => ({ paperId: a.paper_id, marks: a.marks, total: a.total })))]);
  const tOf = new Map(scoredRecords.map((a, i) => [a.id, ts[i] ?? null]));

  const rowOf = new Map(inSeries.rows.map((r) => [r.test.id, r]));
  const listed = (p: PaperSummary): HallListPaper => {
    const row = rowOf.get(p.id);
    const mine = records.filter((a) => a.paper_id === p.id);
    const isMarked = marked.has(p.id);
    return {
      id: p.id,
      slug: p.slug,
      name: p.displayName,
      questions: p.questionCount,
      minutes: p.timeLimitMin,
      free: row?.free === true,
      fresh: row?.isNew === true,
      locked: row?.door === "locked",
      offer: inSeries.offers.get(p.id) ?? null,
      allowance: allowances.get(p.slug) ?? null,
      sat: mine.length,
      last: mine[0] ? { marks: mine[0].marks, total: mine[0].total, attempted: mine[0].attempted, at: mine[0].submitted_at } : null,
      bestMarks: isMarked && mine.length ? Math.max(...mine.map((a) => a.marks)) : null,
      bestT: isMarked ? (bestT.get(p.id) ?? null) : null,
    };
  };

  const tests: HallListTest[] = exam.tests
    .slice()
    .sort((a, b) => a.order - b.order)
    .map((test) => {
      const mine = papers.filter((p) => otherKind(p.category)?.test === test.key).map(listed);
      const best = mine.map((p) => p.bestT).filter((t): t is number => t !== null);
      return { test, papers: mine, sat: mine.filter((p) => p.sat > 0).length, bestT: test.scored && best.length ? Math.max(...best) : null };
    });

  const byId = new Map(papers.map((p) => [p.id, p]));
  const attempts: HallListAttempt[] = records.flatMap((a) => {
    const p = byId.get(a.paper_id);
    return p ? [{ id: a.id, slug: p.slug, name: p.displayName, test: testOf(p), marks: a.marks, total: a.total, attempted: a.attempted, at: a.submitted_at, t: tOf.get(a.id) ?? null }] : [];
  });

  return { exam, series, tests, soon: inSeries.soon, offer: inSeries.holds ? null : inSeries.offer, holds: inSeries.holds, count: papers.length, takeable: inSeries.takeable.length, attempts };
}

/** One sitting of a paper of another exam, for the admin's page of a student. */
export interface HallAttemptOfStudent {
  id: string;
  exam: string;
  slug: string;
  name: string;
  test: ExamTest | null;
  marks: number;
  total: number;
  attempted: number;
  at: string;
  t: number | null;
}

/** One Full Mock on a student's list. */
export interface HallListMock {
  /** The mock, under its name in this series. */
  mock: MockTest;
  /** By the mock's own window: open now, not open yet, or over. */
  status: MockStatus;
  free: boolean;
  fresh: boolean;
  /** Locked for this student; `offer` is the package that opens it, when one is on sale. */
  locked: boolean;
  offer: Offer | null;
  /** How many times the student has finished it, and the newest scorecard. */
  used: number;
  latest: MockResult | null;
  /** The student is in the middle of this mock. */
  inProgress: boolean;
  size: MockSize | null;
}

export interface HallMocks {
  exam: ExamSpec;
  rows: HallListMock[];
  /** Placed, and opening on a day still to come. */
  soon: { name: string; opensAt: string }[];
  /** One package that opens what is locked here; null: nothing locked, or nothing on sale. */
  offer: Offer | null;
  /** The mock the student is in the middle of, whichever it is. */
  sitting: MockStep | null;
  /** Every scorecard of this exam's mocks, newest first. */
  results: (MockResult & { mockName: string; mockSlug: string })[];
}

/** The Full Mocks of this exam that a series offers a student, with what the student has done on each. */
export async function hallMocks(scope: StudentScope, series: TestSeries, exam: ExamSpec, userId: string, now: number = Date.now()): Promise<HallMocks> {
  const published = (await listPublishedMocksOfEveryExam()).filter((m) => m.exam === exam.id);
  const [inSeries, every, sitting] = await Promise.all([mocksIn(scope, series, published, now), mockResultsOfEveryExam(userId, 300), currentMockStep(userId)]);
  const mocks = inSeries.rows.map((r) => r.test);
  const sizes = await mockSizes(mocks);
  const results = every.filter((r) => r.exam === exam.id);
  const rows: HallListMock[] = inSeries.rows.map((r) => {
    const mine = results.filter((x) => x.mockId === r.test.id);
    return {
      mock: r.test,
      status: mockStatus(r.test, now),
      free: r.free,
      fresh: r.isNew,
      locked: r.door === "locked",
      offer: inSeries.offers.get(r.test.id) ?? null,
      used: mine.length,
      latest: mine[0] ?? null,
      inProgress: sitting?.mock.id === r.test.id,
      size: sizes.get(r.test.id) ?? null,
    };
  });
  return { exam, rows, soon: inSeries.soon, offer: inSeries.holds ? null : inSeries.offer, sitting, results };
}
