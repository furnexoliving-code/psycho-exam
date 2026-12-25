import type { Metadata } from "next";
import { ExamPageView } from "@/components/seo/ExamPageView";
import { SITE } from "@/lib/seo/content";
import { examMetadata, examNow } from "@/lib/seo/exam-now";
import { examPage, type ExamPage } from "@/lib/seo/exams";
import { LAUNCH } from "@/lib/launch";
import { JsonLd, articleLd, breadcrumbLd, faqLd } from "@/lib/seo/jsonld";

// No package and no price on this page. Its words are its own file; whether its series is open may be
// the panel's word (lib/series/public.ts), kept for an hour and cleared at once when the panel changes it.
export const revalidate = 3600;
const SLUG = "rrb-alp-cbt-2-mock-test";
const PAGE = examPage(SLUG) as ExamPage;
const URL = `${SITE}/${SLUG}`;
/** The day the page first went up. The schema's "modified" is the day its facts were last checked. */
const PUBLISHED = "2026-12-20";

const now = () => examNow(PAGE, "alp-cbt-2", revalidate, LAUNCH.cbt);

export async function generateMetadata(): Promise<Metadata> {
  return examMetadata((await now()).page, URL);
}

export default async function AlpCbt2Page() {
  const { page, statuses } = await now();
  return (
    <>
      <JsonLd data={[
        { ...articleLd(URL, page.title, page.description, page.name), datePublished: PUBLISHED, dateModified: page.checkedOn },
        breadcrumbLd([{ name: "Home", url: `${SITE}/` }, { name: page.name, url: URL }]),
        ...(page.faq.length > 0 ? [faqLd(page.faq)] : []),
      ]} />
      <ExamPageView page={page} statuses={statuses} />
    </>
  );
}
