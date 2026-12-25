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

/**
 * The words a page says instead once the panel marks the exam's series
 * Live (lib/series/public.ts): only those that speak of where the series
 * stands. Everything else on the page reads the same in both states.
 */
export interface ExamLive {
  title?: string;
  description?: string;
  h1?: string;
  /** Words changed inside the longer texts: the field ("intro.0", "introHi", "summaryHi"), the words as written, the words once open. */
  swap?: [field: string, from: string, to: string][];
  /** A section's heading once open, by its heading as written. */
  headings?: Record<string, string>;
  /** An answer once open (and the question, where it too speaks of the state), by the question as written. */
  faq?: Record<string, { q?: string; a: string }>;
  portal: { h: string; paragraphs: string[] };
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
  /** What the page says instead once its series is open, where it is written as "coming". */
  live?: ExamLive;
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

const SWAP_FIELDS = (page: ExamPage): Record<string, string> => ({
  ...Object.fromEntries(page.intro.map((text, i) => [`intro.${i}`, text])),
  introHi: page.introHi,
  summaryHi: page.summaryHi,
});

/**
 * The page as it reads now: as written, or, once its series is open, with
 * the words of `live` in place of those that said it was on its way.
 */
export function examPageNow(page: ExamPage, open: boolean): ExamPage {
  const live = page.live;
  if (!open || !live || page.portal.status === "live") return page;
  const swapped = (field: string, text: string) => (live.swap ?? []).filter(([f]) => f === field).reduce((t, [, from, to]) => t.replace(from, () => to), text);
  return {
    ...page,
    title: live.title ?? page.title,
    description: live.description ?? page.description,
    h1: live.h1 ?? page.h1,
    intro: page.intro.map((text, i) => swapped(`intro.${i}`, text)),
    introHi: swapped("introHi", page.introHi),
    summaryHi: swapped("summaryHi", page.summaryHi),
    sections: page.sections.map((section) => (live.headings?.[section.h] ? { ...section, h: live.headings[section.h] } : section)),
    faq: page.faq.map((f) => {
      const now = live.faq?.[f.q];
      return now ? { q: now.q ?? f.q, a: now.a } : f;
    }),
    portal: { status: "live", h: live.portal.h, paragraphs: live.portal.paragraphs },
  };
}

/**
 * What is wrong with a page's `live` words, if anything: a swap whose
 * words are not in the text (or are there twice), a heading or a question
 * the page does not have, a title or description too long for a search
 * result. Empty when all is well; for the checks, not for the pages.
 */
export function liveProblems(page: ExamPage): string[] {
  const live = page.live;
  if (!live) return [];
  const out: string[] = [];
  const fields = SWAP_FIELDS(page);
  for (const [field, from, to] of live.swap ?? []) {
    const text = fields[field];
    if (text === undefined) out.push(`swap: no field "${field}"`);
    else if (text.split(from).length !== 2) out.push(`swap in ${field}: the words are there ${text.split(from).length - 1} times: "${from.slice(0, 60)}"`);
    else if (from === to) out.push(`swap in ${field}: nothing changes`);
  }
  for (const h of Object.keys(live.headings ?? {})) if (!page.sections.some((x) => x.h === h)) out.push(`no section headed "${h}"`);
  for (const q of Object.keys(live.faq ?? {})) if (!page.faq.some((x) => x.q === q)) out.push(`no question "${q}"`);
  if ((live.title ?? "").length > 60) out.push(`title is ${live.title?.length} characters`);
  if ((live.description ?? "").length > 155) out.push(`description is ${live.description?.length} characters`);
  if (live.portal.paragraphs.length === 0) out.push("portal: no paragraph");
  return out;
}
