"use client";

import { useDeferredValue, useMemo, useState } from "react";
import { QuestionRow } from "@/components/hall/shapes";
import type { AdminHallRow } from "@/lib/hall/db";
import type { HallQuestion } from "@/lib/hall/paper";
import { digitsNotes, readLines, shapeModule } from "@/lib/hall/shapes";
import type { KindSettings, ParsedQuestion } from "@/lib/hall/types";
import { addHallQuestions, deleteHallQuestion, replaceHallQuestions, type HallOutcome } from "../../hall-actions";
import { HALL_TEXT_MAX, TOO_MUCH, batchesOf, savedText } from "./lines";
import { amberBox, plain, primary, typedBox } from "./look";
import { Said } from "./Said";
import { NO_ANSWER_FROM_PORTAL } from "./useRun";

/** The tests whose questions are typed lines. The Intelligence Test is pictures and has no box. */
type TypedShape = "digits" | "ordering" | "statement" | "route" | "dots" | "yesno" | "memory";

/** The routes of a map and the questions of a grid depend on the line that opens their group, so such a text is read whole. */
const isGrouped = (shape: TypedShape) => shape === "route" || shape === "dots" || shape === "memory";

/** What the typed text comes to, said under the box while the admin types. */
interface Reading {
  good: { line: number; summary: string; question: ParsedQuestion }[];
  /** What is wrong: nothing is saved while this is not empty. */
  problems: string[];
  /** Worth a look, and stops nothing. */
  notes: string[];
}

/**
 * Reads the box with the rules of its test: the same rules the server reads
 * it with again when it saves. Nothing is decided here that the server does
 * not decide once more.
 */
function readBox(shape: TypedShape, text: string, settings: KindSettings, savedDigits: readonly number[]): Reading {
  if (isGrouped(shape)) {
    // The routes of a map are read under the line of their map, so the whole text is read at once.
    const read = shapeModule(shape).parse(text, settings);
    return {
      good: read.problems.length > 0 ? [] : read.questions.map((question, i) => ({ line: i + 1, summary: "", question })),
      problems: read.problems.map((problem) => problem.message),
      notes: [],
    };
  }
  const lines = readLines(shape, text, settings);
  return {
    good: lines.flatMap((line) => (line.question ? [{ line: line.line, summary: line.summary, question: line.question }] : [])),
    problems: lines.flatMap((line) => line.problems),
    notes: shape === "digits" ? digitsNotes(text, savedDigits).map((note) => note.message) : [],
  };
}

/** A line just typed, as the drawings take a question. The answer is the portal's own working, shown to the admin only. */
function typedQuestion(shape: TypedShape, question: ParsedQuestion, settings: KindSettings, line: number): HallQuestion {
  const key = shapeModule(shape).key(question.stimulus, settings);
  return {
    id: `typed-${line}`,
    tableIndex: 0,
    prompt: { en: question.promptEn, hi: question.promptHi },
    options: question.options,
    answer: key ?? "",
    working: { en: "", hi: "" },
    topic: "",
    stimulus: question.stimulus,
  };
}

/** How many lines of each kind the panel under the box lists before it only counts the rest. */
const SHOWN = 60;
const DRAWN = 20;

/**
 * The box questions are typed or pasted into, one to a line, with what the
 * portal makes of every line shown at once.
 *
 * It saves in two ways. As typed, the lines are added after the saved
 * questions. After "Edit all", the box holds every saved question as its
 * line, and saving puts the box in place of the whole set. A long paste is
 * sent in pieces of 50 questions.
 */
