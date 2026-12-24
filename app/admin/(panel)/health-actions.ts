"use server";

import { revalidatePath } from "next/cache";
import { attempt, type SaveState } from "@/lib/admin-result";
import { requireAdmin } from "@/lib/auth";
import { logAction } from "@/lib/audit";
import { runTick } from "@/lib/health";
import { saveReviewSettings } from "@/lib/settings";
import { REVIEW_SETUP, REVIEW_VERSION, reviewVersion } from "@/lib/wt/counters";

const HOME = "/admin";

/** The health card's buttons that change something lasting: the quick-rank switch, and the disk the plan allows. */
export async function healthSettingsAction(_prev: SaveState | null, fd: FormData): Promise<SaveState> {
  return attempt("Portal health", async () => {
    await requireAdmin(HOME);
    const what = String(fd.get("do") ?? "");
    if (what === "quick-on" || what === "quick-off") {
      const on = what === "quick-on";
      if (on && (await reviewVersion(true)) < REVIEW_VERSION) throw new Error(`${REVIEW_SETUP} first`);
      await saveReviewSettings({ quickRank: on });
      await logAction("Quick rank", on ? "Switched on" : "Switched off");
      revalidatePath(HOME);
      return on ? "quick rank is on: results are read from the counts" : "quick rank is off: results are worked out over every attempt, as before";
    }
    if (what === "disk") {
      const gb = Number(String(fd.get("disk_gb") ?? "").trim());
      if (!Number.isFinite(gb) || gb < 1 || gb > 100000) throw new Error("Type the disk of your Supabase plan in GB, such as 8");
      await saveReviewSettings({ diskGb: Math.round(gb * 10) / 10 });
      await logAction("Database disk", `${gb} GB`);
      revalidatePath(HOME);
      return `the database is now measured against ${gb} GB`;
    }
    throw new Error("Unknown button");
  });
}

/** As long as one press may keep the database busy. */
const PRESS_MS = 8000;

/**
 * The light job, run by hand: once ("tick"), or again and again until
 * every paper is counted or the press has used its time ("count").
 */
export async function healthRunAction(_prev: SaveState | null, fd: FormData): Promise<SaveState> {
  return attempt("Light job", async () => {
    await requireAdmin(HOME);
    if ((await reviewVersion(true)) < REVIEW_VERSION) throw new Error(`${REVIEW_SETUP} first`);
    const all = String(fd.get("do") ?? "") === "count";
    const started = Date.now();
    let folded = 0;
    let built = 0;
    let left = 0;
    let rounds = 0;
    do {
      const note = await runTick(all ? 8 : 3);
      if (!note) throw new Error("the database did not answer; try again in a minute");
      if (note.busy) {
        if (rounds === 0) throw new Error("it is running at this moment; look again in a minute");
        break;
      }
      rounds += 1;
      folded += note.folded;
      built += note.built;
      left = note.left;
      // A round that counted no paper will not count one the next time either (a paper another call is holding).
      if (note.built === 0) break;
    } while (all && left > 0 && Date.now() - started < PRESS_MS);
    revalidatePath(HOME);
    const did = `counted ${folded} new attempt${folded === 1 ? "" : "s"} and ${built} paper${built === 1 ? "" : "s"}`;
    return left > 0 ? `${did}; ${left} paper${left === 1 ? "" : "s"} still to count${all ? " (press again)" : ""}` : `${did}; every paper is counted`;
  });
}
