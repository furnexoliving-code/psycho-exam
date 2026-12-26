import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminNotice } from "@/components/admin/AdminNotice";
import { PendingButton } from "@/components/admin/PendingButton";
import { Reference } from "@/components/hall/shapes";
import { requireEditor } from "@/lib/auth";
import { isScoredKind } from "@/lib/exam";
import { otherExamOfKind, otherKind, otherTest } from "@/lib/exam/others";
import { loadHallPaperForAdmin } from "@/lib/hall/db";
import { drawable, type DrawName } from "@/lib/hall/inserts";
import { startingInstructions } from "@/lib/hall/instructions";
import { MEMORY_MINUTES_MAX, memoryMinutes, memoryTimes } from "@/lib/hall/memory";
import { NOT_READY, stationMasterReady } from "@/lib/hall/ready";
import { createClient } from "@/lib/supabase/server";
import { formatInstructionLines } from "@/lib/wt/parse-instructions";
import { resolveResultView } from "@/lib/wt/types";
import { seriesSettings } from "@/lib/settings";
import { deleteHallPaper, duplicateHallPaper, saveHallSettings } from "../hall-actions";
import { CheckPanel } from "./hall/CheckPanel";
import { DigitsForm } from "./hall/DigitsForm";
import { DotsForm } from "./hall/DotsForm";
import { HallSaveForm } from "./hall/HallSaveForm";
import { MemoryForm } from "./hall/MemoryForm";
import { amberBox, card, field, heading, helpBox, hint, label, lead, plain, primary, subHeading } from "./hall/look";
import { OrderingForm } from "./hall/OrderingForm";
import { PublishPanel } from "./hall/PublishPanel";
import { QuestionList } from "./hall/QuestionList";
import { RouteForm } from "./hall/RouteForm";
import { StatementForm } from "./hall/StatementForm";
import { StripForm } from "./hall/StripForm";
import { Table1Field } from "./hall/Table1Field";
import { YesNoForm } from "./hall/YesNoForm";
import { InstructionsEditor } from "./InstructionsEditor";
import { RESULT_VIEW_LABELS } from "./labels";

/** What each line the portal draws itself shows, in the words of the help box under the instructions. */
const DRAWN: Record<DrawName, string> = {
  example1: "the first worked example, drawn like a question of this test with its right answer chosen",
  example2: "the second worked example, drawn the same way",
  solution1: "the first example solved step by step, with Table 1 of this paper",
  solution2: "the second example solved step by step, with Table 1 of this paper",
  table1: "Table 1 of this paper, as saved under Settings of this test",
  table2: "Table 2, the twelve figures with their numbers",
};

/** A hint of ALP's result switches that speaks of a diagram, which these tests do not have. */
const SWITCH_HINTS: Record<string, string> = { review: "Every question as it was shown, with the student's answer." };

/**
 * The page of one paper of an exam other than ALP (Station Master,
 * Section Controller, Metro): its settings, its instructions,
 * the upload form of its test, the questions drawn as the student will see
 * them, the check and the preview.
 *
 * ALP's paper page hands a paper of another exam over to this component
 * and draws nothing else for it. Everything here writes through
 * hall-actions.ts, except the instructions, which are the same for every
 * paper and use the action ALP's page uses.
 */
