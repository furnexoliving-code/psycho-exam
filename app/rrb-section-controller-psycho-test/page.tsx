import type { Metadata } from "next";
import { ExamPageView } from "@/components/seo/ExamPageView";
import { SITE } from "@/lib/seo/content";
import { examPage, type ExamPage } from "@/lib/seo/exams";
import { JsonLd, articleLd, breadcrumbLd, faqLd } from "@/lib/seo/jsonld";

// No package and no price on this page, so no database and no revalidate: it is built once.
const SLUG = "rrb-section-controller-psycho-test";
const PAGE = examPage(SLUG) as ExamPage;
const URL = `${SITE}/${SLUG}`;
/** The day the page first went up. The schema's "modified" is the day its facts were last checked. */
const PUBLISHED = "2026-12-20";

export const metadata: Metadata = {
  title: PAGE.title,
  description: PAGE.description,
  keywords: PAGE.keywords,
  robots: { index: true, follow: true },
  alternates: { canonical: URL },
  openGraph: { type: "article", url: URL, title: PAGE.title, description: PAGE.description, locale: "en_IN", siteName: "Kautilya Classes · Railway Psycho Test Portal" },
  twitter: { card: "summary_large_image", title: PAGE.title, description: PAGE.description },
};

export default function SectionControllerPage() {
  return (
    <>
      <JsonLd data={[
        { ...articleLd(URL, PAGE.title, PAGE.description, PAGE.name), datePublished: PUBLISHED, dateModified: PAGE.checkedOn },
        breadcrumbLd([{ name: "Home", url: `${SITE}/` }, { name: PAGE.name, url: URL }]),
        ...(PAGE.faq.length > 0 ? [faqLd(PAGE.faq)] : []),
      ]} />
      <ExamPageView page={PAGE} />
    </>
  );
}
