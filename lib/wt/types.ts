/**
 * Domain model for the Watch Table Test (the RRB "following directions" test).
 *
 * The candidate sees a circle carrying eight letter+number pairs, one at each
 * compass point, with a compass rose at the centre. Every question names a
 * start direction, a travel direction and an end direction, and the answer is
 * always one of the numbers inside the squares.
 */

import type { KindSettings, Stimulus } from "../hall/types";

/** The eight compass points, in clockwise order starting at the top. */
export const DIRECTIONS = [
  "N",
  "NE",
  "E",
  "SE",
  "S",
  "SW",
  "W",
  "NW",
] as const;

export type Direction = (typeof DIRECTIONS)[number];

/** How each direction is written in a question, in both exam languages. */
export const DIRECTION_NAME: Record<Direction, { en: string; hi: string }> = {
  N: { en: "North", hi: "उत्तर" },
  NE: { en: "North-East", hi: "उत्तर-पूर्व" },
  E: { en: "East", hi: "पूर्व" },
  SE: { en: "South-East", hi: "दक्षिण-पूर्व" },
  S: { en: "South", hi: "दक्षिण" },
  SW: { en: "South-West", hi: "दक्षिण-पश्चिम" },
  W: { en: "West", hi: "पश्चिम" },
  NW: { en: "North-West", hi: "उत्तर-पश्चिम" },
};

/** One position on the circle: the letter shown, and the number in its square. */
export interface WatchCell {
  direction: Direction;
  letter: string;
  /** Always 1-5, matching the five options every question offers. */
  value: number;
}

/** The complete circle. Exactly one cell per direction, in DIRECTIONS order. */
export interface WatchTable {
  /** Shown above the diagram, e.g. "No. 1". */
  label: string;
  cells: WatchCell[];
  /** An uploaded picture of this table, shown in place of the drawn circle (a paper in parts: one per part). */
  imageUrl?: string;
}

/** Clockwise is "right-handedly"; anticlockwise is "left-handedly". */
export type Hand = "right" | "left";

export const HAND_NAME: Record<Hand, { en: string; hi: string }> = {
  right: { en: "right-handedly", hi: "दाएं हाथ से" },
  left: { en: "left-handedly", hi: "बाएं हाथ से" },
};

export interface Bilingual {
  en: string;
  hi: string;
}

/**
 * One paragraph of the instruction screen.
 *
 * A paragraph may carry a picture as well as words — a worked example is often
 * easier shown than described — and the picture belongs to the paragraph
 * rather than sitting in a separate list, so the two can never fall out of
 * order.
 */
export interface InstructionBlock extends Bilingual {
  /** Public URL of a picture shown under this paragraph. */
  image?: string;
  /** How wide that picture is drawn, as a share of its column (10–100). */
  imageWidthPct?: number;
}

/** One later part's instruction screen, as the admin wrote it. */
export interface PartInstructions {
  instructions: InstructionBlock[];
  example: InstructionBlock[];
}

/**
 * What a question offers and what a candidate picks: a whole number (the
 * Watch and Number Tables) or a short letter label such as "A" or "AB" (the
 * Letter Table). A value is compared exactly, so the two kinds never mix:
 * the number 5 and the label "5" cannot both exist — a token that reads as
 * a number IS a number.
 */
export type OptionValue = number | string;

export interface WatchQuestion {
  id: string;
  /** Index into the paper's tables — the diagram this question refers to. */
  tableIndex: number;
  prompt: Bilingual;
  /** The distinct values on offer, in the order shown. */
  options: OptionValue[];
  /** The correct one; always among the options. */
  answer: OptionValue;
  /** How the answer was reached, shown in the review screen. */
  working: Bilingual;
  /** What the question tests, used for the topic breakdown on the result. */
  topic?: string;
  /** A Perceptual Speed question: the figure to match. Absent on a Following Directions question. */
  image?: string;
  /** A picture per option, in option order, when the options are pictures rather than letters. */
  optionImages?: string[];
  /**
   * A map test's question as a picture (the House Position Test: the house
   * to find), shown in place of the prompt's text. `image` is then the
   * part's map, as on every map test.
   */
  promptImage?: string;
  /** A hall paper's question as data (Station Master). Absent on every ALP question. Never holds a key. */
  stimulus?: Stimulus;
}

