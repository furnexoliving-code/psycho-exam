"use client";

import { useRef, useState } from "react";
import { uploadPicture } from "@/components/admin/upload";
import { QuestionRow } from "@/components/hall/shapes";
import type { HallShape } from "@/lib/exam/types";
import type { AdminHallRow } from "@/lib/hall/db";
import { digitsSummary, gridHeader, mapHeader, orderingSummary, partHeader, pictureProblem, readLines, shapeModule, stripHasLetters, stripLine, stripRange } from "@/lib/hall/shapes";
import { groupOf as groupOfStimulus, type KindSettings } from "@/lib/hall/types";
import type { OptionValue } from "@/lib/wt/types";
import { deleteHallQuestion, moveHallQuestion, replaceHallPicture, setHallAnswers, updateHallQuestion, type HallOutcome } from "../../hall-actions";
import { asQuestion, storedLine, withoutLine } from "./lines";
import { danger, heading, lead, plain, primary, small, typedBox } from "./look";
import { Said } from "./Said";
import { NO_ANSWER_FROM_PORTAL } from "./useRun";

/** What is being worked on: a question by its id, or a whole map (or grid of dots). */
type Target = string;
const mapTarget = (group: number): Target => `map-${group}`;

function groupOf(row: AdminHallRow): number | null {
  return groupOfStimulus(row.stimulus);
}

/**
 * The questions of a paper of an exam other than ALP, each drawn as the student will
 * see it, with the right answer marked and the four things an admin does to
 * a question: Edit, Move up, Move down, Delete.
 *
 * Where the answer is the admin's own (Tests 1 and 3) small buttons set it.
 * Where the portal works it out (Tests 2 and 4) it is only shown, with the
 * working. The Personality Test has no answers, so its rows carry none.
 *
 * Every change is one call of an action. The action tells the page to read
 * the paper again, so the list always shows what is stored.
 */