export async function HallPaperEditor({ slug, isAdmin, error, saved }: { slug: string; isAdmin: boolean; error?: string; saved?: string }) {
  // The page has asked already. Asked here too, so this never draws a paper for anyone else, whoever renders it.
  await requireEditor(`/admin/papers/${slug}`);

  if (!(await stationMasterReady())) {
    return (
      <>
        <BackLink />
        <p role="alert" className="mt-3 max-w-3xl rounded border border-amber-300 bg-amber-50 px-4 py-3 text-[13px] leading-relaxed text-amber-900">
          {NOT_READY}
        </p>
      </>
    );
  }

  const loaded = await loadHallPaperForAdmin(slug);
  const kind = otherKind(loaded?.category);
  const test = otherTest(kind?.test);
  const exam = otherExamOfKind(kind?.id);
  if (!loaded || !kind || !test || !exam) notFound();

  const supabase = await createClient();
  const { data: row } = await supabase
    .from("watch_papers")
    .select("max_attempts, mock_only, result_view, sort_order, reference_mean, reference_sd, stats_min_attempts, cut_off_marks, cut_off_tscore, expert_comment")
    .eq("id", loaded.id)
    .maybeSingle();

  const { paper, rows } = loaded;
  const settings = paper.kindSettings;
  const shape = kind.shape;
  const scored = isScoredKind(kind.id);
  const resultView = resolveResultView(row?.result_view ?? undefined);
  // A drawing of the portal's own is offered where the test's own text uses it. Metro's picture tests are other
  // tests than Station Master's Intelligence Test, so its two drawn examples are not theirs.
  const starting = startingInstructions(kind.id);
  const marks = drawable(shape).filter((name) => exam.id !== "train-operator" || starting.some((block) => block.en.includes(`{draw:${name}}`)));
  const memory = shape === "memory" ? memoryTimes(settings) : null;
  const parts = new Set(rows.flatMap((one) => (one.stimulus?.t === "memory" ? [one.stimulus.group] : []))).size;
  const count = rows.length;
  const oldWay = !(await seriesSettings()).students;
  const jumps = [
    { href: "#settings", label: "Settings" },
    ...(shape === "ordering" ? [{ href: "#test-settings", label: "Table 1" }] : []),
    { href: "#instructions", label: "Instructions" },
    { href: "#questions", label: `Questions · ${count}` },
    { href: "#check", label: "Check and preview" },
    { href: "#publish", label: "Publish" },
    { href: "#copy", label: "Copy" },
  ];

  return (
    <>
      <BackLink exam={exam} />
      <div className="mt-2 flex flex-wrap items-center gap-3">
        <h1 className="text-xl font-bold text-gray-900">{paper.displayName}</h1>
        <span className={`rounded px-2 py-0.5 text-[11px] font-semibold ${loaded.isPublished ? "bg-green-100 text-green-800" : "bg-gray-200 text-gray-700"}`}>{loaded.isPublished ? "Published" : "Draft"}</span>
        <a href={`/admin/preview/${slug}`} target="_blank" rel="noreferrer" className={plain} title="Opens in a new tab. Nothing you do there is saved.">
          Preview as the student will see it ↗
        </a>
      </div>
      <p className="mt-1 text-[13px] text-gray-600">
        {exam.short} · Test {test.order} · {test.title}
        <span lang="hi"> / {test.hindi}</span> · {count === 0 ? "no questions yet" : `${count} question${count === 1 ? "" : "s"}`}
        {!scored ? " · not marked" : ""}
      </p>

      <nav className="mt-3 flex flex-wrap gap-1.5" aria-label="On this page">
        {jumps.map((jump) => (
          <a key={jump.href} href={jump.href} className="rounded-full border border-gray-300 bg-white px-3 py-1 text-[12px] font-semibold text-gray-700 hover:border-indigo-700 hover:text-indigo-800">
            {jump.label}
          </a>
        ))}
      </nav>

      <AdminNotice error={error} saved={saved} />

      {/* ------------------------------ 1. Settings ------------------------------ */}
      <section id="settings" className={card}>
        <h2 className={heading}>Settings</h2>

        <HallSaveForm action={saveHallSettings.bind(null, slug)} submitLabel="Save settings" className="mt-3">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block sm:col-span-2">
              <span className={label}>Name of the paper</span>
              <input name="display_name" defaultValue={paper.displayName} required maxLength={200} className={field} />
            </label>
            <Minutes label="Minutes for reading the instructions" name="instruction_time_min" defaultValue={paper.instructionTimeLimitMin} max={120} note="The test opens by itself when this time is over." />
            {memory ? (
              <div className="block">
                <span className={label}>Minutes for the test</span>
                <p className="text-[14px] font-semibold text-gray-900">
                  {paper.timeLimitMin} {paper.timeLimitMin === 1 ? "minute" : "minutes"}
                </p>
                <span className={hint}>
                  Set by the portal from the parts and the three times below
                  {parts > 0 ? `: ${parts} ${parts === 1 ? "part" : "parts"} × (${memory.studyMin} + ${memory.answerMin})${parts > 1 ? ` + ${parts - 1} × ${memory.gapMin} interval` : ""} = ${memoryMinutes(memory, parts)}.` : ". Add the first part below."}
                </span>
              </div>
            ) : (
              <Minutes label="Minutes for the test" name="time_limit_min" defaultValue={paper.timeLimitMin} max={300} note="The paper is handed in by itself when this time is over." />
            )}
            {memory && (
              <div className="grid gap-4 sm:col-span-2 sm:grid-cols-3">
                <Minutes label="Memory Screen of each part" name="memory_study_min" defaultValue={memory.studyMin} max={MEMORY_MINUTES_MAX} note="How long the student sees the map with the names." />
                <Minutes label="Test Screen of each part" name="memory_answer_min" defaultValue={memory.answerMin} max={MEMORY_MINUTES_MAX} note="How long the student has for the questions of the part." />
                <Minutes label="Interval between two parts" name="memory_gap_min" defaultValue={memory.gapMin} min={0} max={MEMORY_MINUTES_MAX} note="0 for no interval. The sample test gives 1 minute each." />
              </div>
            )}
            <label className="block">
              <span className={label}>Attempts allowed</span>
              <input name="max_attempts" type="number" min={1} max={100} defaultValue={row?.max_attempts ?? ""} placeholder="Blank = no limit" className={`${field} max-w-[220px]`} />
              <span className={hint}>How many times one student may sit this paper. Blank means no limit.</span>
            </label>
            <label className="block">
              <span className={label}>Order in the list</span>
              <input name="sort_order" type="number" defaultValue={row?.sort_order ?? 0} className={`${field} max-w-[220px]`} />
              <span className={hint}>Lower comes first: 1, 2, 3 and so on. Papers with the same number stand in the order they were made.</span>
            </label>
          </div>

          <label className="mt-5 flex items-start gap-2 text-[13px] text-gray-800">
            <input type="checkbox" name="mock_only" defaultChecked={row?.mock_only === true} className="mt-0.5 h-4 w-4" />
            <span>
              <span className="font-semibold">Keep for Full Mocks only</span>
              <span className="mt-0.5 block text-[11px] text-gray-500">Ticked: the paper is left out of practice and opens only inside a Full Mock, so students meet it fresh.</span>
            </span>
          </label>

          <h3 className={subHeading}>When the paper is sat on its own, in practice</h3>
          <label className="mt-2 flex items-start gap-2 text-[13px] text-gray-800">
            <input type="checkbox" name="practice_skip" defaultChecked={settings.practice?.skipInstructions === true} className="mt-0.5 h-4 w-4" />
            <span>In practice, let the student start before the instruction time is over</span>
          </label>
          <label className="mt-2 flex items-start gap-2 text-[13px] text-gray-800">
            <input type="checkbox" name="practice_submit" defaultChecked={settings.practice?.submitEarly === true} className="mt-0.5 h-4 w-4" />
            <span>In practice, let the student end the test with Submit</span>
          </label>
          <p className="mt-2 text-[11px] text-gray-500">Inside a Full Mock neither applies: the clocks run as in the hall.</p>

          {scored ? (
            <>
              <h3 className={subHeading}>Result and T-score</h3>
              <p className="mt-0.5 text-[11px] leading-relaxed text-gray-600">
                T-score = 50 + 10 × (marks − mean) ÷ spread. The live mean and spread of the students who sat this paper are used once enough of them have handed it in. Until then the
                two reference figures stand in. Leave them blank and the T-score simply waits.
              </p>
              <div className="mt-2 grid gap-4 sm:grid-cols-3">
                <label className="block">
                  <span className={label}>Reference mean</span>
                  <input name="reference_mean" type="number" step="0.01" defaultValue={row?.reference_mean ?? ""} placeholder="e.g. 11.5" className={field} />
                </label>
                <label className="block">
                  <span className={label}>Reference spread</span>
                  <input name="reference_sd" type="number" step="0.01" min="0" defaultValue={row?.reference_sd ?? ""} placeholder="e.g. 3.2" className={field} />
                  <span className={hint}>The standard deviation. More than zero.</span>
                </label>
                <label className="block">
                  <span className={label}>Students needed before the live figures are used</span>
                  <input name="stats_min_attempts" type="number" min={1} defaultValue={row?.stats_min_attempts ?? 5} className={field} />
                </label>
              </div>

              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <label className="block">
                  <span className={label}>Cut-off T-score</span>
                  <input name="cut_off_tscore" type="number" step="0.1" defaultValue={row?.cut_off_tscore ?? ""} placeholder="e.g. 42" className={field} />
                </label>
                <label className="block">
                  <span className={label}>Cut-off marks</span>
                  <input name="cut_off_marks" type="number" min={0} defaultValue={row?.cut_off_marks ?? ""} placeholder="e.g. 14" className={field} />
                </label>
              </div>
              <p className="mt-1 text-[11px] text-gray-500">Leave both blank for no qualifying bar. When both are set, a student must clear each of them.</p>

              <label className="mt-4 block">
                <span className={label}>Expert&apos;s comment</span>
                <input name="expert_comment" defaultValue={row?.expert_comment ?? ""} maxLength={2000} placeholder="The level of this paper is easy to moderate" className={field} />
                <span className={hint}>Shown on every student&apos;s result for this paper. Leave blank to hide it.</span>
              </label>

              <h3 className={subHeading}>What the result shows the student</h3>
              <p className="mt-1 text-[11px] text-gray-500">Anything switched off is left out of what the server sends, so it cannot be read from the page either.</p>
              <div className="mt-2 grid gap-x-8 gap-y-2 sm:grid-cols-2">
                {RESULT_VIEW_LABELS.map((f) => (
                  <label key={f.name} className="flex items-start gap-2">
                    <input type="checkbox" name={`rv_${f.name}`} defaultChecked={resultView[f.name as keyof typeof resultView]} className="mt-0.5 h-4 w-4 shrink-0" />
                    <span className="text-[13px] text-gray-800">
                      {f.label}
                      <span className="block text-[11px] text-gray-500">{SWITCH_HINTS[f.name] ?? f.hint}</span>
                    </span>
                  </label>
                ))}
              </div>
            </>
          ) : (
            <p className="mt-6 rounded border border-gray-300 bg-gray-50 px-3 py-2 text-[12px] text-gray-700">
              This test is not marked, so it has no result settings: no T-score, no cut-off and no rank. The student&apos;s choices are saved.
            </p>
          )}
        </HallSaveForm>
      </section>

      {/* ----------------------- 2. Settings of this test ------------------------ */}
      {shape === "ordering" && (
        <section id="test-settings" className={card}>
          <h2 className={heading}>Settings of this test</h2>
          <div className="mt-3 grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,430px)_minmax(0,1fr)]">
            <Table1Field slug={slug} saved={settings.table1} questions={count} />
            <div className="min-w-0">
              <h3 className="text-[13px] font-bold text-gray-900">Table 2, and the two tables as the student sees them</h3>
              <p className={lead}>
                Table 2 is the same on every paper: the twelve figures the portal draws, numbered 1 to 12. It cannot be changed. Table 1 is drawn here from what is saved.
              </p>
              <div className="mt-3 overflow-x-auto rounded border border-gray-200 bg-white p-3">
                <Reference shape="ordering" paper={paper} />
              </div>
            </div>
          </div>
        </section>
      )}

      {/* ---------------------------- 3. Instructions ---------------------------- */}
      <section id="instructions" className={card}>
        <h2 className={heading}>Instructions</h2>
        <p className={lead}>
          Every word the student reads before the test opens. The paper started with the instruction text of its test in both languages. One paragraph per line, English and Hindi
          separated by a bar.
        </p>

        <InstructionsEditor slug={slug} instructions={formatInstructionLines(paper.instructions)} exampleText={formatInstructionLines(paper.example.text)} exampleBox={false} />

        <div className={`mt-5 ${helpBox}`}>
          <h3 className="text-[13px] font-bold text-gray-900">Lines the portal draws itself</h3>
          <p className="mt-1 text-[12px] text-gray-700">
            Some lines of the text above are not printed as they stand. They hold a mark, and the portal puts something in its place. You can move such a line, or remove it.
          </p>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-[12px] leading-relaxed text-gray-700">
            {marks.map((name) => (
              <li key={name}>
                <Mark>{`{draw:${name}}`}</Mark> draws {DRAWN[name]}.
              </li>
            ))}
            {marks.length === 0 && <li>The portal has no drawing of its own for this test, so no line of it starts with {"{draw:"}.</li>}
            <li>
              <Mark>{"{picture: what belongs here}"}</Mark> keeps a place for a picture the portal cannot draw. Upload the picture with the button under the box: its link comes as a new last
              line. Move the link onto the line of the mark, after one more bar. Until then the student sees nothing for that line. The words inside the mark are a note for you and are
              never shown to a student.
            </li>
            <li>
              <Mark>{"{questions}"}</Mark> and <Mark>{"{minutes}"}</Mark> are filled in from this paper each time: the number of its questions and the minutes of the test.
              {shape === "route" && (
                <>
                  {" "}
                  <Mark>{"{maps}"}</Mark> is the number of maps and <Mark>{"{perMap}"}</Mark> the number of questions on each map.
                </>
              )}
              {shape === "dots" && (
                <>
                  {" "}
                  <Mark>{"{maps}"}</Mark> is the number of grids.
                </>
              )}
              {shape === "memory" && (
                <>
                  {" "}
                  <Mark>{"{maps}"}</Mark> is the number of parts; <Mark>{"{studyMin}"}</Mark>, <Mark>{"{answerMin}"}</Mark> and <Mark>{"{gapMin}"}</Mark> are the minutes of the Memory
                  Screen, of the Test Screen and of the interval, as set under Settings.
                </>
              )}{" "}
              So the sentences stay true when you add questions or change the time.
            </li>
            <li>
              A line that starts with <Mark>#</Mark> and a space is a heading, printed bold. A line that starts with <Mark>!</Mark> and a space is a note, printed bold and slanted.
            </li>
            <li>A draw mark or a picture mark works only when it is the whole English side of its line. Inside a sentence the student would read the mark itself, and Check this paper tells you.</li>
            <li>A line with the same words on both sides of the bar is a paragraph in one language only. The student reads it once.</li>
          </ul>
        </div>
      </section>

      {/* ----------------------------- 4. Questions ------------------------------ */}
      <section id="questions" className={card}>
        {shape === "digits" && <DigitsForm slug={slug} settings={settings} rows={rows} />}
        {shape === "ordering" && <OrderingForm slug={slug} settings={settings} rows={rows} />}
        {shape === "statement" && <StatementForm slug={slug} settings={settings} rows={rows} />}
        {shape === "strip" && <StripForm slug={slug} rows={rows} letters={kind.strip?.letters === true} startChoices={kind.strip?.choices} />}
        {shape === "route" && <RouteForm slug={slug} settings={settings} rows={rows} />}
        {shape === "dots" && <DotsForm slug={slug} settings={settings} rows={rows} />}
        {shape === "yesno" && <YesNoForm slug={slug} settings={settings} rows={rows} />}
        {shape === "memory" && <MemoryForm slug={slug} settings={settings} rows={rows} />}
      </section>

      <section id="question-list" className={card}>
        <QuestionList slug={slug} shape={shape} settings={settings} rows={rows} />
      </section>

      {/* -------------------------- 5. Check and preview ------------------------- */}
      <section id="check" className={card}>
        <h2 className={heading}>Check and preview</h2>
        <p className={lead}>
          The check goes through every saved question with the rules of this test and names what is not in order. The preview opens the paper as a student will see it, from the
          instructions to the end. Nothing you do in the preview is saved.
        </p>
        <CheckPanel slug={slug} />
      </section>

      {/* ------------------------------ 6. Publish ------------------------------- */}
      <section id="publish" className={card}>
        <h2 className={heading}>Publish</h2>
        <p className={lead}>
          A draft is seen by you alone. Publishing checks every question first and refuses when one is not in order. A published paper reaches students through the{" "}
          {exam.short} test series, never through ALP&apos;s lists. &quot;Sit it for real&quot; opens the paper as a real sitting of your own, draft or published, with its result
          {scored ? " and marks" : ""} recorded.
        </p>
        <PublishPanel slug={slug} published={loaded.isPublished} scored={scored} />
        {oldWay && (
          <p className={`mt-3 ${amberBox}`}>
            Students can open {exam.short} only after the student pages are moved to Test Series (Test Series, then Move students to the series). Until then this paper stays
            hidden from students{loaded.isPublished ? ", published or not" : ""}.
          </p>
        )}
        {!scored && <p className={`mt-3 ${lead}`}>This test is not marked, so it has no page of results: each student&apos;s answers are stored with their sitting.</p>}
      </section>

      {/* ------------------------------- 7. Copy --------------------------------- */}
      <section id="copy" className={card}>
        <h2 className={heading}>Copy this paper</h2>
        <p className={lead}>
          Makes another paper from this one: the settings, the instructions and {count === 0 ? "the questions, when it has some" : count === 1 ? "its one question" : `all ${count} questions`}
          {scored ? " with their answers" : ""}. The copy is a draft, so you can change it before any student sees it.
        </p>
        <form action={duplicateHallPaper.bind(null, slug)} className="mt-3 flex flex-wrap items-end gap-3">
          <label className="block w-full max-w-[420px]">
            <span className={label}>Name for the copy</span>
            <input name="display_name" maxLength={200} placeholder={`${paper.displayName} (copy)`} className="w-full rounded border border-gray-400 px-3 py-2 text-[13px]" />
          </label>
          <PendingButton pendingLabel="Copying…" className={primary}>
            Copy this paper
          </PendingButton>
        </form>
      </section>

      {isAdmin && (
        <form action={deleteHallPaper.bind(null, slug)} className="mt-10 border-t border-gray-300 pt-4">
          <PendingButton
            pendingLabel="Deleting…"
            confirm={`Delete "${paper.displayName}"?\n\nIts questions and its results go with it. This cannot be undone.`}
            className="text-[12px] font-semibold text-red-700 hover:underline disabled:opacity-60"
          >
            Delete this paper
          </PendingButton>
        </form>
      )}

    </>
  );
}

/** The way back to the tab of the paper's exam; to Test papers itself while the exam is not known. */
function BackLink({ exam }: { exam?: { id: string; short: string } }) {
  return (
    <Link href={exam ? `/admin/papers?exam=${exam.id}` : "/admin/papers"} className="text-[12px] font-semibold text-rrb-banner hover:underline">
      ← {exam ? `${exam.short} papers` : "Test papers"}
    </Link>
  );
}

/** A mark of the instruction text, shown as it is typed. */
function Mark({ children }: { children: React.ReactNode }) {
  return <code className="rounded bg-white px-1 py-0.5 font-mono text-[11px] text-gray-900 ring-1 ring-gray-300">{children}</code>;
}

function Minutes({ label: text, name, defaultValue, min = 1, max, note }: { label: string; name: string; defaultValue: number; min?: number; max: number; note: string }) {
  return (
    <label className="block">
      <span className={label}>{text}</span>
      <div className="flex items-center gap-2">
        <input name={name} type="number" min={min} max={max} required defaultValue={defaultValue} className="w-[110px] rounded border border-gray-400 px-3 py-2 text-[14px]" />
        <span className="text-[13px] text-gray-600">minutes</span>
      </div>
      <span className={hint}>{note}</span>
    </label>
  );
}
