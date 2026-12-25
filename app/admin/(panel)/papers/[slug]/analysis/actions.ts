"use server";

import { revalidatePath } from "next/cache";
import type { RemarkReply } from "@/components/admin/RemarkBox";
import { requireEditor } from "@/lib/auth";
import { logAction } from "@/lib/audit";
import { createAdminClient } from "@/lib/supabase/admin";
import { cohortsChanged } from "@/lib/wt/cohorts";
import { remarkPaperSome } from "@/lib/wt/remark";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * One step of marking a practice paper's attempts again. The page calls
 * it again and again, each time from where the last step stopped, until a
 * step says it is done. With apply unset nothing is written: the step
 * only says what would change.
 *
 * `changedBefore` is what the steps before this one changed, for the one
 * line the log gets when the work is done.
 */
export async function remarkPaperStepAction(forPaper: string, input: { after: string | null; apply: boolean; changedBefore: number }): Promise<RemarkReply> {
  try {
    await requireEditor("/admin/papers");
    const paperId = String(forPaper ?? "");
    if (!UUID.test(paperId)) throw new Error("This page is out of date. Reload it and try again.");
    const after = input?.after === null || input?.after === undefined ? null : String(input.after);
    const apply = input?.apply === true;

    const step = await remarkPaperSome(paperId, after, apply);
    if (apply && step.done) {
      const total = (Number(input?.changedBefore) || 0) + step.changed;
      const { data: paper } = await createAdminClient().from("watch_papers").select("slug, display_name").eq("id", paperId).maybeSingle();
      if (paper) {
        revalidatePath(`/admin/papers/${paper.slug}/analysis`);
        revalidatePath(`/admin/papers/${paper.slug}/results`);
      }
      // Ranks and T-scores are measured over the marks: the figures held in memory are read afresh.
      cohortsChanged();
      await logAction("Paper attempts marked again", `${(paper?.display_name as string | undefined) ?? paperId}: ${total} attempt${total === 1 ? "" : "s"} changed`);
    }
    return { ok: true, step };
  } catch (error) {
    // A redirect (signed out in the meantime) must go on its way.
    if (typeof error === "object" && error !== null && String((error as { digest?: unknown }).digest ?? "").startsWith("NEXT_REDIRECT")) throw error;
    return { ok: false, message: error instanceof Error ? error.message : String(error) };
  }
}
