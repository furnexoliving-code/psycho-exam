/**
 * Reads a hall paper for the panel, and makes the copy of it the preview
 * hands to the browser.
 *
 * A hall question keeps what it shows in `stimulus` and, one day, a
 * Personality key in `scoring`. No student's account may read either
 * column, and neither is in the view the ALP loaders use, so the panel
 * reads them here with the server's key, behind requireEditor().
 *
 * Until hall papers can be published the preview has no loader of the
 * student path to go through. It takes the paper from here and strips it
 * with asCandidatePaper, so that what reaches the browser is what a
 * student's browser would get: no key, no scoring.
 */

import { requireEditor } from "@/lib/auth";
import { otherKind } from "@/lib/exam/others";
import type { HallShape } from "@/lib/exam/types";
import { rehostDeep } from "@/lib/images/host";
import { createAdminClient } from "@/lib/supabase/admin";
import { loadPaperForAdmin } from "@/lib/wt/db";
import type { InstructionBlock, OptionValue } from "@/lib/wt/types";
import { isStimulus, kindSettingsOf, type HallPaper, type HallQuestion } from "./paper";
import type { Scoring, Stimulus } from "./types";

/** One stored row with what only an editor may see. */
export interface AdminHallRow {
  id: string;
  position: number;
  promptEn: string;
  promptHi: string;
  options: OptionValue[];
  /** "" while no key is set, and always for a test that has none. */
  answer: OptionValue | "";
  imageUrl: string | null;
  /** Null when the stored data is missing or is not of the paper's shape: the row must be repaired or deleted. */
  stimulus: Stimulus | null;
  scoring: Scoring | null;
}

/**
 * A hall paper as the panel holds it. `rows` is every stored question;
 * `paper.questions` is only those with a stimulus that can be drawn, with
 * their keys. So a paper with a broken question still opens for the editor,
 * who can then repair it.
 */
export interface AdminHallPaper {
  /** The database row's own id. */
  id: string;
  slug: string;
  /** The kind: one of the ids of lib/exam (for example "asm_attention"). */
  category: string;
  isPublished: boolean;
  paper: HallPaper;
  rows: AdminHallRow[];
}

/** The question columns the panel reads. `working_en` and `working_hi` are left out: a hall answer is explained by its shape, not by stored text. */
const HALL_QUESTION_COLUMNS = "id, position, prompt_en, prompt_hi, options, answer, topic, image_url, stimulus, scoring";

interface HallQuestionRow {
  id: string;
  position: number;
  prompt_en: string | null;
  prompt_hi: string | null;
  options: unknown;
  answer: unknown;
  topic: string | null;
  image_url: string | null;
  stimulus: unknown;
  scoring: unknown;
}

interface HallPaperRow {
  id: string;
  slug: string;
  category: string | null;
  is_published: boolean | null;
  kind_settings: unknown;
  instructions: unknown;
  example_text: unknown;
}

function isOption(value: unknown): value is OptionValue {
  return typeof value === "number" || typeof value === "string";
}

function isScoring(value: unknown): value is Scoring {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
  const scoring = value as Record<string, unknown>;
  return (
    scoring.v === 1 &&
    typeof scoring.dim === "string" &&
    Array.isArray(scoring.points) &&
    scoring.points.length === 3 &&
    scoring.points.every((points) => typeof points === "number" && Number.isFinite(points))
  );
}

/** The instruction paragraphs exactly as stored: an empty list stays empty. */
function blocksOf(value: unknown): InstructionBlock[] {
  return Array.isArray(value) ? (value as InstructionBlock[]) : [];
}

function toRow(q: HallQuestionRow, shape: HallShape): AdminHallRow {
  return {
    id: q.id,
    position: q.position,
    promptEn: q.prompt_en ?? "",
    promptHi: q.prompt_hi ?? "",
    options: Array.isArray(q.options) ? q.options.filter(isOption) : [],
    answer: isOption(q.answer) ? q.answer : "",
    imageUrl: q.image_url || null,
    stimulus: isStimulus(q.stimulus, shape) ? q.stimulus : null,
    scoring: isScoring(q.scoring) ? q.scoring : null,
  };
}

