import { unstable_cache } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { PUBLIC_SERIES, type PublicKey } from "@/lib/series/public-map";
import { SERIES_TAG } from "@/lib/series/store";

/**
 * The public pages and the panel's switch.
 *
 * A few public pages speak of a series by name: the cards of the front
 * page, and the page of each exam. Each says whether that series is open
 * or on its way. Once the student pages read the test series (the switch
 * on the panel's Test Series page), these pages say what the panel says:
 * a series marked Live there is "Available now" here, with no change of
 * code. Until then, and whenever the database cannot be asked, the pages
 * stay exactly as they are written.
 */

export type { PublicKey };
export type PublicStatus = "live" | "soon";
export type PublicStatuses = Partial<Record<PublicKey, PublicStatus>>;

/** The tag of lib/settings.ts: saving the panel's switch clears what is kept here. */
const SETTINGS_TAG = "portal-settings";

interface Kept {
  /** Whether the student pages read the test series: only then does the panel speak for the public pages. */
  on: boolean;
  statuses: PublicStatuses;
}

async function ask(): Promise<Kept> {
  const supabase = createAdminClient();
  const { data: setting, error: failed } = await supabase.from("portal_settings").select("value").eq("key", "series").maybeSingle();
  if (failed) throw new Error(failed.message);
  if (((setting?.value ?? {}) as { students?: unknown }).students !== true) return { on: false, statuses: {} };

  const { data, error } = await supabase.from("test_series").select("slug, status, audience, archived_at").in("slug", Object.values(PUBLIC_SERIES).map((x) => x.series));
  if (error) throw new Error(error.message);
  const rows = (data ?? []) as { slug: string; status: string; audience: string; archived_at: string | null }[];
  const statuses: PublicStatuses = {};
  for (const key of Object.keys(PUBLIC_SERIES) as PublicKey[]) {
    const row = rows.find((r) => r.slug === PUBLIC_SERIES[key].series);
    // A series the panel does not have leaves its page as written. One it has is open to the
    // public only when it is Live for every signed-in student; anything else is "on its way".
    if (row) statuses[key] = row.status === "live" && row.audience === "everyone" && row.archived_at === null ? "live" : "soon";
  }
  return { on: true, statuses };
}

/**
 * Where the panel says each of those series stands. Null: the pages stay
 * as written (the switch is off, the series were never set up, or the
 * database could not be asked). A failure is not kept; where an answer
 * from before is still held, that one goes on being given until the
 * database answers again.
 *
 * Kept for as long as the page asking is, so a page built once an hour is
 * not rebuilt more often on this account; a change in the panel clears it
 * at once.
 */
export async function publicStatuses(keptSeconds = 300): Promise<PublicStatuses | null> {
  try {
    const kept = await unstable_cache(ask, ["public-series-statuses", String(keptSeconds)], { tags: [SERIES_TAG, SETTINGS_TAG], revalidate: keptSeconds })();
    return kept.on ? kept.statuses : null;
  } catch {
    return null;
  }
}
