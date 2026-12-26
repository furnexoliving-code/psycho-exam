"use client";

import { useMemo, useRef, useState } from "react";
import { uploadPicture } from "@/components/admin/upload";
import type { AdminHallRow } from "@/lib/hall/db";
import { memoryMinutes, memoryTimes } from "@/lib/hall/memory";
import { MEMORY_LETTERS, MEMORY_LETTERS_MAX, MEMORY_LETTERS_MIN, memoryLetters, partHeader, pictureProblem, shapeModule } from "@/lib/hall/shapes";
import { groupOf, type KindSettings } from "@/lib/hall/types";
import { addHallQuestions } from "../../hall-actions";
import { LinesBox } from "./LinesBox";
import { amberBox, hint, heading, label, lead, plain, primary, subHeading } from "./look";
import { Said } from "./Said";
import { useRun } from "./useRun";

/** One station of the part being added: its name, and the letter that stands in its place ("" while not chosen). */
interface Station {
  name: string;
  letter: string;
}

/** The sample test asks three stations of a part. */
const START: Station[] = [
  { name: "", letter: "" },
  { name: "", letter: "" },
  { name: "", letter: "" },
];
const STATIONS_MAX = 24;
const box = "block rounded border border-gray-400 bg-white px-3 py-2 text-[14px]";

/**
 * Metro, Test 1, the Memory Test, which is built as ALP's Railway Track
 * Route Test: the test runs in parts, and a part is two pictures of one
 * map. The Memory Screen shows the map with the names of its stations; the
 * Test Screen shows the same map with letters in their place, and asks the
 * letter of each station.
 *
 * One part is added at a time. Its stations are read with the rules of the
 * test under a line that names the part and its two pictures (partHeader);
 * the admin never types that line. The portal cannot read a picture, so
 * every answer here is the admin's own.
 */
