import type { HallQuestion } from "@/lib/hall/paper";
import type { OptionValue } from "@/lib/wt/types";

/** The ring and the dot of a chosen radio; the right answer; a wrong choice. */
const BLUE = "#0b63c5";
const GREEN = "#188038";
const RED = "#c5221f";

/** A choice and a stored value are the same answer: 3 and "3" are, so a value that came back as text still matches. */
function sameChoice(a: OptionValue | "" | null | undefined, b: OptionValue): boolean {
  return a !== null && a !== undefined && a !== "" && String(a) === String(b);
}

/** A small tick, for the right answer. */
function Tick(): React.ReactElement {
  return (
    <svg width={12} height={12} viewBox="0 0 12 12" aria-hidden="true" className="shrink-0">
      <path d="M2 6.4 4.8 9.2 10.2 3" fill="none" stroke={GREEN} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** A small cross, for a choice that was wrong. */
function Cross(): React.ReactElement {
  return (
    <svg width={12} height={12} viewBox="0 0 12 12" aria-hidden="true" className="shrink-0">
      <path d="M3 3 9 9M9 3 3 9" fill="none" stroke={RED} strokeWidth={2} strokeLinecap="round" />
    </svg>
  );
}

/** The radios of one question, label at the right of each circle. Without `onPick` the row is read-only.
 *  `answer` marks the right choice (an editor's page or the review only: never passed on a student's exam screen). */
export function HallOptions(props: {
  question: HallQuestion;
  chosen: OptionValue | null;
  onPick?: (value: OptionValue | null) => void; // null: the chosen one was clicked again (cleared)
  answer?: OptionValue | "";
}): React.ReactElement {
  const { question, chosen, onPick, answer } = props;
  const marked = answer !== undefined && answer !== "";
  // The hall prints the numbers of the two-pane tests in plain letters and the choices of the others in bold ones.
  const shape = question.stimulus?.t;
  const label = shape === "route" || shape === "ordering" || shape === "dots" || shape === "memory" ? "text-[16px]" : "text-[14px] font-bold";

  return (
    <div role="radiogroup" aria-label="Choices" className="flex shrink-0 flex-nowrap items-center gap-x-[10px] sm:gap-x-[22px]">
      {question.options.map((value) => {
        const on = sameChoice(chosen, value);
        const right = marked && sameChoice(answer, value);
        const wrong = marked && on && !right;
        const ink = right ? GREEN : wrong ? RED : BLUE;
        const pill = right ? "bg-[#e6f4ea] ring-1 ring-inset ring-[#188038]" : wrong ? "bg-[#fce8e6] ring-1 ring-inset ring-[#c5221f]" : "";
        // "relative" keeps the words for a screen reader inside the option, so a pane that scrolls sideways clips them with it.
        const look = `relative inline-flex shrink-0 select-none items-center gap-[10px] rounded-full px-[10px] py-[9px] leading-none text-[#201f1d] ${label} ${pill}`;
        const inside = (
          <>
            <span className="relative block h-[13px] w-[13px] shrink-0 rounded-full border bg-white" style={{ borderColor: on || right ? ink : "#888888" }}>
              {on && <span className="absolute inset-[2px] rounded-full" style={{ backgroundColor: ink }} />}
            </span>
            <span>{String(value)}</span>
            {right && (
              <>
                <Tick />
                <span className="sr-only">{on ? "Right answer, and your choice" : "Right answer"}</span>
              </>
            )}
            {wrong && (
              <>
                <Cross />
                <span className="sr-only">Your choice, which is wrong</span>
              </>
            )}
          </>
        );
        // No handler at all is attached without a callback, so a server page can draw the row.
        return onPick ? (
          <button
            key={String(value)}
            type="button"
            role="radio"
            aria-checked={on}
            data-allow-mouse="true"
            onClick={() => onPick(on ? null : value)}
            className={`${look} cursor-pointer hover:bg-[#eef3f8] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#0b63c5]`}
          >
            {inside}
          </button>
        ) : (
          <span key={String(value)} role="radio" aria-checked={on} aria-disabled="true" title={right ? "Right answer" : undefined} className={look}>
            {inside}
          </span>
        );
      })}
    </div>
  );
}