/**
 * Which controls a candidate gets. Every switch is optional; `resolveFeatures`
 * fills in the default, so adding one here needs no data migration.
 */
export interface WatchFeatures {
  showInstructionsButton?: boolean;
  showQuestionPaperButton?: boolean;
  allowPause?: boolean;
  allowFullscreen?: boolean;
  /** Turns the mouse wheel off inside the question column. */
  lockScroll?: boolean;
  /** Runs the question column wider than its panel, as the real portal does. */
  overflowQuestions?: boolean;
  /**
   * Perceptual Speed papers only: how many questions each part shows. The
   * real portal shows the paper in parts, with Save & Next moving between
   * them. Ignored by a Following Directions paper.
   */
  questionsPerPart?: number;
  /**
   * Picture papers only: a picture shown on its own, to be memorised, for
   * this many minutes at the start of the test before the questions open.
   * The Memory Test. Zero, or no picture, means the questions open at once.
   */
  studyTimeMin?: number;
  /** One picture per part, in part order, shown for studyTimeMin before that part's questions. */
  studyImages?: string[];
  /**
   * With study screens: how many minutes each part's questions stay open
   * before the next part's study screen takes over. The parts then run on
   * the clock alone, as in the hall, and the test time is the sum.
   */
  partTimeMin?: number;
  /** With study screens: minutes of break, with a summary, between one part and the next. */
  breakTimeMin?: number;
  /**
   * With study screens: minutes of an instruction screen of its own before
   * every part after the first, as the hall's new Memory Test introduces
   * its second section (the Vehicle & Signal Position Test). Zero for none.
   */
  partInstructionMin?: number;
  /**
   * With a part instruction time: the admin's own words and worked example
   * for the parts after the first, in part order (the first entry is Part
   * 2's). A part with no entry, or an empty one, shows the portal's built-in
   * text for that part (the mock's own wording).
   */
  partInstructions?: PartInstructions[];
  /**
   * Picture papers: how large the pictures are drawn, as a percentage of
   * the usual size. 0 means the test's own usual size (Depth Perception is
   * drawn half as large again, since its block piles are finer).
   */
  pictureScale?: number;
  /** With study screens: how tall the study picture may be drawn, as a share of the screen's height (20–100). */
  studyScale?: number;
  /**
   * A Following Directions paper in parts (the Letter Table Test Type-II):
   * the pictures of the tables of the parts after the first, in part order;
   * the first part's table is the paper's own question image. Each part's
   * questions, questionsPerPart of them, are asked against its own table,
   * and Save & Next moves between the parts.
   */
  partImages?: string[];
  /**
   * Every sitting gets the questions in an order of its own, kept for that
   * sitting and shown again on its result (lib/wt/shuffle.ts). Where the
   * paper's parts carry a picture of their own — a study screen, a map, a
   * table, a pile — a question moves only within its part. Off for every
   * paper made before the switch existed.
   */
  shuffleQuestions?: boolean;
  /**
   * Every sitting gets each question's options in an order of its own, on
   * the kinds whose option is the answer itself — a count on the Brick and
   * Hidden Cube Tests, A to D on the Figure Placement Test, the values of
   * the Following Directions tests (lib/wt/shuffle.ts). An option that
   * points at a picture keeps its place. Off for every paper made before
   * the switch existed.
   */
  shuffleOptions?: boolean;
}

export const DEFAULT_FEATURES: Required<WatchFeatures> = {
  showInstructionsButton: true,
  // Off: the institute's standard paper has no question-paper page.
  showQuestionPaperButton: false,
  // Off: the hall has no pause button, and a paper whose clock can be
  // stopped is a paper whose time the server cannot vouch for.
  allowPause: false,
  allowFullscreen: true,
  lockScroll: true,
  // Off: the questions fit the panel, as the institute's standard paper has them.
  overflowQuestions: false,
  questionsPerPart: 10,
  studyTimeMin: 0,
  studyImages: [],
  partTimeMin: 0,
  breakTimeMin: 0,
  partInstructionMin: 0,
  partInstructions: [],
  pictureScale: 0,
  studyScale: 60,
  partImages: [],
  shuffleQuestions: false,
  shuffleOptions: false,
};

