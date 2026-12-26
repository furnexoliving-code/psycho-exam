"use client";

import { useMemo, useRef, useState } from "react";
import { uploadPicture } from "@/components/admin/upload";
import type { AdminHallRow } from "@/lib/hall/db";
import { DOT_CHOICES, DOT_SIZES, gridHeader, pictureProblem, shapeModule } from "@/lib/hall/shapes";
import { groupOf, type KindSettings } from "@/lib/hall/types";
import { addHallQuestions } from "../../hall-actions";
import { LinesBox } from "./LinesBox";
import { amberBox, hint, heading, label, lead, plain, primary, subHeading } from "./look";
import { Said } from "./Said";
import { useRun } from "./useRun";

/** One of the three questions of the grid being added: which groups it asks for, and the answer ("" while not chosen). */
interface Asked {
  size: number;
  answer: string;
}

const START: Asked[] = DOT_SIZES.map((size) => ({ size, answer: "" }));
const box = "block rounded border border-gray-400 bg-white px-3 py-2 text-[14px]";

/**
 * Section Controller, Test 2, the Concentration Test: a grid is one picture
 * of groups of dots, and under it three questions: how many groups of 5
 * dots, of 6 and of 7.
 *
 * One grid is added at a time. Its questions are read with the rules of the
 * test under a line that names the grid and its picture (gridHeader); the
 * admin never types that line. The portal cannot read a picture, so every
 * answer here is the admin's own.
 */
