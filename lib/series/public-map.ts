/**
 * The public pages that speak of a series by name: its card on the front
 * page, and the exam's own page. Keyed by the name the series goes by in
 * those pages; `series` is its slug in the panel, `page` the address of
 * the exam's page, and `pageFollows` whether that page itself says "open"
 * or "coming" (the ALP guide does not: it is a guide to the exam, and
 * only its card on the front page speaks of the series).
 * `written` is how those pages speak of the series as they are written:
 * what they say until the panel speaks for them.
 *
 * Plain facts with nothing of the server in them, so the panel and the
 * public pages can both read this file.
 */
export const PUBLIC_SERIES = {
  alp: { series: "alp", page: "/rrb-alp-psycho-test", pageFollows: false, written: "live" },
  "station-master": { series: "asm", page: "/rrb-station-master-psycho-test", pageFollows: true, written: "soon" },
  "section-controller": { series: "section-controller", page: "/rrb-section-controller-psycho-test", pageFollows: true, written: "soon" },
  "train-operator": { series: "train-operator", page: "/metro-psycho-test", pageFollows: true, written: "soon" },
  "alp-cbt-2": { series: "alp-cbt-2", page: "/rrb-alp-cbt-2-mock-test", pageFollows: true, written: "soon" },
} as const;

export type PublicKey = keyof typeof PUBLIC_SERIES;

/** Where the website speaks of this series of the panel, if it does. */
export function publicPlaceOf(seriesSlug: string): { page: string; pageFollows: boolean } | null {
  return Object.values(PUBLIC_SERIES).find((x) => x.series === seriesSlug) ?? null;
}
