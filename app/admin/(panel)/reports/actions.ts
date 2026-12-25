"use server";

import { revalidatePath } from "next/cache";
import { attempt, type SaveState } from "@/lib/admin-result";
import { requireEditor } from "@/lib/auth";
import { logAction } from "@/lib/audit";
import { resolvePaper, resolveQuestions } from "@/lib/reports";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function flagsWord(n: number): string {
  return `${n.toLocaleString("en-IN")} flag${n === 1 ? "" : "s"}`;
}

/**
 * Clears open flags once the questions have been looked at. `do` says
 * which: one question ("one:<id>"), the ticked questions, or every flag
 * of the paper the list is narrowed to.
 */
export async function reportsAction(_prev: SaveState | null, formData: FormData): Promise<SaveState> {
  return attempt("Reports", async () => {
    await requireEditor("/admin/reports");
    const what = String(formData.get("do") ?? "");

    if (what === "paper") {
      const paperId = String(formData.get("paper_id") ?? "");
      const paperName = String(formData.get("paper_name") ?? "").slice(0, 120);
      if (!UUID.test(paperId)) throw new Error("Choose a paper first");
      const cleared = await resolvePaper(paperId);
      revalidatePath("/admin/reports");
      revalidatePath("/admin");
      await logAction("Question reports cleared", `${paperName || paperId}: every open flag (${flagsWord(cleared)})`);
      return cleared === 0 ? "nothing was open on this paper any more" : `${flagsWord(cleared)} of ${paperName || "the paper"} cleared`;
    }

    const ids = (what.startsWith("one:") ? [what.slice(4)] : what === "ticked" ? formData.getAll("ids").map(String) : []).filter((id) => UUID.test(id));
    if (ids.length === 0) throw new Error("Tick the questions to clear first");
    const cleared = await resolveQuestions(ids);
    revalidatePath("/admin/reports");
    revalidatePath("/admin");
    await logAction("Question reports cleared", ids.length === 1 ? ids[0] : `${ids.length} questions (${flagsWord(cleared)})`);
    return `${flagsWord(cleared)} on ${ids.length.toLocaleString("en-IN")} question${ids.length === 1 ? "" : "s"} cleared`;
  });
}
