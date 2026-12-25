import Link from "next/link";
import { notFound } from "next/navigation";
import { WatchTableDiagram } from "@/components/wt/WatchTableDiagram";
import { requireEditor } from "@/lib/auth";
import { loadPaperForAdmin } from "@/lib/wt/db";
import { otherKind } from "@/lib/exam/others";
import { createClient } from "@/lib/supabase/server";
import { DIRECTIONS, DIRECTION_NAME, resolveFeatures, resolveResultView } from "@/lib/wt/types";
import { deletePaper, duplicatePaper, saveDiagram, saveSettings } from "../actions";
import { formatInstructionLines } from "@/lib/wt/parse-instructions";
import { SaveForm } from "@/components/admin/SaveForm";
import { AdminNotice } from "@/components/admin/AdminNotice";
import { PendingButton } from "@/components/admin/PendingButton";
import { DiagramImageField } from "./DiagramImageField";
import { HallPaperEditor } from "./HallPaperEditor";
import { InstructionsEditor } from "./InstructionsEditor";
import { QuestionsPanel } from "./QuestionsPanel";
import { FigureQuestionsPanel } from "./FigureQuestionsPanel";
import { StudyPictures } from "./StudyPictures";
import { scheduleMinutes } from "@/lib/wt/schedule";
import { PICTURE_SCALES, defaultPictureScale, isMemoryTest, partInstructions } from "@/lib/wt/figure-sample";

const STUDY_SCALES = [40, 50, 60, 70, 80, 90, 100];
import { CATEGORIES, categoryTitle } from "@/lib/wt/categories";
import { isBuilt } from "@/lib/wt/built";
import { FEATURE_LABELS, FONT_STEPS, IMAGE_WIDTHS, RESULT_VIEW_LABELS } from "./labels";

/** Forty seconds for this page's actions, as the admin layout allows; the default is fifteen. */
export const maxDuration = 40;

