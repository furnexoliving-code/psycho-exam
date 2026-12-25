"use client";

import { useMemo, useRef, useState } from "react";
import { uploadPicture } from "@/components/admin/upload";
import type { AdminHallRow } from "@/lib/hall/db";
import { ROUTE_HOUSES, mapHeader, pictureProblem, shapeModule } from "@/lib/hall/shapes";
import type { KindSettings } from "@/lib/hall/types";
import { addHallQuestions } from "../../hall-actions";
import { LinesBox } from "./LinesBox";
import { HALL_BATCH, TOO_MUCH } from "./lines";
import { amberBox, field, heading, hint, label, lead, plain, primary, subHeading, typedBox } from "./look";
import { Said } from "./Said";
import { useRun } from "./useRun";

/**
 * Test 3, the Spatial Scanning Test: a map is one picture, and under it the
 * routes asked on that map with the house that answers each.
 *
 * One map is added at a time. Its routes are read with the rules of the
 * test under a line that names the map, its picture and its houses
 * (mapHeader); the admin never types that line. The portal cannot read a
 * picture, so every answer here is the admin's own.
 */
export function RouteForm({ slug, settings, rows }: { slug: string; settings: KindSettings; rows: AdminHallRow[] }) {
  const input = useRef<HTMLInputElement>(null);
  const [houses, setHouses] = useState(ROUTE_HOUSES);
  const [picture, setPicture] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [pictureFault, setPictureFault] = useState<string | null>(null);
  const [routes, setRoutes] = useState("");
  const { busy, outcome, setOutcome, run } = useRun();

  // The new map takes the number after the highest one the paper has.
  const next = rows.reduce((last, row) => (row.stimulus?.t === "route" ? Math.max(last, row.stimulus.group) : last), 0) + 1;
  const touched = picture !== null || routes.trim() !== "";
  const text = `${mapHeader(next, picture, houses)}\n${routes}`;
  const read = useMemo(() => shapeModule("route").parse(text, settings), [text, settings]);
  const problems = read.problems.map((problem) => problem.message);
  if (read.questions.length > HALL_BATCH) problems.push(TOO_MUCH);
  const count = read.questions.length;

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
      setOutcome({ ok: true, message: `Map ${next} is saved with ${count === 1 ? "its 1 question" : `its ${count} questions`}. The form is ready for the next map.` });
      setPicture(null);
      setRoutes("");
    }
  };

  return (
    <div>
      <h2 className={heading}>Maps and routes</h2>
      <p className={lead}>
        Each map is one picture: the whole grid with its letters, houses and circles. Under it type the routes asked on that map, one per line: the two letters, then the number
        of the house that is the answer.
      </p>

      <label className="mt-4 block">
        <span className={label}>How many houses on a map</span>
        <select value={houses} onChange={(e) => setHouses(Number(e.target.value))} disabled={busy} className="block w-[110px] rounded border border-gray-400 bg-white px-3 py-2 text-[14px]">
          {[2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </select>
        <span className={hint}>It sets the choices 1 to {houses} under every route of the map you add.</span>
      </label>

      <div className="mt-4 rounded border border-indigo-200 bg-indigo-50/60 p-4">
        <h3 className="text-[13px] font-bold text-gray-900">
          Add a map <span className="font-normal text-gray-600">· it will be Map {next}</span>
        </h3>

        <div className="mt-3 grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <div>
            <span className={label}>1. The picture of the map</span>
            {picture && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={picture} alt={`The picture of Map ${next}`} className="mb-2 max-h-52 w-auto max-w-full rounded border border-gray-300 bg-white" draggable={false} />
            )}
            <button type="button" disabled={uploading || busy} onClick={() => input.current?.click()} className={plain}>
              {uploading ? "Uploading…" : picture ? "Choose another picture…" : "Choose the picture…"}
            </button>
            <input
              ref={input}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              aria-label="The picture of the map"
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

          <label className="block">
            <span className={label}>2. The routes asked on this map, one per line</span>
            <textarea
              rows={5}
              value={routes}
              onChange={(e) => setRoutes(e.target.value)}
              placeholder={"E-R = 2\nA-Y = 1"}
              spellCheck={false}
              aria-label="The routes asked on this map, one per line"
              className={`${typedBox} bg-white`}
            />
            <span className={hint}>The two letters, then the house that is the answer: E-R = 2 means from E to R the answer is house 2.</span>
          </label>
        </div>

        {touched && problems.length > 0 && (
          <ul role="alert" className="mt-3 list-disc space-y-0.5 rounded border border-red-300 bg-red-50 py-2 pl-8 pr-3 text-[12px] text-red-800">
            {problems.map((message, i) => (
              <li key={i}>{message}</li>
            ))}
          </ul>
        )}
        {touched && problems.length === 0 && count > 0 && (
          <p className="mt-3 text-[12px] font-semibold text-green-800">
            ✓ {count === 1 ? "1 route" : `${count} routes`} in order:{" "}
            <span className="font-normal text-gray-700">
              {read.questions.map((question) => (question.stimulus.t === "route" ? `${question.stimulus.from} to ${question.stimulus.to}, house ${question.typedAnswer}` : "")).join(" · ")}
            </span>
          </p>
        )}

        <div className="mt-3 flex flex-wrap items-center gap-3">
          <button type="button" disabled={!touched || problems.length > 0 || count === 0 || busy || uploading} onClick={save} className={primary}>
            {busy ? "Saving…" : count > 0 && problems.length === 0 ? `Save Map ${next} with ${count === 1 ? "its 1 route" : `its ${count} routes`}` : `Save Map ${next}`}
          </button>
        </div>
        <Said outcome={outcome} className="mt-3" />
      </div>

      <p className={`mt-4 ${amberBox}`}>The portal cannot check an answer on a picture. Trace each route yourself before you publish.</p>

      {rows.length > 0 && (
        <>
          <h3 className={subHeading}>Change many routes at once</h3>
          <div className="mt-2">
            <LinesBox
              slug={slug}
              shape="route"
              settings={settings}
              rows={rows}
              noun="route"
              addToo={false}
              placeholder={"Map 1 | https://… | 10\nE-R = 2\nA-Y = 1"}
              fileNote="# A line that starts with Map opens a map: Map number | address of its picture | number of houses. Under it stand its routes, one per line, like E-R = 2"
              allNote="A line that starts with Map opens a map: its number, the address of its picture and how many houses it has. The routes under it belong to that map. To move a whole map, move its Map line together with its routes."
            />
          </div>
        </>
      )}
    </div>
  );
}
