/**
 * A test is made once, a series is what a student prepares for, a section
 * of a series holds tests placed in it, and a package opens sections. The
 * tables are in supabase/series.sql.
 */
export type TestKind = "paper" | "mock" | "cbt";
export type SeriesKind = "psycho" | "cbt";
export type SeriesStatus = "draft" | "soon" | "live";
export type SeriesAudience = "everyone" | "own";

export interface SeriesSection {
  id: string;
  seriesId: string;
  slug: string;
  name: string;
  nameHi: string;
  /** The one kind of test the section holds. */
  holds: TestKind;
  /** Every test in it is free, the ones added later too. */
  isFree: boolean;
  sort: number;
  archived: boolean;
}

export interface TestSeries {
  id: string;
  slug: string;
  name: string;
  nameHi: string;
  /** The heading it is listed under: Psycho test (CBAT), ALP CBT-2, GDCE (departmental). */
  heading: string;
  kind: SeriesKind;
  status: SeriesStatus;
  /** everyone: any signed-in student sees it. own: only a student holding one of its packages. */
  audience: SeriesAudience;
  note: string;
  noteHi: string;
  sort: number;
  archived: boolean;
  /** In order, the archived ones included. */
  sections: SeriesSection[];
}

/** A test where it is placed: the same test may have many of these. */
export interface Placement {
  id: string;
  sectionId: string;
  kind: TestKind;
  testId: string;
  /** The name it goes by in this series; blank: the test's own. */
  title: string;
  titleHi: string;
  position: number;
  isFree: boolean;
  /** Null: open as soon as it is placed. */
  opensAt: string | null;
  createdAt: string;
}

export const HOLDS_LABEL: Record<TestKind, string> = { paper: "Practice papers", mock: "Full Mocks", cbt: "CBT tests" };
export const STATUS_LABEL: Record<SeriesStatus, string> = { draft: "Draft", soon: "Coming soon", live: "Live" };
export const KIND_OF_SERIES: Record<SeriesKind, string> = { psycho: "Psycho test", cbt: "CBT" };
