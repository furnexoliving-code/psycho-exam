"use client";

import { useRef, useState } from "react";
import { sortByName, uploadPicture } from "@/components/admin/upload";
import type { AdminHallRow } from "@/lib/hall/db";
import { STRIP_CHOICES, pictureProblem, readKey, stripLine, stripRange } from "@/lib/hall/shapes";
import { addHallQuestions, setHallAnswers, type HallOutcome } from "../../hall-actions";
import { HALL_BATCH } from "./lines";
import { amberBox, field, heading, hint, label, lead, plain, primary, subHeading } from "./look";
import { Said } from "./Said";
import { NO_ANSWER_FROM_PORTAL, useRun } from "./useRun";

/**
 * Test 1, the Intelligence Test: one picture to a question, and a right
 * choice the admin types (the portal cannot read a picture).
 *
 * Many pictures are added in one go and become questions in the order of
 * their file names, numbers counted as numbers: 1.png, 2.png, 10.png. A file
 * that is not a picture stops the whole go before anything is uploaded, so
 * a missing file can never shift the questions against their key.
 *
 * `letters`: the figures of this test carry letters instead of numbers
 * (Metro's Power of Observation Test: six figures A to F). The form is the
 * same; the choices under a picture, and the key, are then letters.
 */
export function StripForm({ slug, rows, letters = false, startChoices = STRIP_CHOICES }: { slug: string; rows: AdminHallRow[]; letters?: boolean; startChoices?: number }) {
  const input = useRef<HTMLInputElement>(null);
  const [choices, setChoices] = useState(startChoices);
  const exampleKey = letters ? "B F A D C" : "3 1 5 2 4";
  const [progress, setProgress] = useState<string | null>(null);
  const [outcome, setOutcome] = useState<HallOutcome | null>(null);
  const [key, setKey] = useState("");
  const keyRun = useRun();
  const busy = progress !== null;

  const addPictures = async (chosen: File[]) => {
    setOutcome(null);
    const files = sortByName(chosen);
    const refused = files.flatMap((file) => pictureProblem(file) ?? []);
    if (refused.length > 0) {
      setOutcome({ ok: false, message: "No picture was added. Leave out what is not a picture and choose again:", list: refused });
      return;
    }

    const links: string[] = [];
    let added = 0;
    try {
      for (let i = 0; i < files.length; i++) {
        setProgress(`Uploading picture ${i + 1} of ${files.length}…`);
        links.push(await uploadPicture(files[i]));
      }
      for (let i = 0; i < links.length; i += HALL_BATCH) {
        setProgress("Saving the questions…");
        const lines = links.slice(i, i + HALL_BATCH).map((link) => stripLine(link, null, choices, letters));
        const answer = await addHallQuestions(slug, { text: lines.join("\n") });
        if (!answer.ok) {
          setOutcome(added > 0 ? { ok: false, message: `The first ${added} pictures became questions. The rest did not: ${answer.message}`, list: answer.list } : answer);
          return;
        }
        added += answer.ids?.length ?? 0;
      }
      setOutcome({
        ok: true,
        message:
          added === 1
            ? `1 picture added as question ${rows.length + 1}. Now set its answer.`
            : `${added} pictures added as questions ${rows.length + 1} to ${rows.length + added}, in the order of their file names. Now set their answers.`,
      });
    } catch (error) {
      // The upload says itself what went wrong, in words fit to show.
      const why = error instanceof Error && error.message ? error.message : NO_ANSWER_FROM_PORTAL;
      setOutcome({ ok: false, message: added > 0 ? `The first ${added} pictures became questions. Then: ${why}` : `No question was added. ${why}` });
    } finally {
      setProgress(null);
    }
  };

  const typedKey = key.trim() === "" ? null : readKey(key, rows);
  const unset = rows.flatMap((row, i) => (row.answer === "" ? [i + 1] : []));

  return (
    <div>
      <h2 className={heading}>Questions: one picture each</h2>
      <p className={lead}>
        Each question is one picture: the strip of figures with the {letters ? `letters ${stripRange(choices, true)}` : "numbers 1 to 5"} printed in it, as in the paper. Cut the
        picture so that it holds the whole strip and nothing else. A wide picture, about 1440 by 300, stays sharp.
      </p>

      <div className="mt-4 flex flex-wrap items-end gap-4">
        <label className="block">
          <span className={label}>How many choices under each picture</span>
          <select value={choices} onChange={(e) => setChoices(Number(e.target.value))} disabled={busy} className={`block rounded border border-gray-400 bg-white px-3 py-2 text-[14px] ${letters ? "w-[150px]" : "w-[110px]"}`}>
            {[2, 3, 4, 5, 6].map((n) => (
              <option key={n} value={n}>
                {letters ? `${n} (${stripRange(n, true)})` : n}
              </option>
            ))}
          </select>
        </label>
        <div>
          <button type="button" disabled={busy} onClick={() => input.current?.click()} className={primary}>
            {busy ? progress : "Add pictures…"}
          </button>
          <input
            ref={input}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            multiple
            aria-label="Pictures of the questions"
            className="hidden"
            onChange={(e) => {
              const chosen = Array.from(e.target.files ?? []);
              e.target.value = "";
              if (chosen.length > 0) void addPictures(chosen);
            }}
          />
        </div>
      </div>
      <p className={hint}>
        Choose many files at once. They become questions in the order of their file names: 1.png, 2.png, 10.png are sorted as numbers. PNG, JPG or WEBP, up to 5 MB each.
      </p>
      <Said outcome={outcome} className="mt-3" />

      <h3 className={subHeading}>Answer key</h3>
      <p className={lead}>The portal cannot read a picture, so you give the right choice of every question: all at once here, or one by one with the small buttons in the list below.</p>
      <label className="mt-2 block">
        <span className={label}>Type the right choice of every question in order, for example {exampleKey}</span>
        <input
          value={key}
          onChange={(e) => setKey(e.target.value)}
          disabled={rows.length === 0 || keyRun.busy}
          placeholder={rows.length === 0 ? "Add the pictures first" : exampleKey}
          inputMode={letters ? "text" : "numeric"}
          className={`${field} font-mono`}
        />
      </label>
      {typedKey && typedKey.problems.length > 0 && (
        <ul role="alert" className="mt-2 list-disc space-y-0.5 rounded border border-red-300 bg-red-50 py-2 pl-8 pr-3 text-[12px] text-red-800">
          {typedKey.problems.map((problem, i) => (
            <li key={i}>{problem.message}</li>
          ))}
        </ul>
      )}
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <button
          type="button"
          disabled={!typedKey || typedKey.problems.length > 0 || keyRun.busy}
          onClick={async () => {
            const answer = await keyRun.run(() => setHallAnswers(slug, { text: key }));
            if (answer.ok) setKey("");
          }}
          className={primary}
        >
          {keyRun.busy ? "Saving…" : "Save the key"}
        </button>
        {typedKey && typedKey.problems.length === 0 && <span className="text-[12px] font-semibold text-green-700">✓ {rows.length === 1 ? "1 answer, for the one question" : `${rows.length} answers, one for each question`}</span>}
      </div>
      <Said outcome={keyRun.outcome} className="mt-3" />

      {rows.length > 0 &&
        (unset.length === 0 ? (
          <p className="mt-3 text-[12px] text-gray-600">
            Saved key: <span className="font-mono font-semibold text-gray-900">{rows.map((row) => String(row.answer)).join(" ")}</span>
          </p>
        ) : (
          <div className={`mt-3 ${amberBox}`}>
            <p className="font-semibold">
              {unset.length === rows.length ? "No question has an answer yet." : `${rows.length - unset.length} of ${rows.length} questions have an answer.`} This is allowed while the
              paper is a draft.
            </p>
            <ul className="mt-1 list-disc space-y-0.5 pl-5">
              {unset.slice(0, 12).map((n) => (
                <li key={n}>Question {n} has no answer yet.</li>
              ))}
            </ul>
            {unset.length > 12 && <p className="mt-1">And {unset.length - 12} more.</p>}
          </div>
        ))}
    </div>
  );
}