export function MemoryForm({ slug, settings, rows }: { slug: string; settings: KindSettings; rows: AdminHallRow[] }) {
  const [study, setStudy] = useState<string | null>(null);
  const [test, setTest] = useState<string | null>(null);
  const [uploading, setUploading] = useState<"study" | "test" | null>(null);
  const [fault, setFault] = useState<{ at: "study" | "test"; message: string } | null>(null);
  const [letters, setLetters] = useState(MEMORY_LETTERS);
  const [stations, setStations] = useState<Station[]>(START);
  const { busy, outcome, setOutcome, run } = useRun();

  // The new part takes the number after the highest one the paper has. The student sees the parts counted from 1 in their order.
  const next = rows.reduce((last, row) => Math.max(last, groupOf(row.stimulus) ?? 0), 0) + 1;
  const partsNow = new Set(rows.flatMap((row) => groupOf(row.stimulus) ?? [])).size;
  const shownAs = partsNow + 1;
  const choices = memoryLetters(letters);
  const typedAt = stations.flatMap((one, i) => (one.name.trim() !== "" || one.letter !== "" ? [i] : []));
  const typed = typedAt.map((i) => stations[i]);
  const touched = study !== null || test !== null || typed.length > 0;
  const text = `${partHeader(next, study, test, letters)}\n${typed.map((one) => `${one.name.trim()} = ${one.letter}`).join("\n")}`;
  const read = useMemo(() => shapeModule("memory").parse(text, settings), [text, settings]);
  // The form speaks of "this part": the number in the sentences is the one the student will see.
  const problems = read.problems.map((problem) => problem.message.replace(new RegExp(`^Part ${next}(, line (\\d+))?: `), (_all, _line, n) => (n ? `Station ${(typedAt[Number(n) - 1] ?? Number(n) - 1) + 1}: ` : "")).replace(new RegExp(`^Part ${next} `), "This part "));
  const ready = touched && problems.length === 0 && read.questions.length === typed.length && typed.length > 0;

  const times = memoryTimes(settings);
  const minutesAfter = memoryMinutes(times, shownAs);

  const change = (at: number, part: Partial<Station>) => {
    setOutcome(null);
    setStations(stations.map((one, i) => (i === at ? { ...one, ...part } : one)));
  };

  const choosePicture = async (at: "study" | "test", file: File) => {
    setFault(null);
    setOutcome(null);
    const wrong = pictureProblem(file);
    if (wrong) {
      setFault({ at, message: wrong });
      return;
    }
    setUploading(at);
    try {
      const url = await uploadPicture(file);
      if (at === "study") setStudy(url);
      else setTest(url);
    } catch (error) {
      setFault({ at, message: error instanceof Error ? error.message : "The upload failed. Try again." });
    } finally {
      setUploading(null);
    }
  };

  const save = async () => {
    const answer = await run(() => addHallQuestions(slug, { text }));
    if (answer.ok) {
      setOutcome({
        ok: true,
        message: `Part ${shownAs} is saved with ${typed.length === 1 ? "its 1 station" : `its ${typed.length} stations`}. The test now runs for ${minutesAfter} ${minutesAfter === 1 ? "minute" : "minutes"}. The form is ready for the next part.`,
      });
      setStudy(null);
      setTest(null);
      setStations(START);
    }
  };

  return (
    <div>
      <h2 className={heading}>Parts and their stations</h2>
      <p className={lead}>
        This test is built like the Railway Track Route Test of ALP. It runs in parts. Each part is two pictures of one map: the <b>Memory Screen</b> (the map with the names of its
        stations), which the student studies, and the <b>Test Screen</b> (the same map with the letters A, B, C … in place of the names). Under the Test Screen the student is asked the
        letter of each station. You upload the two pictures and give the stations with their right letters.
      </p>
      <p className="mt-2 text-[12px] text-gray-600">
        Clock of this paper: Memory Screen {times.studyMin} min, Test Screen {times.answerMin} min, interval between two parts {times.gapMin} min. Change them under Settings, at the
        top of this page. The screens change by themselves; the student presses nothing to move on.
      </p>

      <div className="mt-4 rounded border border-indigo-200 bg-indigo-50/60 p-4">
        <h3 className="text-[13px] font-bold text-gray-900">
          Add a part <span className="font-normal text-gray-600">· it will be Part {shownAs}</span>
        </h3>

        <div className="mt-3 grid gap-4 md:grid-cols-2">
          <PictureField
            title="1. Memory Screen: the map with the names of the stations"
            what="Memory Screen"
            url={study}
            uploading={uploading === "study"}
            disabled={uploading !== null || busy}
            fault={fault?.at === "study" ? fault.message : null}
            onFile={(file) => void choosePicture("study", file)}
          />
          <PictureField
            title="2. Test Screen: the same map with letters in place of the names"
            what="Test Screen"
            url={test}
            uploading={uploading === "test"}
            disabled={uploading !== null || busy}
            fault={fault?.at === "test" ? fault.message : null}
            onFile={(file) => void choosePicture("test", file)}
          />
        </div>

        <div className="mt-4">
          <label className="flex flex-wrap items-center gap-2 text-[13px] text-gray-800">
            <span className="font-semibold">3. Letters printed on the Test Screen: A to</span>
            <select
              value={letters}
              disabled={busy}
              onChange={(e) => {
                const count = Number(e.target.value);
                setOutcome(null);
                setLetters(count);
                // A letter that is no longer on the map is taken out of the rows.
                const kept = memoryLetters(count);
                setStations(stations.map((one) => (one.letter !== "" && !kept.includes(one.letter) ? { ...one, letter: "" } : one)));
              }}
              aria-label="The last letter printed on the Test Screen"
              className={`${box} w-[76px]`}
            >
              {Array.from({ length: MEMORY_LETTERS_MAX - MEMORY_LETTERS_MIN + 1 }, (_, i) => MEMORY_LETTERS_MIN + i).map((count) => (
                <option key={count} value={count}>
                  {memoryLetters(count)[count - 1]}
                </option>
              ))}
            </select>
            <span className="text-[11px] text-gray-500">The sample test prints A to E. These letters become the round buttons of every question of this part.</span>
          </label>
        </div>

        <div className="mt-4">
          <span className={label}>4. The stations asked in this part, in the order the student sees them</span>
          <div className="space-y-2">
            {stations.map((one, i) => (
              <div key={i} className="flex flex-wrap items-center gap-2 text-[13px] text-gray-800">
                <span className="w-[72px] font-semibold">Station {i + 1}</span>
                <input
                  value={one.name}
                  disabled={busy}
                  onChange={(e) => change(i, { name: e.target.value })}
                  placeholder="e.g. PMK"
                  maxLength={60}
                  aria-label={`Station ${i + 1}: its name`}
                  className={`${box} w-[190px]`}
                />
                <span>stands at letter</span>
                <select value={one.letter} disabled={busy} onChange={(e) => change(i, { letter: e.target.value })} aria-label={`Station ${i + 1}: the right letter`} className={`${box} w-[76px]`}>
                  <option value="">–</option>
                  {choices.map((letter) => (
                    <option key={letter} value={letter}>
                      {letter}
                    </option>
                  ))}
                </select>
                {stations.length > 1 && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      setOutcome(null);
                      setStations(stations.filter((_, at) => at !== i));
                    }}
                    className="text-[12px] font-semibold text-red-700 underline disabled:opacity-50"
                  >
                    Remove
                  </button>
                )}
              </div>
            ))}
          </div>
          {stations.length < STATIONS_MAX && (
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                setOutcome(null);
                setStations([...stations, { name: "", letter: "" }]);
              }}
              className={`mt-2 ${plain}`}
            >
              + Add a station
            </button>
          )}
          <span className={hint}>Write the name exactly as it is printed on the Memory Screen. A row left empty is not saved.</span>
        </div>

        {touched && problems.length > 0 && (
          <ul role="alert" className="mt-3 list-disc space-y-0.5 rounded border border-red-300 bg-red-50 py-2 pl-8 pr-3 text-[12px] text-red-800">
            {problems.map((message, i) => (
              <li key={i}>{message}</li>
            ))}
          </ul>
        )}
        {touched && problems.length === 0 && typed.length === 0 && <p className="mt-3 text-[12px] font-semibold text-amber-800">Give at least one station with its letter.</p>}
        {ready && (
          <p className="mt-3 text-[12px] font-semibold text-green-800">
            ✓ In order: <span className="font-normal text-gray-700">{typed.map((one) => `${one.name.trim()} at ${one.letter}`).join(" · ")}</span>
          </p>
        )}

        <div className="mt-3 flex flex-wrap items-center gap-3">
          <button type="button" disabled={!ready || busy || uploading !== null} onClick={save} className={primary}>
            {busy ? "Saving…" : typed.length === 0 ? `Save Part ${shownAs}` : `Save Part ${shownAs} with ${typed.length === 1 ? "its 1 station" : `its ${typed.length} stations`}`}
          </button>
          <span className="text-[11px] text-gray-600">
            With {shownAs === 1 ? "1 part" : `${shownAs} parts`} the test will run for {minutesAfter} {minutesAfter === 1 ? "minute" : "minutes"}. The portal sets this itself.
          </span>
        </div>
        <Said outcome={outcome} className="mt-3" />
      </div>

      <p className={`mt-4 ${amberBox}`}>The portal cannot read a map. Check each letter against your Test Screen picture before you publish.</p>

      {rows.length > 0 && (
        <>
          <h3 className={subHeading}>Change many parts at once</h3>
          <div className="mt-2">
            <LinesBox
              slug={slug}
              shape="memory"
              settings={settings}
              rows={rows}
              noun="question"
              addToo={false}
              placeholder={"Part 1 | https://…memory picture | https://…test picture | A-E\nPMK = C\nDET = A\nSOK = B"}
              fileNote="# A line that starts with Part opens a part: Part number | address of its Memory Screen picture | address of its Test Screen picture | its letters (A-E). Under it stand its stations, one per line, like PMK = C (the station PMK stands at letter C)"
              allNote="A line that starts with Part opens a part: its number, the addresses of its two pictures and its letters. The stations under it belong to that part: the name, then the right letter. To move a whole part, move its Part line together with its stations."
            />
          </div>
        </>
      )}
    </div>
  );
}

/** One of the two pictures of a part: what is chosen, and the button that chooses it. */
function PictureField({ title, what, url, uploading, disabled, fault, onFile }: { title: string; what: string; url: string | null; uploading: boolean; disabled: boolean; fault: string | null; onFile: (file: File) => void }) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <div>
      <span className={label}>{title}</span>
      {url && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt={`The ${what} picture of this part`} className="mb-2 max-h-52 w-auto max-w-full rounded border border-gray-300 bg-white" draggable={false} />
      )}
      <button type="button" disabled={disabled} onClick={() => input.current?.click()} className={plain}>
        {uploading ? "Uploading…" : url ? "Choose another picture…" : "Choose the picture…"}
      </button>
      <input
        ref={input}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        aria-label={`The ${what} picture`}
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) onFile(file);
        }}
      />
      <span className={hint}>PNG, JPG or WEBP, up to 5 MB.</span>
      {fault && (
        <p role="alert" className="mt-1 text-[12px] font-semibold text-red-700">
          {fault}
        </p>
      )}
    </div>
  );
}