export function QuestionList({ slug, shape, settings, rows }: { slug: string; shape: HallShape; settings: KindSettings; rows: AdminHallRow[] }) {
  const rules = shapeModule(shape);
  const [editing, setEditing] = useState<string | null>(null);
  const [busy, setBusy] = useState<Target | null>(null);
  const [note, setNote] = useState<{ at: Target; outcome: HallOutcome } | null>(null);

  const act = async (at: Target, work: () => Promise<HallOutcome>): Promise<HallOutcome> => {
    setBusy(at);
    setNote(null);
    let outcome: HallOutcome;
    try {
      outcome = await work();
    } catch (error) {
      // An upload says itself what went wrong, in words fit to show.
      outcome = { ok: false, message: error instanceof Error && error.message && !/fetch|network/i.test(error.message) ? error.message : NO_ANSWER_FROM_PORTAL };
    }
    setNote({ at, outcome });
    setBusy(null);
    return outcome;
  };

  /** Checks a chosen file, uploads it and hands its address to `then`. */
  const withPicture = (at: Target, file: File, then: (url: string) => Promise<HallOutcome>) =>
    act(at, async () => {
      const fault = pictureProblem(file);
      if (fault) return { ok: false, message: fault };
      return then(await uploadPicture(file));
    });

  const noun = shape === "statement" || shape === "yesno" ? "statement" : "question";
  // Spatial Scanning and Concentration: the questions stand in groups, each under one picture.
  const grouped = rules.paging === "group";
  const groupName = shape === "dots" ? "Grid" : shape === "memory" ? "Part" : "Map";
  const inGroup = shape === "dots" ? "question" : shape === "memory" ? "station" : "route";
  // The parts of the Memory Test are counted in their order, as the student sees them; a map or a grid keeps its own number.
  const groupsInOrder = [...new Set(rows.flatMap((row) => groupOf(row) ?? []))];
  const shownGroup = (group: number) => (shape === "memory" ? groupsInOrder.indexOf(group) + 1 : group);
  const unset = rules.scored && !rules.computed ? rows.filter((row) => row.answer === "").length : 0;
  const shown = new Set<Target>([...rows.map((row) => row.id), ...rows.flatMap((row) => (groupOf(row) === null ? [] : [mapTarget(groupOf(row) as number)]))]);

  return (
    <div>
      <h2 className={heading}>
        {rows.length === 0 ? "No questions in this paper yet" : `The ${rows.length === 1 ? `one ${noun}` : `${rows.length} ${noun}s`} of this paper`}
      </h2>
      <p className={lead}>
        {rows.length === 0
          ? "Add them with the form above. They appear here, drawn as the student will see them."
          : !rules.scored
            ? "Drawn as the student will see them. Nothing here is right or wrong, so no answer is marked."
            : `Drawn as the student will see them, with the right answer in green.${unset > 0 ? ` ${unset === rows.length ? "No question has an answer yet" : `${unset} of them ${unset === 1 ? "has" : "have"} no answer yet`}: set it with the small buttons on the row.` : ""}`}
      </p>

      {/* What the last change answered, when its row is no longer in the list (a deleted question). */}
      {note && !shown.has(note.at) && <Said outcome={note.outcome} className="mt-3" />}

      <ol className="mt-4 space-y-3">
        {rows.map((row, i) => {
          const group = groupOf(row);
          // A map's (or a grid's) own bar stands above the first of its questions.
          const opensMap = group !== null && (i === 0 || groupOf(rows[i - 1]) !== group);
          const mapRows = opensMap ? rows.filter((other) => groupOf(other) === group) : [];
          const first = i === 0 || (grouped && groupOf(rows[i - 1]) !== group);
          const last = i === rows.length - 1 || (grouped && groupOf(rows[i + 1]) !== group);
          const question = asQuestion(row);
          const working = !row.stimulus ? "" : shape === "digits" ? digitsSummary(row.stimulus, settings) : shape === "ordering" ? orderingSummary(row.stimulus, settings) : "";
          const rowBusy = busy !== null;
          return (
            <li key={row.id} className="space-y-3">
              {opensMap && group !== null && (
                <div className="rounded border border-indigo-200 bg-indigo-50/60 p-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-[13px] font-bold text-gray-900">
                      {groupName} {shownGroup(group)}
                    </h3>
                    <span className="text-[12px] text-gray-600">
                      {mapRows.length === 1 ? `1 ${inGroup}` : `${mapRows.length} ${inGroup}s`} ·{" "}
                      {shape === "memory" ? `letters ${row.options[0] ?? "A"} to ${row.options[row.options.length - 1] ?? "E"}` : `${shape === "dots" ? "choices" : "houses"} 1 to ${row.options.length}`}
                    </span>
                    <span className="ml-auto flex flex-wrap gap-1.5">
                      {shape === "memory" && (
                        <PictureButton
                          label={busy === mapTarget(group) ? "Working…" : "Replace the Memory Screen…"}
                          disabled={rowBusy}
                          onFile={(file) => void withPicture(mapTarget(group), file, (url) => replaceHallPicture(slug, row.id, url, "study"))}
                        />
                      )}
                      <PictureButton
                        label={busy === mapTarget(group) ? "Working…" : shape === "memory" ? "Replace the Test Screen…" : "Replace the picture…"}
                        disabled={rowBusy}
                        onFile={(file) => void withPicture(mapTarget(group), file, (url) => replaceHallPicture(slug, row.id, url))}
                      />
                      <button
                        type="button"
                        disabled={rowBusy}
                        className={danger}
                        onClick={() => {
                          if (!window.confirm(`Delete ${groupName} ${shownGroup(group)} with ${mapRows.length === 1 ? `its 1 ${inGroup}` : `all ${mapRows.length} of its ${inGroup}s`}? This cannot be undone.`)) return;
                          void act(
                            mapTarget(group),
                            () => deleteHallQuestion(slug, mapRows.map((other) => other.id)),
                          );
                        }}
                      >
                        Delete this {groupName.toLowerCase()}
                      </button>
                    </span>
                  </div>
                  {shape === "memory" ? (
                    <div className="mt-2 grid gap-3 md:grid-cols-2">
                      {[
                        { name: "Memory Screen", src: row.stimulus?.t === "memory" && row.stimulus.study ? row.stimulus.study : null },
                        { name: "Test Screen", src: row.imageUrl },
                      ].map((shown) => (
                        <div key={shown.name} className="min-w-0">
                          <p className="text-[12px] font-semibold text-gray-700">{shown.name}</p>
                          {shown.src ? (
                            <a href={shown.src} target="_blank" rel="noreferrer" title="Open the picture at its full size in a new tab" className="mt-1 inline-block">
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img src={shown.src} alt={`The ${shown.name} picture of Part ${shownGroup(group)}`} className="max-h-56 w-auto max-w-full rounded border border-gray-300 bg-white" draggable={false} />
                            </a>
                          ) : (
                            <p className="mt-1 text-[12px] font-semibold text-red-700">
                              Part {shownGroup(group)} has no {shown.name} picture.
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  ) : row.imageUrl ? (
                    <a href={row.imageUrl} target="_blank" rel="noreferrer" title="Open the picture at its full size in a new tab" className="mt-2 inline-block">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={row.imageUrl} alt={`The picture of ${groupName} ${group}`} className="max-h-64 w-auto max-w-full rounded border border-gray-300 bg-white" draggable={false} />
                    </a>
                  ) : (
                    <p className="mt-2 text-[12px] font-semibold text-red-700">
                      {groupName} {group} has no picture.
                    </p>
                  )}
                  {note?.at === mapTarget(group) && <Said outcome={note.outcome} className="mt-2" />}
                </div>
              )}

              <div className={`rounded border bg-white ${editing === row.id ? "border-indigo-400 ring-1 ring-indigo-200" : "border-gray-300"}`}>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-gray-200 bg-gray-50 px-3 py-2">
                  <AnswerPart
                    row={row}
                    scored={rules.scored}
                    computed={rules.computed}
                    working={working}
                    disabled={rowBusy || !row.stimulus}
                    onPick={(answer) => void act(row.id, () => setHallAnswers(slug, { id: row.id, answer }))}
                  />
                  <span className="ml-auto flex flex-wrap gap-1.5">
                    {row.stimulus && (
                      <button type="button" disabled={rowBusy} aria-expanded={editing === row.id} onClick={() => setEditing(editing === row.id ? null : row.id)} className={small}>
                        {editing === row.id ? "Close" : "Edit"}
                      </button>
                    )}
                    <button type="button" disabled={rowBusy || first} onClick={() => void act(row.id, () => moveHallQuestion(slug, row.id, "up"))} className={small}>
                      Move up
                    </button>
                    <button type="button" disabled={rowBusy || last} onClick={() => void act(row.id, () => moveHallQuestion(slug, row.id, "down"))} className={small}>
                      Move down
                    </button>
                    <button
                      type="button"
                      disabled={rowBusy}
                      className={danger}
                      onClick={() => {
                        if (!window.confirm(`Delete ${noun} ${i + 1}? This cannot be undone.`)) return;
                        void act(row.id, () => deleteHallQuestion(slug, row.id));
                      }}
                    >
                      Delete
                    </button>
                  </span>
                </div>

                <div className="overflow-x-auto px-4 py-3">
                  {question ? (
                    <QuestionRow shape={shape} question={question} settings={settings} number={i + 1} chosen={null} answer={row.answer} />
                  ) : (
                    <p role="alert" className="rounded border border-red-300 bg-red-50 px-3 py-2 text-[13px] text-red-800">
                      Question {i + 1}: the data of this question is missing or damaged. Delete the question and add it again.
                    </p>
                  )}
                </div>

                {editing === row.id && row.stimulus && (
                  <div className="border-t border-gray-200 bg-indigo-50/40 px-4 py-3">
                    {shape === "strip" ? (
                      <StripEditor
                        row={row}
                        number={i + 1}
                        disabled={rowBusy}
                        onPicture={(file) => void withPicture(row.id, file, (url) => replaceHallPicture(slug, row.id, url))}
                        onChoices={(choices) => void act(row.id, () => updateHallQuestion(slug, row.id, stripLine(row.imageUrl ?? "", row.answer, choices, stripHasLetters(row.options))))}
                        onClear={() => void act(row.id, () => setHallAnswers(slug, { id: row.id, answer: "" }))}
                        onClose={() => setEditing(null)}
                      />
                    ) : (
                      <LineEditor
                        shape={shape}
                        settings={settings}
                        row={row}
                        noun={noun}
                        busy={busy === row.id}
                        onSave={async (line) => {
                          const outcome = await act(row.id, () => updateHallQuestion(slug, row.id, line));
                          if (outcome.ok) setEditing(null);
                        }}
                        onCancel={() => setEditing(null)}
                      />
                    )}
                  </div>
                )}

                {note?.at === row.id && (
                  <div className="border-t border-gray-200 px-3 py-2">
                    <Said outcome={note.outcome} />
                  </div>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/** The left end of a row's bar: what the right answer is, and where the admin sets it, the buttons to set it. */
function AnswerPart({
  row,
  scored,
  computed,
  working,
  disabled,
  onPick,
}: {
  row: AdminHallRow;
  scored: boolean;
  computed: boolean;
  working: string;
  disabled: boolean;
  onPick: (answer: OptionValue) => void;
}) {
  // No right answers at all: nothing to show beyond that, and nothing to set.
  if (!scored) return <span className="rounded bg-gray-200 px-2 py-0.5 text-[11px] font-semibold text-gray-700">Not marked</span>;

  if (computed) {
    return (
      <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
        {row.answer === "" ? (
          <span className="rounded bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-900">No answer stored</span>
        ) : (
          <span className="rounded bg-green-100 px-2 py-0.5 text-[12px] font-semibold text-green-800">Right answer: {String(row.answer)}</span>
        )}
        <span className="text-[11px] text-gray-500">{working ? `Worked out by the portal: ${working}` : "Worked out by the portal"}</span>
      </span>
    );
  }

  return (
    <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
      <span className={`text-[12px] font-semibold ${row.answer === "" ? "text-amber-800" : "text-gray-700"}`}>{row.answer === "" ? "No answer yet. Right answer:" : "Right answer:"}</span>
      <span className="flex flex-wrap gap-1" role="group" aria-label="Right answer">
        {row.options.map((option) => {
          const on = row.answer === option;
          return (
            <button
              key={String(option)}
              type="button"
              disabled={disabled}
              aria-pressed={on}
              onClick={() => {
                if (!on) onPick(option);
              }}
              className={`h-7 min-w-[28px] rounded border px-1.5 text-[12px] font-semibold disabled:opacity-50 ${on ? "border-green-700 bg-green-700 text-white" : "border-gray-400 bg-white text-gray-800 hover:bg-gray-100"}`}
            >
              {String(option)}
            </button>
          );
        })}
      </span>
    </span>
  );
}

/** A button that asks for one picture file. */
function PictureButton({ label, disabled, onFile, className = small }: { label: string; disabled: boolean; onFile: (file: File) => void; className?: string }) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <button type="button" disabled={disabled} onClick={() => input.current?.click()} className={className}>
        {label}
      </button>
      <input
        ref={input}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        aria-label={label}
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) onFile(file);
        }}
      />
    </>
  );
}

/** What can be changed on a picture question besides its answer: the picture itself and how many choices stand under it. */
function StripEditor({
  row,
  number,
  disabled,
  onPicture,
  onChoices,
  onClear,
  onClose,
}: {
  row: AdminHallRow;
  number: number;
  disabled: boolean;
  onPicture: (file: File) => void;
  onChoices: (choices: number) => void;
  onClear: () => void;
  onClose: () => void;
}) {
  return (
    <div className="flex flex-wrap items-end gap-x-5 gap-y-3">
      <div>
        <span className="mb-1 block text-[12px] font-semibold text-gray-700">The picture of question {number}</span>
        <PictureButton label="Replace the picture…" disabled={disabled} onFile={onPicture} className={plain} />
      </div>
      <label className="block">
        <span className="mb-1 block text-[12px] font-semibold text-gray-700">How many choices under it</span>
        <select value={row.options.length} disabled={disabled} onChange={(e) => onChoices(Number(e.target.value))} className="w-[130px] rounded border border-gray-400 bg-white px-3 py-1.5 text-[13px]">
          {[2, 3, 4, 5, 6].map((n) => (
            <option key={n} value={n}>
              {stripHasLetters(row.options) ? `${n} (${stripRange(n, true)})` : n}
            </option>
          ))}
        </select>
      </label>
      {row.answer !== "" && (
        <button type="button" disabled={disabled} onClick={onClear} className={plain}>
          Take the answer away
        </button>
      )}
      <button type="button" onClick={onClose} className={`ml-auto ${plain}`}>
        Done
      </button>
      <p className="w-full text-[11px] text-gray-500">The right answer is set with the small buttons at the top of the row. PNG, JPG or WEBP, up to 5 MB.</p>
    </div>
  );
}

/**
 * One question as the line the admin would type for it, to be changed. It
 * is read as he types with the rules of its test, the same ones the server
 * reads it with again when it saves.
 */
function LineEditor({
  shape,
  settings,
  row,
  noun,
  busy,
  onSave,
  onCancel,
}: {
  shape: HallShape;
  settings: KindSettings;
  row: AdminHallRow;
  noun: string;
  busy: boolean;
  onSave: (line: string) => void;
  onCancel: () => void;
}) {
  const [text, setText] = useState(() => shapeModule(shape).line(storedLine(row)) ?? "");
  const typed = text.split(/\r\n|\r|\n/).filter((line) => line.trim() !== "");

  let problems: string[] = [];
  let summary = "";
  if (typed.length > 1) {
    problems = [`Type one ${noun}, on one line.`];
  } else if (typed.length === 1 && shape === "route" && row.stimulus?.t === "route") {
    // A route is read under the line of its own map: the same picture and the same number of houses.
    const read = shapeModule("route").parse(`${mapHeader(row.stimulus.group, row.imageUrl, row.options.length)}\n${typed[0]}`, settings);
    problems = read.problems.map((problem) => withoutLine(problem.message));
    const question = read.questions[0];
    if (problems.length === 0 && question?.stimulus.t === "route") summary = `From ${question.stimulus.from} to ${question.stimulus.to}${question.typedAnswer == null ? ", no answer yet" : `, the answer is house ${question.typedAnswer}`}`;
  } else if (typed.length === 1 && shape === "dots" && row.stimulus?.t === "dots") {
    // A question about a grid is read under the line of its own grid: the same picture.
    const read = shapeModule("dots").parse(`${gridHeader(row.stimulus.group, row.imageUrl)}\n${typed[0]}`, settings);
    problems = read.problems.map((problem) => withoutLine(problem.message));
    const question = read.questions[0];
    if (problems.length === 0 && question?.stimulus.t === "dots") summary = `Groups of ${question.stimulus.size} dots: the answer is ${question.typedAnswer}`;
  } else if (typed.length === 1 && shape === "memory" && row.stimulus?.t === "memory") {
    // A station is read under the line of its own part: the same two pictures and the same letters.
    const read = shapeModule("memory").parse(`${partHeader(row.stimulus.group, row.stimulus.study || null, row.imageUrl, row.options.length)}\n${typed[0]}`, settings);
    problems = read.problems.map((problem) => withoutLine(problem.message));
    const question = read.questions[0];
    if (problems.length === 0 && question) summary = `${question.promptEn} stands at letter ${question.typedAnswer}`;
  } else if (typed.length === 1) {
    const read = readLines(shape, typed[0], settings)[0];
    problems = (read?.problems ?? []).map(withoutLine);
    summary = read?.summary ?? "";
  }

  const hints: Record<string, string> = {
    digits: "The row of digits | the five numbers under A to E. The portal works the answer out again when you save.",
    ordering: "Test figure | the crosses of boxes A B C D | the five answer figures. The portal works the answer out again when you save.",
    statement: "Statement in English | A | B | C | statement in Hindi | A | B | C",
    route: "The two letters, then the house that is the answer: E-R = 2",
    dots: "The dots of the group (5, 6 or 7), then how many such groups the grid has: 5 = 10",
    yesno: "Statement in English | statement in Hindi",
    memory: "The name of the station, then the letter that stands in its place: PMK = C",
  };

  return (
    <div>
      <label className="block">
        <span className="mb-1 block text-[12px] font-semibold text-gray-700">Change this {noun}</span>
        <textarea value={text} onChange={(e) => setText(e.target.value)} rows={shape === "statement" ? 3 : shape === "route" || shape === "dots" || shape === "memory" ? 1 : 2} spellCheck={false} disabled={busy} className={`${typedBox} bg-white`} />
        <span className="mt-1 block text-[11px] text-gray-500">{hints[shape] ?? ""}</span>
      </label>
      {problems.length > 0 && (
        <ul role="alert" className="mt-2 list-disc space-y-0.5 rounded border border-red-300 bg-red-50 py-2 pl-8 pr-3 text-[12px] text-red-800">
          {problems.map((message, i) => (
            <li key={i}>{message}</li>
          ))}
        </ul>
      )}
      {problems.length === 0 && summary && <p className="mt-2 text-[12px] font-semibold text-green-800">✓ {summary}</p>}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button type="button" disabled={busy || typed.length !== 1 || problems.length > 0} onClick={() => onSave(typed[0] ?? "")} className={primary}>
          {busy ? "Saving…" : `Save this ${noun}`}
        </button>
        <button type="button" disabled={busy} onClick={onCancel} className={plain}>
          Cancel
        </button>
      </div>
    </div>
  );
}
