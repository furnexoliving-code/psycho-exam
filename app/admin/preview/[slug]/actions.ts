"use server";

import { requireEditor } from "@/lib/auth";
import { loadHallPaperForAdmin } from "@/lib/hall/db";
import { stationMasterReady } from "@/lib/hall/ready";
import type { OptionValue } from "@/lib/wt/types";

/**
 * The answer keys of one Station Master paper, for the result at the end
 * of the editor's preview.
 *
 * The preview asks for them only when the run is over. Until then nothing
 * the page holds carries a key, as it will be for a student, whose result
 * will get the keys from the server after the end in the same way.
 *
 * Editors only: anyone else gets the page that is not there. `null` means
 * there is nothing to give (no such paper, or the database is not ready).
 */
export async function previewKeys(slug: string): Promise<Record<string, OptionValue | ""> | null> {
  await requireEditor();
  if (typeof slug !== "string" || slug.length === 0 || slug.length > 200) return null;
  if (!(await stationMasterReady())) return null;
  const found = await loadHallPaperForAdmin(slug);
  if (!found) return null;
  const keys: Record<string, OptionValue | ""> = {};
  for (const question of found.paper.questions) keys[question.id] = question.answer;
  return keys;
}
