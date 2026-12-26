import type { HallShape } from "@/lib/exam/types";
import type { HallPaper, HallQuestion } from "@/lib/hall/paper";
import type { KindSettings } from "@/lib/hall/types";
import type { OptionValue } from "@/lib/wt/types";
import { HallOptions } from "../HallOptions";
import { DigitsQuestion } from "./DigitsQuestion";
import { DotsQuestion } from "./DotsQuestion";
import { DotsReference } from "./DotsReference";
import { MemoryQuestion } from "./MemoryQuestion";
import { MemoryReference } from "./MemoryReference";
import { OrderingQuestion } from "./OrderingQuestion";
import { OrderingReference } from "./OrderingReference";
import { RouteQuestion } from "./RouteQuestion";
import { RouteReference } from "./RouteReference";
import { StatementQuestion } from "./StatementQuestion";
import { StripQuestion } from "./StripQuestion";
import { YesNoQuestion } from "./YesNoQuestion";

/** What one question shows above its radios: the strip picture, the table of digits, the line "E to R -",
 *  the test figure with the four boxes and the five answer figures, or the bilingual statement. */
export function QuestionBody(props: { shape: HallShape; question: HallQuestion; settings: KindSettings }): React.ReactElement {
  const { shape, question } = props;
  const stimulus = question.stimulus;
  if (shape === "strip") return <StripQuestion question={question} />;
  if (shape === "digits" && stimulus?.t === "digits") return <DigitsQuestion stimulus={stimulus} />;
  if (shape === "route") return <RouteQuestion question={question} />;
  if (shape === "ordering" && stimulus?.t === "ordering") return <OrderingQuestion stimulus={stimulus} />;
  if (shape === "statement" && stimulus?.t === "statement") return <StatementQuestion question={question} />;
  if (shape === "dots" && stimulus?.t === "dots") return <DotsQuestion question={question} />;
  if (shape === "yesno" && stimulus?.t === "yesno") return <YesNoQuestion question={question} />;
  if (shape === "memory" && stimulus?.t === "memory") return <MemoryQuestion question={question} />;
  // A paper is read through asHallPaper, which lets no such question through. This is for a caller that built one by hand.
  return <p className="text-[13px] italic text-[#6b6b6b]">This question cannot be drawn: its data is missing or damaged.</p>;
}

/** The left pane of form D: the map of one group (Spatial Scanning), the grid of one group (Concentration), the
 *  lettered map of one part (Memory) or Table 1 and Table 2 (Information Ordering). Null for form S. */
export function Reference(props: { shape: HallShape; paper: HallPaper; group?: number }): React.ReactElement | null {
  const { shape, paper, group } = props;
  if (shape === "route") return <RouteReference paper={paper} group={group} />;
  if (shape === "dots") return <DotsReference paper={paper} group={group} />;
  if (shape === "memory") return <MemoryReference paper={paper} group={group} />;
  if (shape === "ordering") return <OrderingReference table1={paper.kindSettings?.table1} />;
  return null;
}

/** The hall prints the label of the one-column tests in very heavy letters, and that of the two-pane tests in ordinary bold ones. */
const HEAVY = { fontFamily: '"Arial Black", "Segoe UI Black", "Segoe UI", Arial, Helvetica, sans-serif' } as const;

/*
 * How the body and the radios of each shape stand together.
 *
 * strip, digits: side by side, the radios level with the middle. When the
 *   two do not fit on one line the radios fold under the body, which is
 *   what happens on a phone.
 * statement: the two columns take the room that is left; on a phone the
 *   radios stand under them.
 * route: one line that never breaks, "E to R -" and the ten radios. It is
 *   wider than its pane, and the pane scrolls sideways, as in the hall.
 * ordering: the drawing and the radios on one line from a tablet up (the
 *   pane scrolls sideways when it is narrower); on a phone the radios stand
 *   under the drawing.
 * dots: the words of the question on one line and the ten radios on the
 *   line under them; the pane scrolls sideways when it is narrower.
 * yesno: as the statement of the other Personality Test, with two radios.
 * memory: one line that never breaks, the name of the station and its
 *   letters; the pane scrolls sideways when it is narrower.
 */
const ROW: Readonly<Record<HallShape, string>> = {
  strip: "mt-[9px] flex flex-wrap items-center gap-x-[10px] gap-y-2",
  digits: "mt-[6px] flex flex-wrap items-center gap-x-[10px] gap-y-2",
  statement: "mt-2 flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-5",
  route: "mt-1 flex flex-nowrap items-center gap-x-[6px]",
  ordering: "mt-[10px] flex flex-col gap-2 sm:flex-row sm:flex-nowrap sm:items-center sm:gap-[10px]",
  dots: "mt-[6px] flex flex-col items-start gap-y-[2px]",
  yesno: "mt-2 flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-5",
  memory: "mt-1 flex flex-nowrap items-center gap-x-[10px]",
};

/** One whole question as every screen shows it: the label "Question No : N", the body, and its radios laid out
 *  as the hall lays them out for this shape: at the right of the body and level with its middle (under it on a
 *  narrow phone); for the route shape on the same line as "E to R -". With `answer` the right choice is marked
 *  (an editor's page and the review only). Without `onPick` nothing can be clicked. */
export function QuestionRow(props: {
  shape: HallShape;
  question: HallQuestion;
  settings: KindSettings;
  number: number; // the number printed in the label
  chosen: OptionValue | null;
  onPick?: (value: OptionValue | null) => void; // null: the chosen one was clicked again (cleared)
  answer?: OptionValue | "";
}): React.ReactElement {
  const { shape, question, settings, number, chosen, onPick, answer } = props;
  const twoPanes = shape === "route" || shape === "ordering" || shape === "dots" || shape === "memory";
  // A row of the two-pane tests keeps its own width, so that the pane round it scrolls sideways and every row moves together.
  const width = shape === "route" || shape === "dots" || shape === "memory" ? "w-max min-w-full" : shape === "ordering" ? "min-w-full sm:w-max" : "min-w-0";
  return (
    <div className={width}>
      <p className={`text-[15px] leading-none text-black ${twoPanes ? "font-bold" : "font-black"}`} style={twoPanes ? undefined : HEAVY}>
        Question No : {number}
      </p>
      <div className={ROW[shape] ?? ROW.strip}>
        <QuestionBody shape={shape} question={question} settings={settings} />
        <HallOptions question={question} chosen={chosen} onPick={onPick} answer={answer} />
      </div>
    </div>
  );
}
