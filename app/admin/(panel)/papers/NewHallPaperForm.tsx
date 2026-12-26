"use client";

import { useState } from "react";
import { PendingButton } from "@/components/admin/PendingButton";
import { createHallPaper } from "./hall-actions";

/** One of the tests a new paper can be for, with the times its form starts with. */
export interface NewPaperChoice {
  kind: string;
  /** "Test 1 · Intelligence Test" */
  label: string;
  /** "Intelligence Test" */
  title: string;
  instructionMin: number;
  testMin: number;
  /** True for a test whose minutes follow its parts (the Memory Test): the form then asks for no test time. */
  clockByParts?: boolean;
}

/**
 * The form that makes a paper of an exam other than ALP (Station Master,
 * Section Controller). `exam` is the tab it stands on.
 *
 * The two clocks show the usual times of the chosen test and follow it
 * when another test is chosen, until the admin types a number of his own:
 * what he typed is then kept. Both are settings of the paper afterwards.
 */
export function NewHallPaperForm({ exam, choices }: { exam: string; choices: NewPaperChoice[] }) {
  const [kind, setKind] = useState(choices[0]?.kind ?? "");
  // Null: not typed yet, so the box shows the chosen test's own time.
  const [instructionMin, setInstructionMin] = useState<string | null>(null);
  const [testMin, setTestMin] = useState<string | null>(null);
  const chosen = choices.find((choice) => choice.kind === kind) ?? choices[0];
  if (!chosen) return null;

  return (
    <form id="new-paper" action={createHallPaper} className="mt-5 scroll-mt-4 rounded border border-indigo-200 bg-indigo-50 p-4">
      <input type="hidden" name="exam" value={exam} />
      <h2 className="text-[14px] font-bold text-gray-900">New paper</h2>
      <div className="mt-2 flex flex-wrap items-end gap-3">
        <label className="block min-w-[240px] flex-1">
          <span className="mb-1 block text-[12px] font-semibold text-gray-700">Which test?</span>
          <select name="kind" value={kind} onChange={(e) => setKind(e.target.value)} className="h-[38px] w-full rounded border border-gray-400 bg-white px-3 py-2 text-[14px]">
            {choices.map((choice) => (
              <option key={choice.kind} value={choice.kind}>
                {choice.label}
              </option>
            ))}
          </select>
        </label>
        <label className="block min-w-[240px] flex-1">
          <span className="mb-1 block text-[12px] font-semibold text-gray-700">Name of the paper</span>
          <input name="display_name" required maxLength={200} placeholder={`${chosen.title} 1`} className="h-[38px] w-full rounded border border-gray-400 bg-white px-3 py-2 text-[14px]" />
        </label>
        <label className="block">
          <span className="mb-1 block text-[12px] font-semibold text-gray-700">Minutes for reading the instructions</span>
          <input
            name="instruction_time_min"
            type="number"
            min={1}
            max={120}
            required
            value={instructionMin ?? String(chosen.instructionMin)}
            onChange={(e) => setInstructionMin(e.target.value)}
            className="h-[38px] w-[110px] rounded border border-gray-400 bg-white px-3 py-2 text-[14px]"
          />
        </label>
        {chosen.clockByParts ? (
          <p className="max-w-[260px] pb-1 text-[11px] leading-snug text-gray-600">
            Minutes for the test: set by the portal from the parts you add (Memory Screen, Test Screen and the interval, one minute each to start with).
          </p>
        ) : (
          <label className="block">
            <span className="mb-1 block text-[12px] font-semibold text-gray-700">Minutes for the test</span>
            <input
              name="time_limit_min"
              type="number"
              min={1}
              max={300}
              required
              value={testMin ?? String(chosen.testMin)}
              onChange={(e) => setTestMin(e.target.value)}
              className="h-[38px] w-[110px] rounded border border-gray-400 bg-white px-3 py-2 text-[14px]"
            />
          </label>
        )}
        <PendingButton pendingLabel="Making the paper…" className="rounded bg-indigo-800 px-6 py-2 text-sm font-semibold text-white hover:bg-indigo-900 disabled:opacity-60">
          Make the paper
        </PendingButton>
      </div>
      <p className="mt-2 text-[11px] text-gray-600">
        The paper starts as a draft with the instruction text of its test and no questions. You add the questions on the next page. The two times show what is usual for the
        chosen test; change them here or later.
      </p>
    </form>
  );
}
