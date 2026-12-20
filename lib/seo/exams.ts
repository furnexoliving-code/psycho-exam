import alpCbt2 from "@/content/seo/exams/alp-cbt-2.json";
import stationMaster from "@/content/seo/exams/station-master.json";
import sectionController from "@/content/seo/exams/section-controller.json";
import metro from "@/content/seo/exams/metro.json";
import type { Faq } from "@/lib/seo/content";

/**
 * The public pages for the exams beyond the ALP psycho test: the other
 * railway and metro posts that carry an aptitude (psycho) test, and the
 * ALP second-stage CBT. One JSON file each under content/seo/exams, so
 * the words can be revised without touching code.
 *
 * These pages state what the recruitment notices say, so every fact
 * names the notice it comes from, and the page lists its sources. A
 * figure that changes from one notice to the next (a date, a count of
 * vacancies, a weightage) is always written with its notice.
 */
export interface ExamFact {
  /** "Qualifying mark", "Negative marking" ... */
  label: string;
  value: string;
  /** The notice or document that says so: "CEN 05/2024, NTPC Graduate". */
  source: string;
}

export interface ExamSource {
  label: string;
  url: string;
}

export interface ExamSection {
  h: string;
  paragraphs: string[];
  /** Points under the paragraphs, when the section is a list by nature. */
  list?: string[];
}

export interface ExamPage {
  kind: "exam";
  /** The page's address without the leading slash: "rrb-station-master-psycho-test". */
  slug: string;
  /** The short name on cards and in the breadcrumb: "Station Master CBAT". */
  name: string;
  hindi: string;
  /** The search-result title (60 characters or fewer) and description (155 or fewer). */
  title: string;
  description: string;
  keywords: string[];
  /** The page's own heading. */
  h1: string;
  intro: string[];
  introHi: string;
  /** The facts at a glance, each with the notice it comes from. */
  facts: ExamFact[];
  sections: ExamSection[];
  /** What this portal offers for the exam today, said plainly: open now, or on its way. */
  portal: { status: "live" | "coming"; h: string; paragraphs: string[] };
  faq: Faq[];
  summaryHi: string;
  /** The official documents the facts were taken from. */
  sources: ExamSource[];
  /** When the facts were last checked against those documents, as YYYY-MM-DD. */
  checkedOn: string;
}

export const EXAM_PAGES = [alpCbt2, stationMaster, sectionController, metro] as ExamPage[];

export function examPage(slug: string): ExamPage | undefined {
  return EXAM_PAGES.find((p) => p.slug === slug);
}

export function examUrl(p: ExamPage): string {
  return `/${p.slug}`;
}
