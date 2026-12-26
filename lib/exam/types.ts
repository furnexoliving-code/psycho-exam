/**
 * The catalogue of exams other than ALP: the words it is written in.
 *
 * ALP's own table is lib/wt/categories.ts and stays as it is. Every other
 * exam (Station Master first) is described with these types, in one file
 * per exam, so that one more exam is one more file and not a change to the
 * code that reads the catalogue.
 *
 * Relative imports only, and no server code: scripts/verify-exam-catalog.mjs
 * compiles this folder with plain tsc.
 */

/** Which screen sits a paper of a kind. "directions" and "figure" are ALP's two. */
export type Engine = "directions" | "figure" | "hall";

/**
 * The builds of a hall question. One module of rules and one drawing per shape.
 * "dots" (a grid of dot groups with a count asked of it) and "yesno" (a
 * statement answered Y or N) are Section Controller's two own.
 */
export type HallShape = "strip" | "digits" | "route" | "ordering" | "statement" | "dots" | "yesno";

/** One test of an exam other than ALP. */
export interface ExamTest {
  /** Unique over every exam and never 1 to 5 (those are ALP's batteries). asm: 101 to 105, section-controller: 201 to 205. */
  key: number;
  /** Its place in the hall: 1 for Test 1. */
  order: number;
  /** The section name: "Intelligence Test". */
  title: string;
  hindi: string;
  /** False: the answers are stored, nothing is marked, and the test stands outside every result. */
  scored: boolean;
}

/** One kind of paper of an exam other than ALP. Its id is the value of watch_papers.category. */
export interface ExamKind {
  /** "<exam>_<name>", for example "asm_intelligence". */
  id: string;
  /** The key of the test it belongs to. */
  test: number;
  title: string;
  hindi: string;
  engine: "hall";
  shape: HallShape;
  /** What the "New paper" form is pre-filled with. Both are settings of the paper afterwards. */
  starts: { instructionMin: number; testMin: number };
}

/** The three wordings of the portal's banner that name the exam. */
export interface ExamBanner {
  /** The small tag beside the portal's name. */
  tag: string;
  /** The yellow name in the dark strip. */
  strip: string;
  /** The middle line of the masthead. No notification number unless the owner gives one. */
  notice: string;
}

export interface ExamSpec {
  /** = watch_papers.exam = mock_tests.exam = the slug of the test series. */
  id: string;
  name: string;
  short: string;
  hindi: string;
  banner: ExamBanner;
  tests: readonly ExamTest[];
  kinds: readonly ExamKind[];
  /** Starting values of a new Full Mock of this exam; settings of the mock afterwards. */
  mock: { cutOffT: number; gapMin: number; outOf30: boolean };
}
