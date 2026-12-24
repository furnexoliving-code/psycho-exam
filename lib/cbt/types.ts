/**
 * The CBT practice tests: an ordinary computer-based test of text questions,
 * each kept in English and in Hindi, four options, sections, a mark for a
 * right answer and a part of a mark off for a wrong one. Built for ALP
 * CBT-2 practice; nothing here is tied to it, so another exam's written
 * test is a row in the panel, not new code.
 *
 * It shares the accounts, the packages and the panel with the psycho tests
 * and nothing else: no generators, no T-Score, no cohorts.
 */

export type Lang = "en" | "hi";

/** One section of a test, in the order the test lists them. */
export interface CbtSection {
  /** Short and stable: "maths", "reasoning". Questions name their section by it. */
  key: string;
  en: string;
  hi: string;
}

/** A test as the lists and the headers show it: everything but the questions. */
export interface CbtTest {
  id: string;
  slug: string;
  titleEn: string;
  titleHi: string;
  /** A short label that groups tests on the list: "Part A", "Part B", "Mathematics". */
  group: string;
  /** One line under the title. */
  noteEn: string;
  noteHi: string;
  durationMin: number;
  /** Marks for a right answer. */
  marksRight: number;
  /** The part of a mark taken off for a wrong answer: 1 and 3 are one third. A zero on top means none. */
  negNum: number;
  negDen: number;
  sections: CbtSection[];
  /** free: any signed-in student. paid: a student holding any package. */
  access: "free" | "paid";
  /** How many questions the published paper holds. */
  questionCount: number;
  isPublished: boolean;
  publishedAt: string | null;
  /** Goes up by one on every publish; the shared cache of the paper is kept under it. */
  version: number;
  sort: number;
}

/** A question as a student gets it while the test runs: no answer, no explanation. */
export interface CbtQuestion {
  id: string;
  /** The key of its section; empty when the test has none. */
  section: string;
  qEn: string;
  qHi: string;
  /** Four options. A language left blank falls back to the other one on screen. */
  optionsEn: string[];
  optionsHi: string[];
  /** A picture under the question, when it needs one. */
  image: string | null;
}

/** What the server keeps back until the attempt is submitted. */
export interface CbtKeyEntry {
  /** 0 to 3: which option is right. */
  answer: number;
  explainEn: string;
  explainHi: string;
  /** What the question is filed under ("Percentage"); left out when it has no topic. Kept with the key, so it is shown with a result and never while the test runs. */
  topic?: string;
}

/** The answer key of one published paper, by question id. */
export type CbtKey = Record<string, CbtKeyEntry>;

/** The options a student chose, by question id (0 to 3). A question left out was not answered. */
export type CbtAnswers = Record<string, number>;

export interface CbtSectionMark {
  key: string;
  total: number;
  right: number;
  wrong: number;
  blank: number;
  score: number;
}

export interface CbtMarks {
  right: number;
  wrong: number;
  blank: number;
  /** To two decimals: a third of a mark off does not come out whole. */
  score: number;
  maxScore: number;
  sections: CbtSectionMark[];
}

/** One sitting of one test by one student. */
export interface CbtAttempt {
  id: string;
  testId: string;
  startedAt: string;
  endsAt: string;
  submittedAt: string | null;
  /** Came in after the time was up: marked, but kept out of the ranking. */
  late: boolean;
  /** The student's first finished attempt, in time: the only one that is ranked. */
  ranked: boolean;
  lang: Lang;
  answers: CbtAnswers;
  /** Null until it is submitted. */
  marks: CbtMarks | null;
  secondsUsed: number | null;
}

export interface CbtStanding {
  /** 1 is the best score. Equal scores share a rank. */
  rank: number;
  outOf: number;
  /** The share of ranked students this one did better than, as a percentage. */
  percentile: number;
}

/** A question as the panel edits it: the answer and the explanation with it. */
export interface CbtQuestionDraft {
  id: string;
  position: number;
  section: string;
  qEn: string;
  qHi: string;
  optionsEn: string[];
  optionsHi: string[];
  answer: number;
  explainEn: string;
  explainHi: string;
  image: string | null;
  /** What the question is filed under, as typed; empty when it has no topic. */
  topic: string;
}

/** The same question before it has a row: what the import and the form produce. */
export type CbtQuestionInput = Omit<CbtQuestionDraft, "id" | "position">;

/* ------------------------------------------------------------------------ */
/* What each screen is given. The pages load these; the views only draw.    */
/* ------------------------------------------------------------------------ */

/** Who is signed in, for the masthead every student page carries. */
export interface CbtStudent {
  name: string;
  /** The student's own photo, when they have given one. */
  photoUrl: string | null;
}

/** One card on the list of tests. */
export interface CbtListItem {
  test: CbtTest;
  /** A paid test this student does not hold a package for. */
  locked: boolean;
  /** An attempt is running: the button resumes it. */
  open: boolean;
  /** Finished attempts by this student. */
  attempts: number;
  /** The best finished attempt, when there is one. */
  best: { attemptId: string; score: number; maxScore: number; at: string } | null;
  /** How many students have finished this test; null while that is too few to show. */
  students: number | null;
  /** Where the pages read the test series: the package that opens this test while it is locked (null: none on sale). */
  offer?: { name: string; price: string; href: string } | null;
  /** Placed in the series within the last days. */
  fresh?: boolean;
}

export interface CbtListProps {
  student: CbtStudent;
  items: CbtListItem[];
  /** Where the pages read the test series: the series' own name over the page, and its tests still to open. */
  heading?: { title: string; hindi: string };
  soon?: { name: string; opensAt: string }[];
}

/** One earlier attempt, on the page before a test starts. */
export interface CbtPastAttempt {
  id: string;
  at: string;
  score: number;
  maxScore: number;
  late: boolean;
  ranked: boolean;
}

export interface CbtIntroProps {
  student: CbtStudent;
  test: CbtTest;
  locked: boolean;
  /** An attempt is running and its time is not over. */
  resume: boolean;
  /** How many more attempts this student may start. */
  attemptsLeft: number;
  past: CbtPastAttempt[];
  /** Why the student was sent back here from the exam page, when they were: no attempts left, or the test could not be started. */
  notice?: "full" | "error" | null;
  /** Where the pages read the test series, why the test is shut for this student: said in place of the "any package" words. */
  shut?: { title: string; hindi: string; text: string; href: string; link: string };
}

export interface CbtExamProps {
  test: CbtTest;
  questions: CbtQuestion[];
  attemptId: string;
  /** Counted by the server's clock when the page was made. */
  secondsLeft: number;
  student: CbtStudent;
  /** Where the browser goes once the attempt is in. */
  resultHref: string;
}

export interface CbtResultProps {
  student: CbtStudent;
  test: CbtTest;
  questions: CbtQuestion[];
  answerKey: CbtKey;
  attempt: CbtAttempt;
  marks: CbtMarks;
  /** Null when the attempt is not ranked, or too few students are ranked yet. */
  standing: CbtStanding | null;
  /** Why there is no standing, in a line a student can read; null when there is one. */
  standingNote: string | null;
  /** The share of students who got each question right, as a whole percentage by question id; null while too few have been counted. */
  shares?: CbtShares | null;
}

/** How the students of a test did on each question: counted once each, on their first attempt handed in on time. */
export interface CbtShares {
  /** How many students the shares are of. */
  students: number;
  /** By question id: the share who chose the right option, 0 to 100. */
  right: Record<string, number>;
}
