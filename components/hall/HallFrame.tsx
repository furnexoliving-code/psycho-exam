"use client";

import { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import { PhotoBox } from "@/components/wt/PhotoBox";
import { PortalBanner } from "@/components/wt/PortalBanner";
import { ScrollRail } from "@/components/wt/ScrollRail";
import { groupLabel, otherExamOfKind, otherKind, otherTest, tabLabel } from "@/lib/exam/others";
import type { ExamTest, HallShape } from "@/lib/exam/types";
import { generalInstructions } from "@/lib/hall/instructions";
import type { HallPaper, HallQuestion } from "@/lib/hall/paper";
import { shapeModule } from "@/lib/hall/shapes";
import { groupOf } from "@/lib/hall/types";
import type { OptionValue } from "@/lib/wt/types";
import { HallGeneralInstructions } from "./HallGeneralInstructions";
import { HallInstructions } from "./HallInstructions";
import { HallPalette, type PaletteCounts } from "./HallPalette";
import { QuestionRow, Reference } from "./shapes";

/**
 * The screen of a paper of another exam (Station Master), laid out as its
 * hall lays it out, with the portal's own banner in place of the board's.
 *
 * Three screens share one shell (the banner, the two instruction dialogs,
 * the strip at the foot): the instruction screen before the test, the test
 * itself, and whatever a page puts inside the shell on its own (the result
 * at the end of the admin's preview). Nothing here knows about clocks,
 * saving or the server: HallExam runs the sitting and hands this file what
 * to show.
 */

const SERIF = { fontFamily: "'Times New Roman', Times, serif" };

/** MM:SS with two digits each, as the hall writes both of its clocks. */
export function hallClock(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

/** How a line inside the question box reopens this test's instructions: the shell's own dialog. */
const ShellContext = createContext<{ openGroup: () => void }>({ openGroup: () => undefined });

/**
 * What every hall screen stands in: the banner with the exam's three
 * wordings and its two buttons, the page's own rows, and the plain strip at
 * the foot. The two buttons open dialogs kept here: the test's own
 * instructions and the exam's general ones. The clock keeps running under
 * both, as it does in the hall.
 */
export function HallShell({
  paper,
  top,
  groupButton = false,
  restMin = 0,
  children,
}: {
  paper: HallPaper;
  /** A bar of the page's own above the banner: the admin's preview says there what it is. */
  top?: React.ReactNode;
  /** The Group Instructions button of the dark bar: on the test screen only, as in the hall. */
  groupButton?: boolean;
  /** The rest between two tests of a Full Mock, in minutes; none for a paper sat on its own. */
  restMin?: number;
  children: React.ReactNode;
}) {
  const [dialog, setDialog] = useState<"group" | "general" | null>(null);
  const exam = otherExamOfKind(paper.category);
  const general = useMemo(() => (exam ? generalInstructions(exam.id, restMin) : null), [exam, restMin]);
  const shell = useMemo(() => ({ openGroup: () => setDialog("group") }), []);

  return (
    <ShellContext.Provider value={shell}>
      <div className="flex h-screen flex-col overflow-hidden bg-white font-exam supports-[height:100dvh]:h-[100dvh]">
        {top}
        <PortalBanner
          tag={exam?.banner.tag}
          strip={exam?.banner.strip}
          notice={exam?.banner.notice}
          badge={exam?.banner.badge}
          showInstructions={groupButton}
          showQuestionPaper={false}
          onInstructions={shell.openGroup}
          onGeneral={() => setDialog("general")}
        />
        {children}
        {/* The hall prints its vendor's version number in this strip. The portal's is plain. */}
        <div className="mt-1.5 h-[22px] shrink-0 bg-[#617b8c] md:mt-3" aria-hidden="true" />

        {dialog === "group" && (
          <HallDialog label="Group Instructions" onClose={() => setDialog(null)}>
            <HallInstructions paper={paper} />
          </HallDialog>
        )}
        {dialog === "general" && (
          <HallDialog label="Instructions" title="Instructions" onClose={() => setDialog(null)}>
            {general ? <HallGeneralInstructions text={general} /> : <p className="px-5 py-6 text-[15px] text-[#333]">This exam has no general instructions.</p>}
          </HallDialog>
        )}
      </div>
    </ShellContext.Provider>
  );
}

/**
 * The instruction screen before a test: the test's own instructions at the
 * left, and at the right the instruction clock above the candidate's photo
 * and name. The hall has no button here; a practice paper whose switch
 * allows it gets one way on.
 */
export function HallWaiting({
  paper,
  top,
  bar,
  candidateName,
  photoUrl,
  remainingSec,
  onStartNow,
}: {
  paper: HallPaper;
  top?: React.ReactNode;
  /** The words of the grey bar above the instructions; left out, the hall's plain "Group Instructions". */
  bar?: string;
  candidateName: string;
  photoUrl: string | null;
  remainingSec: number;
  /** Given only where the candidate may start before the time is over. */
  onStartNow?: () => void;
}) {
  const body = useRef<HTMLDivElement | null>(null);
  const timer = (
    <span role="timer" className="whitespace-nowrap text-[13px] font-bold text-black md:text-[12px]">
      Instruction Timer {hallClock(remainingSec)}
    </span>
  );

  return (
    <HallShell paper={paper} top={top}>
      {/* A narrow screen has no room for the column at the right: the clock gets a row of its own. */}
      <div className="flex shrink-0 items-center gap-2 bg-[#d7dcdf] px-3 py-1.5 md:hidden">
        <PhotoBox photoUrl={photoUrl} size={28} />
        <span className="min-w-0 flex-1 truncate text-[13px] font-bold text-[#1e2428]">{candidateName}</span>
        {timer}
      </div>

      <div className="flex min-h-0 flex-1 border-b border-[#cdcdcd]">
        <main className="relative min-w-0 flex-1">
          <div ref={body} className="wt-scroll-host h-full pb-[12px] pr-[12px]">
            <HallInstructions paper={paper} bar={bar} />
          </div>
          <HallRails target={body} />
        </main>
        <aside className="hidden w-[250px] shrink-0 flex-col border-l border-[#bbbbbb] md:flex">
          <div className="flex h-[40px] shrink-0 items-center bg-[#d7dcdf] px-3">{timer}</div>
          <div className="flex flex-col items-center px-3 pt-3">
            <PhotoBox photoUrl={photoUrl} size={96} />
            <p className="mt-2 max-w-full break-words text-center text-[16px] font-bold text-[#1e2428]">{candidateName}</p>
          </div>
        </aside>
      </div>

      <div className="flex min-h-[55px] shrink-0 flex-wrap items-center gap-x-4 gap-y-2 px-3.5 py-2">
        <p className="min-w-0 flex-1 text-[13px] leading-snug text-[#4a4a4a]">
          The test opens by itself when the instruction time runs out.
          <span className="block sm:ml-2 sm:inline" lang="hi">
            निर्देश का समय समाप्त होते ही परीक्षण स्वतः प्रारंभ हो जाएगा।
          </span>
        </p>
        {onStartNow && (
          <button type="button" data-allow-mouse="true" onClick={onStartNow} className="ml-auto h-[37px] shrink-0 border border-[#1a3a53] bg-[#147eb1] px-4 text-[14px] text-white hover:bg-[#0f6d9b]">
            Start the test now
          </button>
        )}
      </div>
    </HallShell>
  );
}

/**
 * The test screen. Top to bottom, as in the hall: the row of the exam's
 * tests with this one in blue, the row "Sections" with the clock, the blue
 * tab of the test with the palette behind its icon, the candidate at the
 * right of those three rows, the question box, and the bar with the two
 * buttons. There is no Previous, no Next, no Clear and no Mark for Review:
 * the hall has none.
 */
export function HallFrame({
  paper,
  top,
  candidateName,
  photoUrl,
  remainingSec,
  questions,
  firstNumber,
  answers,
  onPick,
  counts,
  saveLabel,
  onSave,
  saved,
  submitLive,
  onSubmit,
}: {
  paper: HallPaper;
  top?: React.ReactNode;
  candidateName: string;
  photoUrl: string | null;
  remainingSec: number;
  /** The questions on screen now: all of the paper's, or those of one map of the Spatial Scanning Test. */
  questions: HallQuestion[];
  /** The number the first of them carries in the whole paper. */
  firstNumber: number;
  answers: Readonly<Record<string, OptionValue | null>>;
  /** A click on a radio. Null: the chosen one was clicked again, which clears it. */
  onPick: (question: HallQuestion, value: OptionValue | null) => void;
  counts: PaletteCounts;
  saveLabel: "Save" | "Save & Next";
  onSave: () => void;
  /** True for a moment after a press on the save button. */
  saved: boolean;
  /** Blue and alive, or pale and dead as it looks in the hall. */
  submitLive: boolean;
  onSubmit: () => void;
}) {
  const kind = otherKind(paper.category);
  const exam = otherExamOfKind(paper.category);
  const test = otherTest(kind?.test);
  const shape = kind?.shape ?? "strip";
  const twoPanes = shapeModule(shape).layout === "D";

  const rows = questions.map((question, i) => (
    <QuestionRow key={question.id} shape={shape} question={question} settings={paper.kindSettings} number={firstNumber + i} chosen={answers[question.id] ?? null} onPick={(value) => onPick(question, value)} />
  ));

  return (
    <HallShell paper={paper} top={top} groupButton>
      <div className="flex shrink-0 border-b border-[#c5c5c5]">
        <div className="min-w-0 flex-1">
          <TestTabs tests={exam?.tests ?? []} current={kind?.test} />
          <div className="flex h-[29px] items-center justify-between border-b border-[#c8c8c8] bg-white pl-[14px] pr-[10px]">
            <span className="text-[12px] font-bold text-[#3e4044]">Sections</span>
            {/* The hall's clock keeps one colour to the end. */}
            <span role="timer" className="whitespace-nowrap text-[14px] font-bold text-[#282322]">
              Time Left : {hallClock(remainingSec)}
            </span>
          </div>
          <div className="flex h-[40px] items-center gap-3 px-[6px]">
            <SectionTab label={test?.title ?? paper.title} counts={counts} />
            <div className="ml-auto flex min-w-0 items-center gap-2 md:hidden">
              <PhotoBox photoUrl={photoUrl} size={28} />
              <span className="truncate text-[13px] font-bold text-[#1e2428]">{candidateName}</span>
            </div>
          </div>
        </div>
        <aside className="hidden w-[250px] shrink-0 items-start gap-3 border-l border-[#bfbfbf] bg-[#f9fcff] p-[2px] md:flex">
          <PhotoBox photoUrl={photoUrl} size={96} />
          <p className="min-w-0 break-words pt-[3px] text-[16px] font-bold leading-tight text-[#1e2428]">{candidateName}</p>
        </aside>
      </div>

      <div className="h-2 shrink-0 md:h-[31px]" />

      <main className="relative min-h-0 flex-1 border border-[#c2c2c2]">{twoPanes ? <TwoPanes paper={paper} shape={shape} questions={questions} firstNumber={firstNumber} rows={rows} /> : <OneColumn rows={rows} />}</main>

      <div className="flex h-[55px] shrink-0 border border-t-0 border-[#c2c2c2]">
        <div className="flex min-w-0 flex-1 items-center justify-end gap-3 pr-[14px]">
          <span role="status" className="text-[13px] font-bold text-[#2c7a1f]">
            {saved ? "Saved" : ""}
          </span>
          <button type="button" data-allow-mouse="true" onClick={onSave} className={`h-[37px] shrink-0 border border-[#1a3a53] bg-[#147eb1] text-[14px] text-white hover:bg-[#0f6d9b] ${saveLabel === "Save" ? "w-[75px]" : "w-[122px]"}`}>
            {saveLabel}
          </button>
        </div>
        <div className="flex shrink-0 items-center justify-center border-l border-[#bcc6c7] bg-[#e5f7fb] px-3 md:w-[250px]">
          <button
            type="button"
            data-allow-mouse="true"
            disabled={!submitLive}
            onClick={onSubmit}
            className={`h-[39px] w-[87px] text-[14px] text-white ${submitLive ? "border border-[#1a3a53] bg-[#147eb1] hover:bg-[#0f6d9b]" : "cursor-default bg-[#5babcc]"}`}
          >
            Submit
          </button>
        </div>
      </div>
    </HallShell>
  );
}

/** The exam's tests in a row, the one being sat in blue. They show where the candidate is; none of them can be clicked. */
function TestTabs({ tests, current }: { tests: readonly ExamTest[]; current: number | undefined }) {
  const row = useRef<HTMLDivElement | null>(null);
  // On a narrow screen the row runs past the edge: bring the blue tab into
  // view. A tab that is already whole in view stays where it is. (The row is
  // the tabs' own frame of reference, so offsetLeft is a place in the row.)
  useEffect(() => {
    const el = row.current;
    const tab = el?.querySelector<HTMLElement>('[aria-current="true"]');
    if (!el || !tab) return;
    if (tab.offsetLeft >= el.scrollLeft && tab.offsetLeft + tab.offsetWidth <= el.scrollLeft + el.clientWidth) return;
    el.scrollLeft = Math.max(0, tab.offsetLeft - 6);
  }, [current]);
  return (
    <div ref={row} className="wt-scroll-host relative flex h-[45px] items-start gap-[6px] bg-[#eeeeee] px-[6px] pt-[8px]">
      {tests.map((test) => {
        const on = test.key === current;
        return (
          <div
            key={test.key}
            title={groupLabel(test)}
            aria-current={on ? "true" : undefined}
            className={`relative flex h-[29px] shrink-0 items-center gap-2 whitespace-nowrap border text-[12px] ${on ? "border-[#147eb1] bg-[#147eb1] px-[13px] text-white" : "border-[#b4b4b4] bg-white px-[7px] text-[#505050]"}`}
          >
            {tabLabel(test)}
            <InfoIcon on={on} />
            {on && <span className="absolute left-1/2 top-full h-0 w-0 -translate-x-1/2 border-x-[6px] border-t-[6px] border-x-transparent border-t-[#147eb1]" aria-hidden="true" />}
          </div>
        );
      })}
    </div>
  );
}

/**
 * The blue tab with the test's name. The palette opens while the mouse is
 * on it, and a tap or a click keeps it open until the next one: a phone
 * has no mouse to hold over the icon.
 */
function SectionTab({ label, counts }: { label: string; counts: PaletteCounts }) {
  const [hover, setHover] = useState(false);
  const [pinned, setPinned] = useState(false);
  const box = useRef<HTMLDivElement | null>(null);
  // A tap anywhere else puts a pinned palette away.
  useEffect(() => {
    if (!pinned) return;
    const away = (event: PointerEvent) => {
      if (box.current && !box.current.contains(event.target as Node)) setPinned(false);
    };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [pinned]);
  const open = hover || pinned;
  return (
    <div ref={box} className="relative shrink-0" onPointerEnter={(event) => event.pointerType === "mouse" && setHover(true)} onPointerLeave={() => setHover(false)}>
      <button type="button" data-allow-mouse="true" aria-expanded={open} onClick={() => setPinned((was) => !was)} className="flex h-[30px] items-center gap-2 whitespace-nowrap bg-[#1380b4] px-[7px] text-[13px] font-bold text-white">
        {label}
        <InfoIcon on />
        <span className="sr-only">Question palette</span>
      </button>
      {open && (
        <div className="absolute left-0 top-full z-30 pt-[3px]">
          <HallPalette counts={counts} />
        </div>
      )}
    </div>
  );
}

/** The round "i" at the end of a tab: light blue on a white tab, paler on a blue one. */
function InfoIcon({ on = false }: { on?: boolean }) {
  return (
    <span className={`flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full text-[13px] font-bold italic leading-none text-white ${on ? "bg-[#8cc5ea]" : "bg-[#72b2f0]"}`} style={SERIF} aria-hidden="true">
      i
    </span>
  );
}

/** The lines every question box starts with: the way back to the instructions in both languages, and the prompt to answer. */
function FixedLines() {
  return (
    <div className="space-y-2.5 text-black">
      <p className="text-[15px] font-bold italic leading-[30px] underline" lang="hi">
        यदि आप परीक्षण के निर्देशों को पुन: देखना चाहते हैं तो <GroupInstructionsLink /> पर क्लिक् करें ।
      </p>
      <p className="text-[15px] font-bold italic leading-[30px] underline">
        If you want to see the test instructions again please click on <GroupInstructionsLink />
      </p>
      <p className="text-[20px] leading-snug" style={SERIF}>
        Please Select Correct Answer/<span lang="hi">कृपया सही उत्तर चुनें</span>
      </p>
    </div>
  );
}

/** The banner's button drawn inside a line of text, as the hall prints it there. It opens the same instructions. */
function GroupInstructionsLink() {
  const { openGroup } = useContext(ShellContext);
  return (
    <button type="button" data-allow-mouse="true" onClick={openGroup} className="mx-1 inline-flex items-center gap-2 whitespace-nowrap bg-[#323635] px-[7px] py-[6px] align-middle font-exam text-[13px] font-bold not-italic leading-none text-white hover:bg-[#1f2221]">
      <span className="flex h-[16px] w-[16px] items-center justify-center rounded-full bg-[#62abe2] text-[11px] italic leading-none text-white" style={SERIF} aria-hidden="true">
        i
      </span>
      Group Instructions
    </button>
  );
}

/** The heading of a pane, with the faint line the hall draws under it. */
function PaneHeading({ children, heavy = false }: { children: React.ReactNode; heavy?: boolean }) {
  return <h2 className={`border-b border-[#dddddd] px-[10px] pb-[6px] pt-[7px] text-[15px] text-black ${heavy ? "font-black" : "font-bold"}`}>{children}</h2>;
}

/** Form S (Tests 1, 2 and 5): one column that scrolls, the questions one under another. */
function OneColumn({ rows }: { rows: React.ReactNode[] }) {
  const column = useRef<HTMLDivElement | null>(null);
  return (
    <>
      <div ref={column} className="wt-scroll-host h-full pb-5 pr-[12px]">
        <PaneHeading>Comprehension</PaneHeading>
        <div className="px-[16px] pt-3">
          <FixedLines />
        </div>
        <div className="space-y-[30px] px-[14px] pt-7">{rows}</div>
      </div>
      <HallRails target={column} />
    </>
  );
}

/**
 * Form D (Tests 3 and 4): what the questions refer to at the left, the
 * questions at the right, each pane scrolling on its own, down and
 * sideways. On a narrow screen the two stand one under the other and the
 * whole box scrolls, each still moving sideways by itself.
 */
function TwoPanes({ paper, shape, questions, firstNumber, rows }: { paper: HallPaper; shape: HallShape; questions: HallQuestion[]; firstNumber: number; rows: React.ReactNode[] }) {
  const column = useRef<HTMLDivElement | null>(null);
  const left = useRef<HTMLDivElement | null>(null);
  const right = useRef<HTMLDivElement | null>(null);
  const group = groupOf(questions[0]?.stimulus) ?? undefined;
  // A new map: both panes start again at their top left corner.
  useEffect(() => {
    for (const pane of [column, left, right]) pane.current?.scrollTo({ top: 0, left: 0 });
  }, [firstNumber]);
  return (
    <>
      <div ref={column} className="wt-scroll-host h-full">
        <div className="flex min-h-full flex-col lg:h-full lg:flex-row">
          <section className="relative lg:h-full lg:w-[60%] lg:shrink-0 lg:border-r-2 lg:border-[#bdbdbd]">
            <div ref={left} className="wt-scroll-host h-full pb-[14px] pr-[12px]">
              <PaneHeading>Comprehension</PaneHeading>
              <div className="px-[16px] pt-3">
                <FixedLines />
              </div>
              <div className="px-[16px] pt-4">
                <Reference shape={shape} paper={paper} group={group} />
              </div>
            </div>
            <HallRails target={left} />
          </section>
          <section className="relative min-w-0 flex-1 border-t-2 border-[#bdbdbd] lg:h-full lg:border-t-0">
            <div ref={right} className="wt-scroll-host h-full pb-[14px] pr-[12px]">
              <PaneHeading heavy>
                Question No.{firstNumber} - Question No.{firstNumber + Math.max(0, questions.length - 1)}
              </PaneHeading>
              <div className="space-y-[26px] px-[13px] pt-4">{rows}</div>
            </div>
            <HallRails target={right} />
          </section>
        </div>
      </div>
      {/* Side by side each pane has rails of its own; one under the other, the box itself is what scrolls down. */}
      <div className="contents lg:hidden">
        <HallRails target={column} axes="vertical" />
      </div>
    </>
  );
}

/**
 * The portal's drawn scrollbars round one pane. The hall's own appear only
 * when a pane holds more than fits, so each rail is drawn only then.
 */
export function HallRails({ target, axes = "both" }: { target: React.RefObject<HTMLElement | null>; axes?: "both" | "vertical" }) {
  const [over, setOver] = useState({ x: false, y: false });
  useEffect(() => {
    const el = target.current;
    if (!el) return;
    const measure = () => {
      const next = { x: el.scrollWidth - el.clientWidth > 1, y: el.scrollHeight - el.clientHeight > 1 };
      setOver((was) => (was.x === next.x && was.y === next.y ? was : next));
    };
    // A picture that arrives late, or the next map, changes what fits: watch the pane and whatever it holds.
    const sizes = new ResizeObserver(measure);
    const watch = () => {
      sizes.disconnect();
      sizes.observe(el);
      for (const child of Array.from(el.children)) sizes.observe(child);
      measure();
    };
    watch();
    const children = new MutationObserver(watch);
    children.observe(el, { childList: true });
    return () => {
      sizes.disconnect();
      children.disconnect();
    };
  }, [target]);
  return (
    <>
      {over.y && <ScrollRail target={target} axis="vertical" />}
      {axes === "both" && over.x && <ScrollRail target={target} axis="horizontal" />}
    </>
  );
}

/** The portal's dialog for the two sets of instructions that can be read again during a test. */
export function HallDialog({
  label,
  title,
  note = "The clock keeps running while this is open.",
  onClose,
  children,
}: {
  label: string;
  title?: string;
  /** The small line beside the title. During a test it warns about the clock; a page with no clock gives none. */
  note?: string | null;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const body = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-2 sm:p-4" role="dialog" aria-modal="true" aria-label={label}>
      <div className="flex h-full max-h-[92vh] w-full max-w-5xl flex-col bg-white shadow-2xl">
        <div className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-1 bg-[#bde9f6] px-4 py-2">
          {title && <h2 className="text-[18px] font-bold text-[#4b626a]">{title}</h2>}
          {note && <span className="text-[12px] text-[#4b626a]">{note}</span>}
          <button type="button" data-allow-mouse="true" onClick={onClose} className="ml-auto border border-[#1a3a53] bg-[#147eb1] px-5 py-1 text-[13px] font-bold text-white hover:bg-[#0f6d9b]">
            Close
          </button>
        </div>
        <div className="relative min-h-0 flex-1">
          <div ref={body} className="wt-scroll-host h-full pr-[12px]">
            {children}
          </div>
          <HallRails target={body} axes="vertical" />
        </div>
      </div>
    </div>
  );
}
