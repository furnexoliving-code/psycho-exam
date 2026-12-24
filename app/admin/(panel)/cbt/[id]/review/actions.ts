"use server";

import { revalidatePath } from "next/cache";
import { attempt, type SaveState } from "@/lib/admin-result";
import { requireEditor } from "@/lib/auth";
import { logAction } from "@/lib/audit";
import { isId, loadTestDetails } from "@/lib/cbt/admin-store";
import { cbtChanged } from "@/lib/cbt/cache";
import { countWaiting, remarkSome, resetCounts, type RemarkStep } from "@/lib/cbt/review";

/**
 * What the review page of a CBT test can do: count what waits, start the
 * counts again, and mark the attempts again. Each checks who is asking
 * first, and each is written in the panel's log.
 */

const BACK = "/admin/cbt";

function pageOf(id: string): string {
  return `${BACK}/${id}/review`;
}

async function titleOf(id: string): Promise<string> {
  const test = await loadTestDetails(id);
  if (!test) throw new Error("That test no longer exists");
  return test.titleEn;
}

/** The small buttons of the page: `do` says which. */
export async function reviewAction(_prev: SaveState | null, formData: FormData): Promise<SaveState> {
  const what = String(formData.get("do") ?? "");
  return attempt(what === "reset" ? "Counts" : "Counting", async () => {
    await requireEditor(BACK);
    const id = String(formData.get("test_id") ?? "");
    if (!isId(id)) throw new Error("This page is out of date. Reload it and try again.");
    const title = await titleOf(id);

    if (what === "count") {
      const { waiting, students } = await countWaiting(id);
      revalidatePath(pageOf(id));
      cbtChanged();
      return waiting > 0
        ? `${students.toLocaleString("en-IN")} students are counted and ${waiting.toLocaleString("en-IN")} still wait: press again`
        : `every ranked attempt is counted (${students.toLocaleString("en-IN")} students)`;
    }
    if (what === "reset") {
      const again = await resetCounts(id);
      // Counted straight away as far as a press allows, so the page does not come back empty.
      const { waiting } = await countWaiting(id);
      revalidatePath(pageOf(id));
      cbtChanged();
      await logAction("CBT answer counts started again", `${title}: ${again} attempt${again === 1 ? "" : "s"}`);
      return waiting > 0
        ? `started again; ${waiting.toLocaleString("en-IN")} attempts still to count: press "Count them now"`
        : `started again and counted afresh (${again.toLocaleString("en-IN")} attempt${again === 1 ? "" : "s"})`;
    }
    throw new Error("Unknown button");
  });
}

export type RemarkReply = { ok: true; step: RemarkStep } | { ok: false; message: string };

/**
 * One step of marking a test's attempts again. The page calls it again
 * and again, each time from where the last step stopped, until a step
 * says it is done. With apply unset nothing is written: the step only
 * says what would change.
 *
 * `changedBefore` is what the steps before this one changed, for the one
 * line the log gets when the work is done.
 */
export async function remarkStepAction(input: { testId: string; version: number; after: string | null; apply: boolean; changedBefore: number }): Promise<RemarkReply> {
  try {
    await requireEditor(BACK);
    const testId = String(input?.testId ?? "");
    const after = input?.after === null || input?.after === undefined ? null : String(input.after);
    const version = Number(input?.version);
    if (!isId(testId) || !Number.isInteger(version) || (after !== null && !isId(after))) throw new Error("This page is out of date. Reload it and try again.");
    const apply = input?.apply === true;

    const step = await remarkSome(testId, version, after, apply);
    if (apply && step.done) {
      const total = (Number(input?.changedBefore) || 0) + step.changed;
      revalidatePath(pageOf(testId));
      await logAction("CBT attempts marked again", `${await titleOf(testId)}: version ${version}, ${total} attempt${total === 1 ? "" : "s"} changed`);
    }
    return { ok: true, step };
  } catch (error) {
    // A redirect (signed out in the meantime) must go on its way.
    if (typeof error === "object" && error !== null && String((error as { digest?: unknown }).digest ?? "").startsWith("NEXT_REDIRECT")) throw error;
    return { ok: false, message: error instanceof Error ? error.message : String(error) };
  }
}