export function DotsForm({ slug, settings, rows }: { slug: string; settings: KindSettings; rows: AdminHallRow[] }) {
  const input = useRef<HTMLInputElement>(null);
  const [picture, setPicture] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [pictureFault, setPictureFault] = useState<string | null>(null);
  const [asked, setAsked] = useState<Asked[]>(START);
  const { busy, outcome, setOutcome, run } = useRun();

  // The new grid takes the number after the highest one the paper has.
  const next = rows.reduce((last, row) => Math.max(last, groupOf(row.stimulus) ?? 0), 0) + 1;
  const touched = picture !== null || asked.some((one) => one.answer !== "");
  const waiting = asked.filter((one) => one.answer === "").length;
  const text = `${gridHeader(next, picture)}\n${asked.map((one) => (one.answer === "" ? "" : `${one.size} = ${one.answer}`)).join("\n")}`;
  const read = useMemo(() => shapeModule("dots").parse(text, settings), [text, settings]);
  const problems = read.problems.map((problem) => problem.message);
  if (waiting > 0) problems.push(waiting === asked.length ? "Choose the right answer of each of the three questions." : `Choose the right answer of the ${waiting === 1 ? "one question that has none" : `${waiting} questions that have none`}.`);
  const ready = touched && problems.length === 0 && read.questions.length === asked.length;

  const change = (at: number, part: Partial<Asked>) => {
    setOutcome(null);
    setAsked(asked.map((one, i) => (i === at ? { ...one, ...part } : one)));
  };

  const choosePicture = async (file: File) => {
    setPictureFault(null);
    setOutcome(null);
    const fault = pictureProblem(file);
    if (fault) {
      setPictureFault(fault);
      return;
    }
    setUploading(true);
    try {
      setPicture(await uploadPicture(file));
    } catch (error) {
      setPictureFault(error instanceof Error ? error.message : "The upload failed. Try again.");
    } finally {
      setUploading(false);
    }
  };

  const save = async () => {
    const answer = await run(() => addHallQuestions(slug, { text }));
    if (answer.ok) {
      setOutcome({ ok: true, message: `Grid ${next} is saved with its ${asked.length} questions. The form is ready for the next grid.` });
      setPicture(null);
      // The order of the three questions is kept for the next grid; only the answers are cleared.
      setAsked(asked.map((one) => ({ ...one, answer: "" })));
    }
  };

  return (
    <div>
      <h2 className={heading}>Grids and their questions</h2>
      <p className={lead}>
        Each grid is one picture: the whole box with its groups of dots. Under it the student is asked three questions: the number of groups of 5 dots, of 6 dots and of 7 dots.
        You upload the picture and give the three right answers. Every question has the choices 1 to 10.
      </p>

      <div className="mt-4 rounded border border-indigo-200 bg-indigo-50/60 p-4">
        <h3 className="text-[13px] font-bold text-gray-900">
          Add a grid <span className="font-normal text-gray-600">· it will be Grid {next}</span>
        </h3>

        <div className="mt-3 grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <div>
            <span className={label}>1. The picture of the grid</span>
            {picture && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={picture} alt={`The picture of Grid ${next}`} className="mb-2 max-h-52 w-auto max-w-full rounded border border-gray-300 bg-white" draggable={false} />
            )}
            <button type="button" disabled={uploading || busy} onClick={() => input.current?.click()} className={plain}>
              {uploading ? "Uploading…" : picture ? "Choose another picture…" : "Choose the picture…"}
            </button>
            <input
              ref={input}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              aria-label="The picture of the grid"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (file) void choosePicture(file);
              }}
            />
            <span className={hint}>PNG, JPG or WEBP, up to 5 MB.</span>
            {pictureFault && (
              <p role="alert" className="mt-1 text-[12px] font-semibold text-red-700">
                {pictureFault}
              </p>
            )}
          </div>

          <div>
            <span className={label}>2. The three questions of this grid, in the order the student sees them</span>
            <div className="space-y-2">
              {asked.map((one, i) => (
                <div key={i} className="flex flex-wrap items-center gap-2 text-[13px] text-gray-800">
                  <span className="w-[78px] font-semibold">Question {i + 1}</span>
                  <span>Number of</span>
                  <select value={one.size} disabled={busy} onChange={(e) => change(i, { size: Number(e.target.value) })} aria-label={`Question ${i + 1}: the dots of the groups to count`} className={`${box} w-[70px]`}>
                    {DOT_SIZES.map((size) => (
                      <option key={size} value={size}>
                        {size}
                      </option>
                    ))}
                  </select>
                  <span>dot groups · right answer</span>
                  <select value={one.answer} disabled={busy} onChange={(e) => change(i, { answer: e.target.value })} aria-label={`Question ${i + 1}: the right answer`} className={`${box} w-[84px]`}>
                    <option value="">–</option>
                    {DOT_CHOICES.map((choice) => (
                      <option key={choice} value={choice}>
                        {choice}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
            <span className={hint}>The usual order is 5, 6, 7. Change the first box of a row when a grid asks them in another order.</span>
          </div>
        </div>

        {touched && problems.length > 0 && (
          <ul role="alert" className="mt-3 list-disc space-y-0.5 rounded border border-red-300 bg-red-50 py-2 pl-8 pr-3 text-[12px] text-red-800">
            {problems.map((message, i) => (
              <li key={i}>{message}</li>
            ))}
          </ul>
        )}
        {ready && (
          <p className="mt-3 text-[12px] font-semibold text-green-800">
            ✓ In order: <span className="font-normal text-gray-700">{asked.map((one) => `groups of ${one.size} dots, answer ${one.answer}`).join(" · ")}</span>
          </p>
        )}

        <div className="mt-3 flex flex-wrap items-center gap-3">
          <button type="button" disabled={!ready || busy || uploading} onClick={save} className={primary}>
            {busy ? "Saving…" : `Save Grid ${next} with its ${asked.length} questions`}
          </button>
        </div>
        <Said outcome={outcome} className="mt-3" />
      </div>

      <p className={`mt-4 ${amberBox}`}>The portal cannot count the dots of a picture. Count each grid yourself before you publish.</p>

      {rows.length > 0 && (
        <>
          <h3 className={subHeading}>Change many grids at once</h3>
          <div className="mt-2">
            <LinesBox
              slug={slug}
              shape="dots"
              settings={settings}
              rows={rows}
              noun="question"
              addToo={false}
              placeholder={"Grid 1 | https://…\n5 = 10\n6 = 9\n7 = 7"}
              fileNote="# A line that starts with Grid opens a grid: Grid number | address of its picture. Under it stand its questions, one per line, like 5 = 10 (groups of 5 dots: the answer is 10)"
              allNote="A line that starts with Grid opens a grid: its number and the address of its picture. The questions under it belong to that grid: the dots of the group, then the right answer. To move a whole grid, move its Grid line together with its questions."
            />
          </div>
        </>
      )}
    </div>
  );
}
