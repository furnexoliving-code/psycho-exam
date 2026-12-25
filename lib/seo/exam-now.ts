import type { Metadata } from "next";
import { examPageNow, type ExamPage } from "@/lib/seo/exams";
import { publicStatuses, type PublicKey, type PublicStatuses } from "@/lib/series/public";

/**
 * An exam's public page as it reads now. The words are the page's own
 * file; whether its series is open is the file's word too, until the
 * panel speaks for the public pages (lib/series/public.ts). From then a
 * series made Live in the panel opens the page's "open now" wording.
 */
export async function examNow(page: ExamPage, series: PublicKey, keptSeconds: number, alsoOpen = false): Promise<{ page: ExamPage; statuses: PublicStatuses | null }> {
  const statuses = await publicStatuses(keptSeconds);
  return { page: examPageNow(page, alsoOpen || statuses?.[series] === "live"), statuses };
}

/** What the page tells search engines and link previews about itself. */
export function examMetadata(page: ExamPage, url: string): Metadata {
  return {
    title: page.title,
    description: page.description,
    keywords: page.keywords,
    robots: { index: true, follow: true },
    alternates: { canonical: url },
    openGraph: { type: "article", url, title: page.title, description: page.description, locale: "en_IN", siteName: "Kautilya Classes · Railway Psycho Test Portal" },
    twitter: { card: "summary_large_image", title: page.title, description: page.description },
  };
}
