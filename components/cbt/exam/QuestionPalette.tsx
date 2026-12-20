"use client";

import { memo } from "react";
import { sectionName } from "@/lib/cbt/score";
import type { CbtQuestion, CbtSection } from "@/lib/cbt/types";
import { FOCUS } from "./look";
import { STATUSES, STATUS_LABEL, statusOf, type SectionGroup, type Sheet, type Status, type Tally } from "./sheet";

/**
 * How each state is drawn, in the legend and on the numbered buttons.
 * Never by colour alone: as on the real console each state has its own
 * outline too (a plain square, a tab hanging down, a tab standing up, a
 * disc), and the disc of a question both answered and marked carries a
 * tick. Green and red are the pair about one man in twelve cannot tell
 * apart.
 */
const LOOK: Record<Status, string> = {
  notVisited: "rounded-[4px] border border-[#aab1bb] bg-palette-notVisited text-[#1c2430]",
  notAnswered: "rounded-b-[14px] rounded-t-[3px] bg-palette-notAnswered text-white",
  answered: "rounded-b-[3px] rounded-t-[14px] bg-palette-answered text-[#04220a]",
  review: "rounded-full bg-palette-review text-white",
  reviewAnswered: "rounded-full bg-palette-reviewAnswered text-white",
};

/** The small tick on a question that is marked for review and has an answer: that answer will be marked. */
function Tick() {
  return (
    <span className="absolute -bottom-[3px] -right-[3px] flex h-[16px] w-[16px] items-center justify-center rounded-full border-[1.5px] border-white bg-palette-answered" aria-hidden="true">
      <svg viewBox="0 0 12 12" className="h-[9px] w-[9px]" fill="none" stroke="#04220a" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M2.2 6.4l2.4 2.4 5.2-5.6" />
      </svg>
    </span>
  );
}

/** The five states with how many questions are in each, counted as the student works. */
export function PaletteLegend({ tally }: { tally: Tally }) {
  return (
    <ul className="grid grid-cols-2 gap-x-3 gap-y-2.5 text-[12.5px] leading-[1.3] text-[#1c2430]">
      {STATUSES.map((status) => (
        <li key={status} className={`flex items-center gap-2 ${status === "reviewAnswered" ? "col-span-2" : ""}`}>
          <span className={`relative flex h-[30px] w-[30px] shrink-0 items-center justify-center text-[13px] font-bold tabular-nums ${LOOK[status]}`}>
            {tally[status]}
            {status === "reviewAnswered" && <Tick />}
          </span>
          <span>{STATUS_LABEL[status]}</span>
        </li>
      ))}
    </ul>
  );
}

/**
 * One numbered button per question, under its section's name. Tapping a
 * number opens that question.
 *
 * Kept from redrawing unless the sheet itself changes: the page above it
 * also redraws for a dialog opening or a submit going out, and a paper
 * may hold two hundred of these buttons.
 */
export const QuestionPalette = memo(function QuestionPalette({
  groups,
  questions,
  sections,
  sheet,
  onOpen,
}: {
  groups: SectionGroup[];
  questions: CbtQuestion[];
  sections: CbtSection[];
  sheet: Sheet;
  onOpen: (index: number) => void;
}) {
  // A test without sections is one unnamed group: its numbers need no heading.
  const named = groups.length > 1 || (groups[0]?.key ?? "") !== "";
  return (
    <div className="space-y-5">
      {groups.map((group) => (
        <section key={group.key}>
          {named && (
            <h3 className="mb-2 border-b border-[#c9d0da] pb-1 text-[13px] font-bold leading-[1.6] text-[#0d2a6b]" lang={sheet.lang}>
              {sectionName(sections, group.key, sheet.lang)}
            </h3>
          )}
          <ol className="grid grid-cols-[repeat(auto-fill,minmax(44px,1fr))] justify-items-center gap-2 lg:grid-cols-[repeat(auto-fill,minmax(40px,1fr))]">
            {group.indexes.map((index) => {
              const status = statusOf(sheet, questions[index].id);
              const here = index === sheet.current;
              return (
                <li key={questions[index].id}>
                  <button
                    type="button"
                    onClick={() => onOpen(index)}
                    aria-label={`Question ${index + 1}, ${STATUS_LABEL[status]}`}
                    aria-current={here ? "true" : undefined}
                    className={`relative flex h-[44px] w-[44px] items-center justify-center text-[14px] font-bold tabular-nums lg:h-[40px] lg:w-[40px] ${FOCUS} ${LOOK[status]} ${here ? "ring-2 ring-[#0d2a6b] ring-offset-2 ring-offset-[#f4f6f9]" : ""}`}
                  >
                    {index + 1}
                    {status === "reviewAnswered" && <Tick />}
                  </button>
                </li>
              );
            })}
          </ol>
        </section>
      ))}
    </div>
  );
});