export function LinesBox({
  slug,
  shape,
  settings,
  rows,
  placeholder,
  noun = "question",
  boxRows = 8,
  draw = false,
  addToo = true,
  fileNote,
  allNote,
}: {
  slug: string;
  shape: TypedShape;
  settings: KindSettings;
  /** The saved questions, in the paper's order. */
  rows: AdminHallRow[];
  placeholder: string;
  /** What one line is called on this form: a question, a statement, a route. */
  noun?: string;
  boxRows?: number;
  /** Draws every good line as the student will see it (Test 4). */
  draw?: boolean;
  /** False where new questions are added by another form (Test 3 adds a map at a time): the box then opens only for "Edit all". */
  addToo?: boolean;
  /** The first line of the downloaded file: a note on how a line is written. Starts with #, so the box passes over it. */
  fileNote: string;
  /** One more sentence shown while every saved line is in the box, where the lines need explaining. */
  allNote?: string;
}) {
  const [text, setText] = useState("");
  const [all, setAll] = useState(false);
  const [progress, setProgress] = useState<string | null>(null);
  const [outcome, setOutcome] = useState<HallOutcome | null>(null);

  // The reading follows the typing a moment behind, so a long paste does not hold the keys up.
  const read = useDeferredValue(text);
  const savedDigits = useMemo(() => rows.flatMap((row) => (row.stimulus?.t === "digits" ? [row.stimulus.digits.length] : [])), [rows]);
  const reading = useMemo(() => readBox(shape, read, settings, all ? [] : savedDigits), [shape, read, settings, all, savedDigits]);

  const busy = progress !== null;
  const count = reading.good.length;
  const nouns = (n: number) => `${n} ${noun}${n === 1 ? "" : "s"}`;
  const ready = count > 0 && reading.problems.length === 0 && read === text && !busy;
  const open = addToo || all;

  const editAll = () => {
    if (text.trim() !== "" && !all && !window.confirm("The box holds lines you have not saved. Put the saved ones in their place?")) return;
    setText(savedText(shape, rows));
    setAll(true);
    setOutcome(null);
  };
  const stopEditingAll = () => {
    setText("");
    setAll(false);
    setOutcome(null);
  };

  const download = () => {
    const url = URL.createObjectURL(new Blob([`${fileNote}\n${savedText(shape, rows)}\n`], { type: "text/plain" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `${slug}-${noun}s.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const save = async () => {
    const pieces = batchesOf(shape, text);
    if (pieces.length === 0) return;
    if (pieces.some((piece) => piece.length > HALL_TEXT_MAX)) {
      setOutcome({ ok: false, message: TOO_MUCH });
      return;
    }
    setOutcome(null);
    const old = rows.map((row) => row.id);
    const added: string[] = [];
    try {
      for (let i = 0; i < pieces.length; i++) {
        setProgress(pieces.length === 1 ? "Saving…" : `Saving, part ${i + 1} of ${pieces.length}…`);
        const last = i === pieces.length - 1;
        const answer = all ? await replaceHallQuestions(slug, { text: pieces[i], ...(last ? { remove: old } : {}) }) : await addHallQuestions(slug, { text: pieces[i] });
        if (!answer.ok) {
          if (added.length === 0) {
            setOutcome(answer);
          } else if (all) {
            // The old set is still whole. The new lines that went in are taken out again, so the paper is as it was.
            const back = await deleteHallQuestion(slug, added);
            setOutcome({
              ok: false,
              message: back.ok
                ? `Nothing was changed. ${answer.message}`
                : `The save stopped half way, and ${nouns(added.length)} of the new set stayed in the paper beside the old ones. Reload the page and delete them in the list. ${answer.message}`,
              list: answer.list,
            });
          } else {
            // What went in is saved; what did not stays in the box to be put right.
            const from = /^\n*/.exec(pieces[i])?.[0].length ?? 0;
            setText(text.split(/\r\n|\r|\n/).slice(from).join("\n"));
            setOutcome({ ok: false, message: `The first ${nouns(added.length)} are saved and in the list below. The rest is still in the box. ${answer.message}`, list: answer.list });
          }
          return;
        }
        added.push(...(answer.ids ?? []));
      }
      setOutcome({
        ok: true,
        message: all ? `Done. The paper now has these ${nouns(added.length)} in place of the ${old.length} it had.` : `${nouns(added.length)} saved. ${added.length === 1 ? "It is" : "They are"} in the list below.`,
      });
      setText("");
      setAll(false);
    } catch {
      setOutcome({ ok: false, message: added.length > 0 ? `${NO_ANSWER_FROM_PORTAL} A part was saved before that: reload the page to see what is in the paper.` : NO_ANSWER_FROM_PORTAL });
    } finally {
      setProgress(null);
    }
  };

  return (
    <div>
      {rows.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={editAll} disabled={busy || all} className={plain}>
            Edit all {rows.length} in the box below
          </button>
          <button type="button" onClick={download} disabled={busy} className={plain}>
            Download what is saved
          </button>
          {!open && <span className="text-[11px] text-gray-500">Edit all puts every saved {noun} into one box, where you can change, add, remove or reorder lines and save them together.</span>}
        </div>
      )}

      {open && (
        <>
          {all && (
            <div className={`mt-3 flex flex-wrap items-center gap-3 ${amberBox}`}>
              <span className="min-w-0 flex-1">
                The box holds all {nouns(rows.length)} saved in this paper. Change, add or remove lines, then save: the lines in the box take the place of the whole saved set.
                {allNote ? ` ${allNote}` : ""}
              </span>
              <button type="button" onClick={stopEditingAll} disabled={busy} className={plain}>
                Stop, and keep the saved {noun}s as they are
              </button>
            </div>
          )}

          <label className="mt-3 block">
            <span className="mb-1 block text-[12px] font-semibold text-gray-700">{all ? `All saved ${noun}s, one per line` : `New ${noun}s, one per line: type them or paste them here`}</span>
            <textarea
              rows={all ? Math.min(24, Math.max(boxRows, rows.length + 2)) : boxRows}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={placeholder}
              spellCheck={false}
              className={typedBox}
            />
          </label>

          <ReadingPanel shape={shape} reading={reading} settings={settings} draw={draw} first={all ? 1 : rows.length + 1} empty={read.trim() === ""} noun={noun} />

          <div className="mt-3 flex flex-wrap items-center gap-3">
            <button type="button" onClick={save} disabled={!ready} className={primary}>
              {busy ? progress : all ? `Save these ${count} in place of the ${rows.length} saved` : count === 0 ? `Save the ${noun}s` : `Save ${nouns(count)}`}
            </button>
            {reading.problems.length > 0 && <span className="text-[12px] font-semibold text-red-700">Nothing is saved until every line is in order.</span>}
          </div>
        </>
      )}

      <Said outcome={outcome} className="mt-3" />
    </div>
  );
}

/** What the portal makes of the typed lines: what is wrong first, then the notes, then every line that is in order. */
function ReadingPanel({ shape, reading, settings, draw, first, empty, noun }: { shape: TypedShape; reading: Reading; settings: KindSettings; draw: boolean; first: number; empty: boolean; noun: string }) {
  if (empty) return null;
  const { good, problems, notes } = reading;
  return (
    <div className="mt-2 space-y-2" aria-live="polite">
      {problems.length > 0 && (
        <div role="alert" className="rounded border border-red-300 bg-red-50 px-3 py-2 text-[12px] text-red-800">
          <p className="font-semibold">
            {problems.length === 1 ? "One thing to put right:" : `${problems.length} things to put right:`}
          </p>
          <ul className="mt-1 list-disc space-y-0.5 pl-5">
            {problems.slice(0, SHOWN).map((message, i) => (
              <li key={i}>{message}</li>
            ))}
          </ul>
          {problems.length > SHOWN && <p className="mt-1">And {problems.length - SHOWN} more.</p>}
        </div>
      )}

      {notes.length > 0 && (
        <div className={amberBox}>
          <p className="font-semibold">Worth a look (this does not stop the save):</p>
          <ul className="mt-1 list-disc space-y-0.5 pl-5">
            {notes.slice(0, SHOWN).map((message, i) => (
              <li key={i}>{message}</li>
            ))}
          </ul>
        </div>
      )}

      {good.length > 0 && (
        <div className="rounded border border-gray-200 bg-gray-50 px-3 py-2 text-[12px] text-gray-700">
          <p className="font-semibold text-green-800">
            ✓ {good.length} {noun}
            {good.length === 1 ? "" : "s"} in order
          </p>
          {!isGrouped(shape) && (
            <ol className="mt-1 space-y-1">
              {good.slice(0, SHOWN).map((line, i) => (
                <li key={line.line}>
                  <span className="font-mono text-[11px] text-gray-500">Line {line.line}</span>{" "}
                  <span>{line.summary || shortOf(line.question)}</span>
                  {draw && i < DRAWN && (
                    <div className="mt-1 overflow-x-auto rounded border border-gray-200 bg-white p-3">
                      <QuestionRow shape={shape} question={typedQuestion(shape, line.question, settings, line.line)} settings={settings} number={first + i} chosen={null} answer={typedQuestion(shape, line.question, settings, line.line).answer} />
                    </div>
                  )}
                </li>
              ))}
            </ol>
          )}
          {!isGrouped(shape) && good.length > SHOWN && <p className="mt-1">And {good.length - SHOWN} more lines in order.</p>}
          {draw && good.length > DRAWN && <p className="mt-1 text-gray-500">The drawing is shown for the first {DRAWN} lines. After saving, every question is drawn in the list below.</p>}
        </div>
      )}
    </div>
  );
}

/** A few words of a line that has no working to show: the start of its statement. */
function shortOf(question: ParsedQuestion): string {
  const words = question.promptEn.trim();
  return words.length > 90 ? `${words.slice(0, 90)}…` : words;
}
