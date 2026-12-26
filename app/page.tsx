import type { Metadata } from "next";
import { LandingPage, FAQ } from "@/components/landing/LandingPage";
import { listPackages } from "@/lib/packages";
import { publicStatuses } from "@/lib/series/public";

/** Prices change rarely; the page is rebuilt every few minutes at most. */
export const revalidate = 300;

/**
 * The public front page, the one address search engines may index. It is
 * built once for everyone; a signed-in student sees the same page, with
 * "My Dashboard" in the header in place of the login buttons.
 */
export const metadata: Metadata = {
  title: "Railway Psycho Test (CBAT) Mock Practice | Kautilya Classes",
  description:
    "Practise the railway psycho test (CBAT) on a screen like the exam hall. RRB ALP live: all 5 tests, Full Mocks, instant T-Score. Station Master next.",
  keywords: [
    "railway psycho test",
    "railway CBAT mock test",
    "RRB ALP psycho test",
    "ALP CBAT mock test",
    "computer based aptitude test railway",
    "RDSO psycho test pattern",
    "station master psycho test",
    "section controller CBAT",
    "railway psycho test online practice",
    "Kautilya Classes",
  ],
  alternates: { canonical: "https://kautilyaonline.com/" },
  robots: { index: true, follow: true },
  openGraph: {
    type: "website",
    url: "https://kautilyaonline.com/",
    siteName: "Kautilya Classes · Railway Psycho Test Portal",
    title: "Railway Psycho Test (CBAT) practice, exactly like the exam hall",
    description: "One portal for every railway exam with a CBAT. RRB ALP live: all 5 tests, Full Mock Tests, instant T-Score. As per RDSO pattern, in Hindi and English.",
    images: [{ url: "/og.jpg", width: 1200, height: 630, alt: "Kautilya Classes Railway Psycho Test Portal" }],
    locale: "en_IN",
  },
  twitter: { card: "summary_large_image" },
};

export default async function Home() {
  // Which series are open: as written on the page, or the panel's word once it speaks for the public pages.
  const [packages, statuses] = await Promise.all([listPackages("alp"), publicStatuses(revalidate)]);
  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "EducationalOrganization",
      name: "Kautilya Classes",
      url: "https://kautilyaonline.com/",
      logo: "https://kautilyaonline.com/kautilya-logo.png",
      telephone: "+919982222301",
      description: "Railway Psycho Test Portal: practice for the Computer Based Aptitude Test (CBAT) of railway exams, as per RDSO pattern.",
    },
    {
      "@context": "https://schema.org",
      "@type": "WebSite",
      name: "Kautilya Classes Railway Psycho Test Portal",
      alternateName: "Kautilya Online",
      url: "https://kautilyaonline.com/",
    },
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: FAQ.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
    },
  ];
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <LandingPage packages={packages} statuses={statuses} />
    </>
  );
}
