/**
 * Has supabase/station-master.sql been run on this database?
 *
 * The code may be deployed before the file is run. Until then the Station
 * Master tab shows one sentence and nothing else, and every hall action
 * answers with the same sentence. The file ends by creating the function
 * station_master_version(), so asking for it tells "run" from "not run"
 * without guessing from a missing column (the same idiom as
 * series_version() in lib/series/store.ts).
 *
 * It is called only by the Station Master tab, the hall actions and the
 * mock builder's exam choice. No ALP page and no student page calls it: a
 * hall row cannot exist before the file is run, and hall code runs only
 * when it meets a hall row.
 */

import { createAdminClient } from "@/lib/supabase/admin";

export const STATION_MASTER_VERSION = 1;

/** The one sentence the admin reads while the SQL file has not been run. */
export const NOT_READY =
  "Station Master and Section Controller need one more step in the database. Open Supabase, then SQL Editor, paste the file supabase/station-master.sql and press Run. It is safe to run twice. Then reload this page.";

/** A "yes" is remembered for the life of the server process; a "no" is asked again every time. */
let known = false;

export async function stationMasterReady(): Promise<boolean> {
  if (known) return true;
  try {
    const { data, error } = await createAdminClient().rpc("station_master_version");
    if (error) return false; // 42883, PGRST202, "schema cache": the file has not been run
    known = Number(data) >= STATION_MASTER_VERSION;
    return known;
  } catch {
    return false;
  }
}
