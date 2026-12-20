"use client";

import { sectionName } from "@/lib/cbt/score";
import type { CbtQuestion, CbtSection } from "@/lib/cbt/types";
import { Modal } from "./Modal";
import { QUIET, SUBMIT } from "./look";
import { tallyOf, type SectionGroup, type Sheet } from "./sheet";

/**
 * What a student is told when the attempt did not reach the server, in
 * both languages. Nothing is lost when this shows: the answers are still
 * in the page and in the browser's own store.
 */
export function SubmitFailed() {
  return (
    <div role="alert" className="rounded-[4px] border border-[#c62828] bg-[#fdecea] px-3 py-2 text-[14px] font-semibold leading-[1.7] text-[#8e1b1b]">
      <p>Could not submit. Check your internet and press Submit again.</p>
      <p lang="hi">जमा नहीं हो सका। अपना इंटरनेट जाँचें और Submit फिर से दबाएँ।</p>
    </div>
  );
}

/** One line of the summary: a section, or the whole test. */
interface SummaryRow {
  key: string;
  name: string;
  questions: number;
  answered: number;
  notAnswered: number;
  marked: number;
  notVisited: number;
}

/**
 * A question marked for review that has an answer is counted as answered:
 * its answer goes to the server and is marked, as in the real exam. So
 * the four figures of a row always add up to its questions.
 */
function summaryRow(key: string, name: string, questions: CbtQuestion[], sheet: Sheet): SummaryRow {
  const tally = tallyOf(questions, sheet);
  return { key, name, questions: questions.length, answered: tally.answered + tally.reviewAnswered, notAnswered: tally.notAnswered, marked: tally.review, notVisited: tally.notVisited };
}

const COLUMNS = ["Questions", "Answered", "Not Answered", "Marked for Review", "Not Visited"] as const;

/**
 * Asked before a test is submitted: where each section stands, and two
 * buttons. "Go back" is where the focus lands, so a key pressed by habit
 * does not end a test.
 */
export function SubmitDialog({
  groups,
  questions,
  sections,
  sheet,
  sending,
  failed,
  onBack,
  onSubmit,
}: {
  groups: SectionGroup[];
  questions: CbtQuestion[];
  sections: CbtSection[];
  sheet: Sheet;
  sending: boolean;
  failed: boolean;
  onBack: () => void;
  onSubmit: () => void;
}) {
  const rows = groups.map((g) =>
    summaryRow(
      g.key,
      sectionName(sections, g.key, sheet.lang),
      g.indexes.map((i) => questions[i]),
      sheet,
    ),
  );
  const whole = summaryRow("", "Whole test", questions, sheet);
  // One unnamed group is the whole test: a line for it and a total under it would say the same thing twice.
  const named = groups.length > 1 || (groups[0]?.key ?? "") !== "";
  const cell = "border border-[#c9d0da] px-1 py-1.5";

  return (
    <Modal titleId="cbt-submit-title" onEscape={sending ? undefined : onBack}>
      <h2 id="cbt-submit-title" className="border-b border-[#d3d9e1] px-4 py-3 text-[17px] font-bold leading-[1.4]">
        Submit the test?
      </h2>

      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain px-4 py-3">
        <p className="text-[14px] leading-[1.6]">Once the test is submitted, no answer can be changed.</p>

        <table className="w-full table-fixed border-collapse text-center text-[14px] tabular-nums">
          <thead>
            <tr>
              {COLUMNS.map((name) => (
                <th key={name} scope="col" className={`${cell} bg-[#e3eaf3] align-middle text-[11px] font-bold leading-[1.3] sm:text-[12.5px]`}>
                  {name}
                </th>
              ))}
            </tr>
          </thead>
          {(named ? [...rows, whole] : [whole]).map((row) => (
            <tbody key={row.key || "whole"}>
              <tr>
                <th colSpan={COLUMNS.length} scope="rowgroup" className={`${cell} bg-[#f4f6f9] px-2 text-left text-[13px] font-bold leading-[1.6]`} lang={row.key ? sheet.lang : undefined}>
                  {row.name}
                </th>
              </tr>
              <tr className={row.key ? "" : "font-bold"}>
                <td className={cell}>{row.questions}</td>
                <td className={cell}>{row.answered}</td>
                <td className={cell}>{row.notAnswered}</td>
                <td className={cell}>{row.marked}</td>
                <td className={cell}>{row.notVisited}</td>
              </tr>
            </tbody>
          ))}
        </table>

        <p className="text-[12.5px] leading-[1.6] text-[#4b5563]">A question marked for review that has an answer is counted under Answered: its answer will be marked.</p>

        {failed && !sending && <SubmitFailed />}
      </div>

      <div className="flex gap-2 border-t border-[#d3d9e1] bg-[#f4f6f9] px-4 py-3 sm:justify-end">
        <button type="button" autoFocus onClick={onBack} disabled={sending} className={`${QUIET} flex-1 sm:flex-none`}>
          Go back
        </button>
        <button type="button" onClick={onSubmit} disabled={sending} className={`${SUBMIT} flex-1 sm:flex-none`}>
          {sending ? "Submitting…" : "Submit test"}
        </button>
      </div>
    </Modal>
  );
}

/**
 * Shown when the clock reaches zero. The test has gone to the server by
 * itself and there is nothing to choose, so this cannot be closed. If the
 * attempt did not get in, the page keeps trying, and the button lets the
 * student try the moment the connection is back.
 */
export function TimeUpDialog({ sending, failed, retrying, onSubmit }: { sending: boolean; failed: boolean; retrying: boolean; onSubmit: () => void }) {
  return (
    <Modal titleId="cbt-timeup-title" alert>
      <h2 id="cbt-timeup-title" className="border-b border-[#d3d9e1] px-4 py-3 text-[17px] font-bold leading-[1.6]">
        Time is up <span className="font-semibold text-[#4b5563]" lang="hi">/ समय समाप्त</span>
      </h2>

      <div className="space-y-3 px-4 py-4 text-[14.5px] leading-[1.7]">
        {failed ? (
          <>
            <SubmitFailed />
            <p className="text-[13px] text-[#4b5563]">{retrying ? "Your answers are safe on this device. Trying again by itself every 10 seconds." : "Your answers are safe on this device. Press Submit when your internet is back."}</p>
          </>
        ) : (
          <div role="status">
            <p>Your test is being submitted. Please wait.</p>
            <p lang="hi">आपका टेस्ट जमा किया जा रहा है। कृपया प्रतीक्षा करें।</p>
          </div>
        )}
      </div>

      {failed && (
        <div className="flex border-t border-[#d3d9e1] bg-[#f4f6f9] px-4 py-3 sm:justify-end">
          <button type="button" onClick={onSubmit} disabled={sending} className={`${SUBMIT} flex-1 sm:flex-none sm:min-w-[160px]`}>
            {sending ? "Submitting…" : "Submit"}
          </button>
        </div>
      )}
    </Modal>
  );
}