export function resolveFeatures(features?: WatchFeatures): Required<WatchFeatures> {
  return { ...DEFAULT_FEATURES, ...(features ?? {}) };
}

/**
 * Which parts of the result a candidate sees.
 *
 * An absent flag means shown, so a paper saved before a panel existed keeps
 * showing everything rather than silently losing sections.
 */
export interface ResultView {
  tScore?: boolean;
  /** The worked "T = 50 + 10 × …" line under the figure. */
  tScoreFormula?: boolean;
  /** Your marks · Mean · Standard deviation · Papers compared. */
  tScoreStats?: boolean;
  cutOff?: boolean;
  /**
   * Whether the marks bar counts towards the verdict.
   *
   * Off means the cut off is judged on the T-score alone. It is not a display
   * switch: a bar that decides is always stated, so that a verdict can always
   * be explained by what the candidate is shown.
   */
  cutOffMarks?: boolean;
  rank?: boolean;
  percentile?: boolean;
  accuracy?: boolean;
  expertComment?: boolean;
  topicBreakdown?: boolean;
  timeAnalysis?: boolean;
  attemptHistory?: boolean;
  review?: boolean;
  correctAnswers?: boolean;
}

const RESULT_VIEW_DEFAULTS: Required<ResultView> = {
  tScore: true,
  // Off by default: the candidate wants the figure, not its arithmetic.
  tScoreFormula: false,
  tScoreStats: false,
  cutOff: true,
  cutOffMarks: false,
  // The institute's standard result: T-Score, verdict, percentile,
  // accuracy, time, attempts and the review with the key; no rank, no
  // expert's comment, no topic breakdown unless the admin turns them on.
  rank: false,
  percentile: true,
  accuracy: true,
  expertComment: false,
  topicBreakdown: false,
  timeAnalysis: true,
  attemptHistory: true,
  review: true,
  correctAnswers: true,
};

export function resolveResultView(view?: ResultView): Required<ResultView> {
  return { ...RESULT_VIEW_DEFAULTS, ...(view ?? {}) };
}

export interface WatchPaper {
  /** Kept for Full Mocks: opens only inside a mock sitting, never from the lists. */
  mockOnly?: boolean;
  /** Which exam's series the paper belongs to (alp unless set). */
  exam?: string;
  /** The slug — what the URL and the browser's storage know the paper by. */
  id: string;
  /**
   * How the paper is shown and answered. "directions" (the default, and
   * every paper that existed before) is the Following Directions engine;
   * "figure" is the Perceptual Speed Test, a picture matched against five.
   */
  kind?: "directions" | "figure" | "hall";
  /** Which category the paper is listed under: watch, letter, number, figure. */
  category?: string;
  /** The database row's own id, so the server never re-resolves the slug. */
  dbId?: string;
  /** How many sittings the paper allows; null or absent for no limit. */
  maxAttempts?: number | null;
  title: string;
  /** e.g. "Watch Table Test - 1 (Easy Level)". */
  displayName: string;
  features?: WatchFeatures;
  /** The test's own clock, in minutes. */
  timeLimitMin: number;
  /**
   * The instruction screen runs its own separate clock. When it expires the
   * test opens by itself, exactly as it does in the hall.
   */
  instructionTimeLimitMin: number;
  instructions: InstructionBlock[];
  example: {
    table: WatchTable;
    text: InstructionBlock[];
  };
  tables: WatchTable[];
  questions: WatchQuestion[];
  /**
   * When an admin has uploaded a diagram, the exam shows that image instead of
   * drawing the table. The questions then come from the admin too.
   */
  imageUrl?: string;
  /**
   * How large the question text is drawn, as a multiplier. The admin sets a
   * starting point; the candidate can still nudge it during the test, exactly
   * as the real portal allows.
   */
  fontScale?: number;
  /** How wide the uploaded diagram is drawn, as a percentage of its column. */
  imageWidthPct?: number;
  /** Which parts of the result this paper shows. */
  resultView?: ResultView;
  /** A hall paper's public settings (Station Master). Absent on every ALP paper. */
  kindSettings?: KindSettings;
}