export default async function EditWatchPaper({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ error?: string; saved?: string; q?: string }>;
}) {
  const { slug } = await params;
  // On the page itself, not only in the layout, which a request can skip.
  // An editor writes the paper; only the admin sees its results or deletes it.
  const who = await requireEditor(`/admin/papers/${slug}`);
  const isAdmin = who.role === "admin";
  const { error: noticeError, saved: noticeSaved, q: asked } = await searchParams;
  // A question to open straight away (a link from a student's report or from the analysis page). Only an id of this paper counts.
  const focusId = typeof asked === "string" ? asked : "";
  const paper = await loadPaperForAdmin(slug);
  if (!paper) notFound();
  // A paper of another exam has its own page. Nothing below is drawn for it.
  if (otherKind(paper.category)) return <HallPaperEditor slug={slug} isAdmin={isAdmin} error={noticeError} saved={noticeSaved} />;

  const supabase = await createClient();
  const { data: row } = await supabase
    .from("watch_papers")
    .select(
      "is_published, image_url, image_width_pct, font_scale, max_attempts, mock_only, series, result_view, category, sort_order, reference_mean, reference_sd, stats_min_attempts, cut_off_marks, cut_off_tscore, expert_comment",
    )
    .eq("slug", slug)
    .single();
  // The series names already in use, so a paper joins an existing group by picking it.
  const { data: seriesRows } = await supabase.from("watch_papers").select("series").not("series", "is", null);
  const seriesNames = [...new Set((seriesRows ?? []).map((r) => String(r.series ?? "").trim()).filter(Boolean))].sort();

  // Only the admin may read attempts; the count is only shown to them.
  const { count: attemptCount } = isAdmin
    ? await supabase
        .from("watch_attempts")
        .select("id", { count: "exact", head: true })
        .eq("paper_id", (await supabase.from("watch_papers").select("id").eq("slug", slug).single()).data?.id ?? "")
    : { count: null };

  const cells = paper.tables[0].cells;
  const features = resolveFeatures(paper.features);
  // A Perceptual Speed paper has no diagram and its questions are pictures;
  // the Following Directions sections are simply not shown for it.
  const figure = paper.kind === "figure";
  // A Following Directions paper in parts, a table to each: the Letter Table Test Type-II.
  const inParts = paper.category === "letter2";
  const resultView = resolveResultView(row?.result_view ?? undefined);

  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-xl font-bold text-gray-900">{paper.displayName}</h1>
        <Link
          href={`/test/${slug}`}
          target="_blank"
          className="rounded border border-gray-400 bg-white px-3 py-1.5 text-[12px] font-semibold text-gray-800 hover:bg-gray-100"
        >
          Preview the exam ↗
        </Link>
        {isAdmin && (
          <Link
            href={`/admin/papers/${slug}/results`}
            className="rounded border border-gray-400 bg-white px-3 py-1.5 text-[12px] font-semibold text-gray-800 hover:bg-gray-100"
          >
            Results{typeof attemptCount === "number" ? ` (${attemptCount})` : ""}
          </Link>
        )}
        {/* How each question went, with no student's name in it: an editor's to read as well, and where attempts are marked again. */}
        <Link
          href={`/admin/papers/${slug}/analysis`}
          className="rounded border border-gray-400 bg-white px-3 py-1.5 text-[12px] font-semibold text-gray-800 hover:bg-gray-100"
        >
          Question analysis
        </Link>
      </div>

      <AdminNotice error={noticeError} saved={noticeSaved} />

      {/* ------------------------------ Settings ------------------------------ */}
      <section className="mt-5 rounded border border-gray-300 bg-white p-5">
        <h2 className="text-[15px] font-bold text-gray-900">Timers and controls</h2>

        <SaveForm action={saveSettings} submitLabel="Save settings" className="mt-3">
          <input type="hidden" name="slug" value={slug} />

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Name in the toolbar" name="display_name" defaultValue={paper.displayName} />
            <Field label="Test name on the tabs" name="title" defaultValue={paper.title} />
            <label className="block sm:col-span-2">
              <span className="mb-1 block text-[12px] font-semibold text-gray-700">Test series (the group students see it under in Practice)</span>
              <input
                name="series"
                defaultValue={row?.series ?? ""}
                list="series-names"
                placeholder={`Blank = ${categoryTitle(paper.category ?? "watch")}`}
                className="w-full rounded border border-gray-400 px-3 py-2 text-[14px]"
              />
              <datalist id="series-names">
                {seriesNames.map((n) => (
                  <option key={n} value={n} />
                ))}
              </datalist>
              <span className="mt-1 block text-[11px] text-gray-500">
                A battery may hold many kinds of test, each with many papers: "Hidden Cube Test", "Figure Counting Test"… Papers with the same series name sit together.
              </span>
            </label>

            <Number
              label="Instruction screen time"
              name="instruction_time_min"
              defaultValue={paper.instructionTimeLimitMin}
              min={1}
              max={120}
              hint="Minutes to read the instructions. The test opens by itself when this runs out."
            />
            {features.studyTimeMin > 0 ? (
              // On a schedule the test time follows the parts' times, and
              // counts study and questions only — a break is not test time.
              <Number
                label="Test time"
                name="time_limit_min"
                defaultValue={scheduleMinutes(features, paper.questions.length, false)}
                min={1}
                max={300}
                hint="Study time + question time of every part; breaks are not counted. Set from the schedule below, so typing here changes nothing."
              />
            ) : (
              <Number
                label="Test time"
                name="time_limit_min"
                defaultValue={paper.timeLimitMin}
                min={1}
                max={300}
                hint="Minutes for the questions. The paper submits itself when this runs out."
              />
            )}
          </div>

          <h3 className="mt-6 text-[13px] font-bold text-gray-900">
            Which test this paper belongs to
          </h3>
          <label className="mt-2 block max-w-xs">
            <select
              key={row?.category ?? "watch"}
              name="category"
              defaultValue={row?.category ?? "watch"}
              className="w-full rounded border border-gray-400 px-3 py-2 text-[13px]"
            >
              {CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
            </select>
            <span className="mt-1 block text-[11px] text-gray-500">
              The block it appears under on the student&rsquo;s page, inside
              Following Directions Test.
            </span>
          </label>

          <label className="mt-3 block max-w-xs">
            <span className="mb-1 block text-[12px] font-semibold text-gray-700">
              Order in the list
            </span>
            <input
              name="sort_order"
              type="number"
              defaultValue={row?.sort_order ?? 0}
              className="w-full rounded border border-gray-400 px-3 py-2 text-[13px]"
            />
            <span className="mt-1 block text-[11px] text-gray-500">
              Lower comes first — 1, 2, 3 and so on. Papers with the same number
              fall back to the order they were created in.
            </span>
          </label>

          <h3 className="mt-6 text-[13px] font-bold text-gray-900">
            How many times a student may sit this paper
          </h3>
          <label className="mt-2 block max-w-xs">
            <input
              name="max_attempts"
              type="number"
              min={1}
              max={100}
              defaultValue={row?.max_attempts ?? ""}
              placeholder="Leave blank for no limit"
              className="w-full rounded border border-gray-400 px-3 py-2 text-[13px]"
            />
            <span className="mt-1 block text-[11px] text-gray-500">
              The student sees how many they have left. Blank means unlimited.
              The limit is enforced on the server, so it holds even if someone
              reaches the paper by its link.
            </span>
          </label>

          <h3 className="mt-6 text-[13px] font-bold text-gray-900">
            Where this paper is used
          </h3>
          <label className="mt-2 flex items-start gap-2 text-[13px] text-gray-800">
            <input type="checkbox" name="mock_only" defaultChecked={row?.mock_only === true} className="mt-0.5 h-4 w-4" />
            <span>
              <span className="font-semibold">Only for Full Mocks</span>
              <span className="mt-0.5 block text-[11px] text-gray-500">
                Ticked: the paper is left out of sectional practice and opens only inside a Full Mock, so students meet
                it fresh. Unticked: it is an ordinary sectional paper (and may still be put in a mock, though students
                can practise it first).
              </span>
            </span>
          </label>

          <h3 className="mt-6 text-[13px] font-bold text-gray-900">
            Question text size
          </h3>
          <label className="mt-2 block max-w-xs">
            <select
              key={String(row?.font_scale ?? 1)}
              name="font_scale"
              defaultValue={String(row?.font_scale ?? 1)}
              className="w-full rounded border border-gray-400 px-3 py-2 text-[13px]"
            >
              {FONT_STEPS.map((f) => (
                <option key={f.value} value={f.value}>
                  {f.label}
                </option>
              ))}
            </select>
            <span className="mt-1 block text-[11px] text-gray-500">
              The size the questions are shown at for every candidate.
            </span>
          </label>

          {inParts && (
            <div className="mt-6 grid gap-4 sm:grid-cols-3">
              <Number
                label="Questions per part"
                name="questions_per_part"
                defaultValue={features.questionsPerPart}
                min={1}
                max={100}
                unit="questions"
                hint="Part 1's questions are asked against the first table, Part 2's against the second. The hall gives 10 and 10."
              />
            </div>
          )}
          {figure && (
            <div className="mt-6 grid gap-4 sm:grid-cols-3">
              <Number
                label="Questions per part"
                name="questions_per_part"
                defaultValue={features.questionsPerPart}
                min={1}
                max={100}
                unit="questions"
                hint="The paper is shown in parts, as in the real test; Save & Next moves to the next part."
              />
              <label className="block">
                <span className="mb-1 block text-[12px] font-semibold text-gray-700">Picture size</span>
                <select
                  key={String(features.pictureScale || 0)}
                  name="picture_scale"
                  defaultValue={String(features.pictureScale || 0)}
                  className="w-full rounded border border-gray-400 px-3 py-2 text-[13px]"
                >
                  <option value="0">Usual for this test ({defaultPictureScale(paper.category)}%)</option>
                  {PICTURE_SCALES.map((n) => (
                    <option key={n} value={n}>
                      {n}%
                    </option>
                  ))}
                </select>
                <span className="mt-1 block text-[11px] text-gray-500">
                  How large every question&apos;s picture and option pictures are drawn, as a share of the usual size.
                </span>
              </label>
              <Number
                label="Study time per part"
                name="study_time_min"
                defaultValue={features.studyTimeMin}
                min={0}
                max={60}
                step="any"
                hint="Memory Test: minutes each part's study picture is shown before its questions. 0 for no study screen."
              />
              <label className="block">
                <span className="mb-1 block text-[12px] font-semibold text-gray-700">Study picture size</span>
                <select
                  key={String(features.studyScale)}
                  name="study_scale"
                  defaultValue={String(features.studyScale)}
                  className="w-full rounded border border-gray-400 px-3 py-2 text-[13px]"
                >
                  {STUDY_SCALES.map((n) => (
                    <option key={n} value={n}>
                      {n}% of the screen height
                    </option>
                  ))}
                </select>
                <span className="mt-1 block text-[11px] text-gray-500">
                  Memory Test: how tall the study picture may be drawn. The candidate scrolls if it is taller than the screen.
                </span>
              </label>
              <Number
                label="Question time per part"
                name="part_time_min"
                defaultValue={features.partTimeMin}
                min={0}
                max={120}
                step="any"
                hint="With a study time: minutes each part's questions stay open, then the next part's study screen opens by itself. The test time becomes parts × (study + questions)."
              />
              <Number
                label="Break between parts"
                name="break_time_min"
                defaultValue={features.breakTimeMin}
                min={0}
                max={30}
                step="any"
                hint="With a study time: minutes of break, with a summary of the part just finished, before the next part's study screen. The real test gives one minute."
              />
              <Number
                label="Instruction time before Part 2"
                name="part_instruction_min"
                defaultValue={features.partInstructionMin}
                min={0}
                max={30}
                step="any"
                hint="With a study time: minutes of an instruction screen of its own before every part after the first, as the hall's new Memory Test introduces its second section. 0 for none; the railway's mock gives the Vehicle & Signal Position Test 3."
              />
              {features.studyTimeMin > 0 && (
                <p className="text-[12px] text-gray-700 sm:col-span-3">
                  On this schedule the test time is set for you:{" "}
                  {Math.max(1, Math.ceil(paper.questions.length / features.questionsPerPart))} part
                  {Math.max(1, Math.ceil(paper.questions.length / features.questionsPerPart)) === 1 ? "" : "s"} × (
                  {features.studyTimeMin} study + {features.partTimeMin} questions) ={" "}
                  <strong>{scheduleMinutes(features, paper.questions.length, false)} minutes</strong>
                  {features.partInstructionMin > 0
                    ? `; each part's instruction screen tells the candidate its own ${features.studyTimeMin + features.partTimeMin} minutes`
                    : ", as the candidate is told"}
                  ; with the breaks and any instruction screens between parts the sitting runs{" "}
                  {scheduleMinutes(features, paper.questions.length)} minutes. It is kept up to date as
                  questions are added or removed.
                </p>
              )}
            </div>
          )}

          <h3 className="mt-6 text-[13px] font-bold text-gray-900">
            What the candidate can use
          </h3>
          <div className="mt-2 grid gap-x-8 gap-y-2 sm:grid-cols-2">
            {FEATURE_LABELS.map((f) => (
              <label key={f.name} className="flex items-start gap-2">
                <input
                  type="checkbox"
                  name={f.name}
                  defaultChecked={features[f.name]}
                  className="mt-0.5 h-4 w-4"
                />
                <span className="text-[13px] text-gray-800">
                  {f.label}
                  <span className="block text-[11px] text-gray-500">{f.hint}</span>
                </span>
              </label>
            ))}
          </div>

          <h3 className="mt-6 text-[13px] font-bold text-gray-900">
            What the result shows the candidate
          </h3>
          <p className="mt-1 text-[11px] text-gray-500">
            Anything switched off is left out of the answer the server sends, not
            just hidden on screen — so it cannot be read from the page either.
          </p>
          <div className="mt-2 grid gap-x-8 gap-y-2 sm:grid-cols-2">
            {RESULT_VIEW_LABELS.map((f) => (
              <label key={f.name} className="flex items-start gap-2">
                <input
                  type="checkbox"
                  name={`rv_${f.name}`}
                  defaultChecked={resultView[f.name as keyof typeof resultView]}
                  className="mt-0.5 h-4 w-4"
                />
                <span className="text-[13px] text-gray-800">
                  {f.label}
                  <span className="block text-[11px] text-gray-500">{f.hint}</span>
                </span>
              </label>
            ))}
          </div>

          <h3 className="mt-6 text-[13px] font-bold text-gray-900">Cut off</h3>
          <p className="mt-0.5 text-[11px] text-gray-600">
            Leave both blank for no qualifying bar. When both are set, a
            candidate must clear each of them. RRB&apos;s own bar is a T-score of 42.
          </p>
          <div className="mt-2 grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1 block text-[12px] font-semibold text-gray-700">
                Cut off by marks
              </span>
              <input
                name="cut_off_marks"
                type="number"
                defaultValue={row?.cut_off_marks ?? ""}
                placeholder="e.g. 14"
                className="w-full rounded border border-gray-400 px-3 py-2 text-[14px]"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-[12px] font-semibold text-gray-700">
                Cut off by T-score
              </span>
              <input
                name="cut_off_tscore"
                type="number"
                step="0.1"
                defaultValue={row?.cut_off_tscore ?? ""}
                placeholder="e.g. 42"
                className="w-full rounded border border-gray-400 px-3 py-2 text-[14px]"
              />
            </label>
          </div>

          <label className="mt-4 block">
            <span className="mb-1 block text-[12px] font-semibold text-gray-700">
              Expert&apos;s comment
            </span>
            <input
              name="expert_comment"
              defaultValue={row?.expert_comment ?? ""}
              placeholder="The level of the exam is easy-moderate"
              className="w-full rounded border border-gray-400 px-3 py-2 text-[14px]"
            />
            <span className="mt-1 block text-[11px] text-gray-500">
              Shown on every candidate&apos;s result for this paper. Leave blank to hide it.
            </span>
          </label>

          <h3 className="mt-6 text-[13px] font-bold text-gray-900">
            T-Score
          </h3>
          <p className="mt-0.5 text-[11px] text-gray-600">
            T = 50 + 10 × (marks − mean) ÷ standard deviation. Once{" "}
            <strong>{row?.stats_min_attempts ?? 5}</strong> papers have been
            submitted the live figures are used. Until then these reference
            figures stand in — leave them blank and the T-score simply waits.
            {typeof attemptCount === "number" && (
              <span className="ml-1 font-semibold">
                {attemptCount} submitted so far.
              </span>
            )}
          </p>
          <div className="mt-2 grid gap-4 sm:grid-cols-3">
            <label className="block">
              <span className="mb-1 block text-[12px] font-semibold text-gray-700">
                Reference mean
              </span>
              <input
                name="reference_mean"
                type="number"
                step="0.01"
                defaultValue={row?.reference_mean ?? ""}
                placeholder="e.g. 11.5"
                className="w-full rounded border border-gray-400 px-3 py-2 text-[14px]"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-[12px] font-semibold text-gray-700">
                Reference standard deviation
              </span>
              <input
                name="reference_sd"
                type="number"
                step="0.01"
                min="0"
                defaultValue={row?.reference_sd ?? ""}
                placeholder="e.g. 3.2"
                className="w-full rounded border border-gray-400 px-3 py-2 text-[14px]"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-[12px] font-semibold text-gray-700">
                Switch to live figures after
              </span>
              <input
                name="stats_min_attempts"
                type="number"
                min={1}
                defaultValue={row?.stats_min_attempts ?? 5}
                className="w-full rounded border border-gray-400 px-3 py-2 text-[14px]"
              />
              <span className="mt-1 block text-[11px] text-gray-500">papers</span>
            </label>
          </div>

          <label className="mt-5 flex items-start gap-2 rounded border border-amber-300 bg-amber-50 px-3 py-2">
            <input
              type="checkbox"
              name="is_published"
              defaultChecked={row?.is_published ?? false}
              className="mt-0.5 h-4 w-4"
            />
            <span className="text-[13px] text-amber-900">
              Published — students can open this paper
              <span className="block text-[11px]">
                Leave it off while you are still editing.
              </span>
            </span>
          </label>

        </SaveForm>
      </section>

      {/* ---------------------------- Instructions ---------------------------- */}
      <section className="mt-6 rounded border border-gray-300 bg-white p-5">
        <h2 className="text-[15px] font-bold text-gray-900">
          The instruction screen
        </h2>
        <p className="mt-1 text-[12px] text-gray-600">
          Every word the candidate reads before the test opens. One paragraph per
          line, English and Hindi separated by a bar.
        </p>

        <InstructionsEditor
          slug={slug}
          instructions={formatInstructionLines(paper.instructions)}
          exampleText={formatInstructionLines(paper.example.text)}
        />
      </section>

      {/* A test whose parts are introduced one by one: a screen per later part. */}
      {figure && features.partInstructionMin > 0 &&
        Array.from({ length: Math.max(2, Math.ceil(paper.questions.length / Math.max(1, features.questionsPerPart))) - 1 }, (_, i) => i + 1).map((part) => {
          const own = features.partInstructions[part - 1];
          const builtIn =
            partInstructions(paper.category ?? "", part, Math.max(1, Math.ceil(features.studyTimeMin + features.partTimeMin)), Math.max(1, Math.round(features.partInstructionMin)), features.studyTimeMin) ?? [];
          return (
            <section key={part} className="mt-6 rounded border border-gray-300 bg-white p-5">
              <h2 className="text-[15px] font-bold text-gray-900">Part {part + 1}&apos;s instruction screen</h2>
              <p className="mt-1 text-[12px] text-gray-600">
                Shown after the break, before Part {part + 1}&apos;s study screen, for {features.partInstructionMin} minute{features.partInstructionMin === 1 ? "" : "s"} or until Skip
                Instruction. The box starts with the portal&apos;s built-in text (the railway mock&apos;s own words); edit it, add a worked example below with its pictures, and save.
                Leave it blank and save to go back to the built-in text.
              </p>
              <InstructionsEditor
                slug={slug}
                part={part}
                instructions={formatInstructionLines(own?.instructions.length ? own.instructions : builtIn)}
                exampleText={formatInstructionLines(own?.example ?? [])}
              />
            </section>
          );
        })}

      {/* --------------------------- Question image --------------------------- */}
      {!figure && (
      <section className="mt-6 rounded border border-gray-300 bg-white p-5">
        <h2 className="text-[15px] font-bold text-gray-900">{inParts ? "Tables of the parts" : "Question Image"}</h2>
        <p className="mt-1 text-[12px] text-gray-600">
          {inParts
            ? `One picture per part: the table its questions are asked against. Part 1 holds questions 1 to ${features.questionsPerPart}, Part 2 the next ${features.questionsPerPart}; Save & Next moves the candidate between them.`
            : "The picture shown beside the questions during the test."}
        </p>

        <SaveForm action={saveDiagram} submitLabel="Save" className="mt-3">
          <input type="hidden" name="slug" value={slug} />

          {inParts && (
            <div className="mt-2 max-w-xl rounded border border-gray-200 bg-gray-50 p-3">
              <p className="text-[12px] font-semibold text-gray-700">Part 2 · the second table</p>
              <DiagramImageField name="part_image_2" label="Upload Part 2's table…" defaultUrl={features.partImages[0] ?? ""} />
            </div>
          )}
          <div className="max-w-xl">
            {inParts && <p className="mt-4 text-[12px] font-semibold text-gray-700">Part 1 · the first table</p>}
            <DiagramImageField defaultUrl={row?.image_url ?? ""} label={inParts ? "Upload Part 1's table…" : "Upload the question image…"}>
              <label className="mt-4 block max-w-xs">
                <span className="mb-1 block text-[12px] font-semibold text-gray-700">
                  How wide the image is drawn
                </span>
                <select
                  key={String(row?.image_width_pct ?? 100)}
                  name="image_width_pct"
                  defaultValue={String(row?.image_width_pct ?? 100)}
                  className="w-full rounded border border-gray-400 px-3 py-2 text-[13px]"
                >
                  {IMAGE_WIDTHS.map((w) => (
                    <option key={w.value} value={w.value}>
                      {w.label}
                    </option>
                  ))}
                </select>
                <span className="mt-1 block text-[11px] text-gray-500">
                  Shrinks the picture inside its own column — it never spills over.
                  Use this when your image is too big, instead of re-cropping it.
                </span>
              </label>
            </DiagramImageField>
          </div>

          {/* The eight positions are secondary now, and folded away. They take
              no part in marking: an uploaded question carries its own answer,
              and that is what the submitted choice is compared against. They
              matter only if you want the portal to DRAW the diagram, or to
              build a sample set of questions from it. */}
          <details className="mt-6 rounded border border-gray-200 bg-gray-50 p-4">
            <summary className="cursor-pointer text-[13px] font-semibold text-gray-800">
              Let the portal draw the diagram instead (optional)
            </summary>

            <p className="mt-2 text-[11px] text-gray-600">
              Only needed if you do not upload an image above, or if you want to
              build a sample set of questions. These positions are not used for
              marking — every uploaded question is checked against the answer you
              supplied with it.
            </p>

            <div className="mt-3 flex flex-col gap-6 lg:flex-row">
              <div className="min-w-0 flex-1">
                <div className="grid gap-2 sm:grid-cols-2">
                  {DIRECTIONS.map((direction) => {
                    const cell = cells.find((c) => c.direction === direction);
                    return (
                      <div key={direction} className="flex items-center gap-2">
                        <span className="w-[86px] shrink-0 text-[12px] font-semibold text-gray-700">
                          {DIRECTION_NAME[direction].en}
                        </span>
                        <input
                          name={`cell_${direction}_letter`}
                          defaultValue={cell?.letter ?? ""}
                          maxLength={2}
                          required
                          aria-label={`${DIRECTION_NAME[direction].en} letter`}
                          className="w-[58px] rounded border border-gray-400 px-2 py-1.5 text-center text-[14px] font-bold uppercase"
                        />
                        <input
                          name={`cell_${direction}_value`}
                          type="number"
                          min={0}
                          defaultValue={cell?.value ?? 1}
                          required
                          aria-label={`${DIRECTION_NAME[direction].en} number`}
                          className="w-[72px] rounded border border-gray-400 px-2 py-1.5 text-center text-[14px]"
                        />
                      </div>
                    );
                  })}
                </div>

                <p className="mt-3 text-[11px] text-gray-500">
                  Letters must all differ. Use between two and five different
                  numbers — a generated question shows five options, and they are
                  these numbers.
                </p>
              </div>

              <div className="shrink-0 lg:w-[260px]">
                <p className="mb-2 text-[12px] font-semibold text-gray-700">
                  What it would draw
                </p>
                <WatchTableDiagram table={paper.tables[0]} />
              </div>
            </div>
          </details>
        </SaveForm>
      </section>

      )}

      {/* ----------------------------- Questions ------------------------------ */}
      {figure && isMemoryTest(paper.category) && (
        <section className="mt-6 rounded border border-gray-300 bg-white p-5">
          <h2 className="text-[15px] font-bold text-gray-900">Study screens</h2>
          <p className="mt-1 text-[12px] text-gray-600">
            What the candidate memorises before each part&apos;s questions. Set the study
            time and the question time per part in the settings above.
          </p>
          <StudyPictures slug={slug} images={features.studyImages} />
        </section>
      )}

      {isBuilt(paper.category) ? (
        <QuestionsPanel slug={slug} questions={paper.questions} generator={paper.category === "yesno" ? "yesno" : "find"} focusId={focusId} />
      ) : figure ? (
        <FigureQuestionsPanel slug={slug} questions={paper.questions} category={paper.category} focusId={focusId} />
      ) : (
        <QuestionsPanel slug={slug} questions={paper.questions} focusId={focusId} />
      )}

      {/* ------------------------------- Copy -------------------------------- */}
      <section className="mt-6 rounded border border-gray-300 bg-white p-5">
        <h2 className="text-[15px] font-bold text-gray-900">Make another test from this one</h2>
        <p className="mt-1 text-[12px] text-gray-600">
          Copies the diagram, the instructions, every setting and all{" "}
          {paper.questions.length} questions. The copy starts unpublished, so you
          can change the questions before any student sees it.
        </p>

        <form action={duplicatePaper} className="mt-3 flex flex-wrap items-end gap-3">
          <input type="hidden" name="slug" value={slug} />
          <label className="block">
            <span className="mb-1 block text-[12px] font-semibold text-gray-700">
              Name for the copy
            </span>
            <input
              name="display_name"
              placeholder={`${paper.displayName} (copy)`}
              className="w-[280px] rounded border border-gray-400 px-3 py-2 text-[13px]"
            />
          </label>
          <PendingButton
            pendingLabel="Copying…"
            className="rounded bg-indigo-800 px-6 py-2 text-sm font-semibold text-white hover:bg-indigo-900 disabled:opacity-60"
          >
            Copy this test
          </PendingButton>
        </form>
      </section>

      {isAdmin && (
        <form action={deletePaper} className="mt-10 border-t border-gray-300 pt-4">
          <input type="hidden" name="slug" value={slug} />
          <PendingButton
            pendingLabel="Deleting…"
            confirm={`Delete "${paper.displayName}"?\n\nIts questions, every student's results for it, and any sitting in progress go with it. This cannot be undone.`}
            className="text-[12px] font-semibold text-red-700 hover:underline disabled:opacity-60"
          >
            Delete this paper, its questions and all its results
          </PendingButton>
        </form>
      )}
    </>
  );
}

function Field({
  label,
  name,
  defaultValue,
}: {
  label: string;
  name: string;
  defaultValue?: string;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-[12px] font-semibold text-gray-700">{label}</span>
      <input
        name={name}
        defaultValue={defaultValue}
        className="w-full rounded border border-gray-400 px-3 py-2 text-[14px]"
      />
    </label>
  );
}

function Number({
  label,
  name,
  defaultValue,
  min,
  max,
  hint,
  unit = "minutes",
  step,
}: {
  label: string;
  name: string;
  defaultValue: number;
  min: number;
  max: number;
  hint: string;
  /** What the number counts; most fields here are minutes. */
  unit?: string;
  /** "any" lets a field take half minutes. */
  step?: string;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-[12px] font-semibold text-gray-700">{label}</span>
      <div className="flex items-center gap-2">
        <input
          name={name}
          type="number"
          min={min}
          max={max}
          step={step}
          defaultValue={defaultValue}
          className="w-[110px] rounded border border-gray-400 px-3 py-2 text-[14px]"
        />
        <span className="text-[13px] text-gray-600">{unit}</span>
      </div>
      <span className="mt-1 block text-[11px] text-gray-500">{hint}</span>
    </label>
  );
}
