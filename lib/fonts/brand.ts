import localFont from "next/font/local";

/**
 * The public pages' typeface: Plus Jakarta Sans (SIL Open Font Licence,
 * the text of it beside this file), one variable file of 27 KB kept in
 * the repository and served from the site's own address, so no page
 * waits on another company's font server. Latin only: Hindi is drawn in
 * the reader's own Devanagari face, which every phone already has.
 *
 * Only the public pages name it (className `brand.variable` + `font-brand`),
 * so the exam screen and the student's pages neither download it nor
 * change by a pixel.
 */
export const brand = localFont({
  src: "./PlusJakartaSans-latin.woff2",
  weight: "200 800",
  style: "normal",
  display: "swap",
  variable: "--font-brand",
  fallback: ["Segoe UI", "Arial", "Helvetica", "sans-serif"],
});