/**
 * A hall paper with its keys, for an editor's page. Null: no such paper, or it is not a hall paper.
 *
 * It does not ask whether supabase/station-master.sql has been run: callers
 * ask stationMasterReady() first. On a database without the file no paper
 * can be of a hall kind, so this answers null there before it ever names a
 * new column.
 *
 * The links of the pictures are the database's own, never rewritten: the
 * editor's forms write them back.
 */
export async function loadHallPaperForAdmin(slug: string): Promise<AdminHallPaper | null> {
  await requireEditor();

  // ALP's own loader turns the row into a paper (name, clocks, features,
  // result switches), so those fields mean here what they mean everywhere.
  // Its questions are not used: it does not read the hall columns.
  const base = await loadPaperForAdmin(slug);
  if (!base?.dbId || !otherKind(base.category)) return null;

  const supabase = createAdminClient();
  const { data: paperRow, error: paperError } = await supabase
    .from("watch_papers")
    .select("id, slug, category, is_published, kind_settings, instructions, example_text")
    .eq("id", base.dbId)
    .maybeSingle();
  if (paperError) throw new Error(`Could not read the paper "${slug}": ${paperError.message}`);
  const row = paperRow as unknown as HallPaperRow | null;
  const kind = otherKind(row?.category);
  if (!row || !kind) return null;

  // A failed read is thrown, never shown as "no questions": the editor
  // would take an empty list for the truth and upload the paper again.
  const { data: questionRows, error } = await supabase
    .from("watch_questions")
    .select(HALL_QUESTION_COLUMNS)
    .eq("paper_id", row.id)
    .order("position");
  if (error) throw new Error(`Could not read the questions for "${slug}": ${error.message}`);
  const stored = (questionRows ?? []) as unknown as HallQuestionRow[];

  const rows = stored.map((q) => toRow(q, kind.shape));

  // The same fields ALP's loader gives a question (toPaper in lib/wt/db.ts,
  // which is not exported), plus the stimulus.
  const questions: HallQuestion[] = stored.flatMap((q, i) => {
    const shown = rows[i];
    if (!shown.stimulus) return [];
    return [
      {
        id: shown.id,
        tableIndex: 0,
        prompt: { en: shown.promptEn, hi: shown.promptHi },
        options: shown.options,
        answer: shown.answer,
        working: { en: "", hi: "" },
        topic: q.topic ?? "",
        ...(shown.imageUrl ? { image: shown.imageUrl } : {}),
        stimulus: shown.stimulus,
      },
    ];
  });

  const paper: HallPaper = {
    ...base,
    // ALP's loader puts the Watch Table sample's wording where a paper has
    // none of its own. A hall paper shows what is stored and nothing else.
    instructions: blocksOf(row.instructions),
    example: { ...base.example, text: blocksOf(row.example_text) },
    questions,
    kindSettings: kindSettingsOf(row.kind_settings),
  };

  return { id: row.id, slug: row.slug, category: kind.id, isPublished: row.is_published === true, paper, rows };
}

/**
 * The paper as a student's browser would get it: every answer replaced by -1, no scoring, no working.
 *
 * The picture links are rewritten to the picture domain as well, as they
 * are for a student, so the preview shows the pictures from where students
 * will fetch them.
 */
export function asCandidatePaper(paper: HallPaper): HallPaper {
  const questions: HallQuestion[] = paper.questions.map((question) => {
    // No loader puts `scoring` on a question. Should one ever do so, it stops here.
    const { scoring: _scoring, ...shown } = question as HallQuestion & { scoring?: unknown };
    return { ...shown, answer: -1, working: { en: "", hi: "" } };
  });
  return rehostDeep({ ...paper, questions });
}
