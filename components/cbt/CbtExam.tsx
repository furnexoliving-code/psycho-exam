"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { isOption, pick, sectionName } from "@/lib/cbt/score";
import type { CbtExamProps, CbtStudent } from "@/lib/cbt/types";
import { ExamTimer, secondsGone, startClock, type Clock } from "./exam/ExamTimer";
import { holdFocus } from "./exam/Modal";
import { PaletteLegend, QuestionPalette } from "./exam/QuestionPalette";
import { QuestionPane } from "./exam/QuestionPane";
import { SubmitDialog, TimeUpDialog } from "./exam/SubmitDialog";
import { FOCUS, PRIMARY, QUIET, SUBMIT } from "./exam/look";
import { forgetSheet, freshSheet, groupBySection, loadSheet, openQuestion, saveSheet, setAnswer, setMark, tallyOf, type Sheet } from "./exam/sheet";
import { submitAttempt } from "./exam/submit";

/** After the time is up, an attempt that did not get in is sent again by itself this often. */
const RETRY_MS = 10000;

/**
 * And this many times: five minutes. By then the grace the server gives
 * is long over, so nothing rides on the next ten seconds, and a page left
 * open on a signed-out or forgotten device must not post to the server
 * for ever. After that the Submit button, and the browser saying it is
 * back on line, still send the attempt.
 */
const MAX_RETRIES = 30;

/**
 * The exam screen: the one screen a student spends the whole test on,
 * laid out and worded as the console of the real computer-based test is.
 * The top bar with the countdown, the section tabs, one question at a
 * time, the action buttons, and the numbered palette: a column on the
 * right of a desktop, a drawer on a phone.
 *
 * While the test runs the answers live in this page and in the browser's
 * own store, and the server is not spoken to at all. It hears from this
 * screen once, when the test is submitted: by the button, or by the clock
 * reaching zero.
 *
 * Choosing an option records it at once, so nothing chosen is ever lost.
 * Save & Next moves on and takes a review mark off; Mark for Review &
 * Next moves on and puts one on; Clear Response takes the answer off.
 */
export function CbtExam({ test, questions, attemptId, secondsLeft, student, resultHref }: CbtExamProps) {
  const [sheet, setSheet] = useState<Sheet>(() => freshSheet(questions));
  // False on the page as the server drew it. Until the kept sheet has been
  // read back, nothing can be chosen: a tap before then would be lost.
  const [restored, setRestored] = useState(false);
  // Null until the browser has taken the page over and started counting.
  const [clock, setClock] = useState<Clock | null>(null);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [sending, setSending] = useState(false);
  const [failed, setFailed] = useState(false);
  const [timeUp, setTimeUp] = useState(false);
  const [retries, setRetries] = useState(0);

  // What the submit reads: the sheet of this moment, not of the render that made the callback.
  const sheetRef = useRef(sheet);
  sheetRef.current = sheet;
  /** A submit is on its way. */
  const busy = useRef(false);
  /** The attempt is in: nothing is kept, nothing is asked on the way out. */
  const done = useRef(false);
  const timeUpSeen = useRef(false);
  const pane = useRef<HTMLDivElement>(null);
  const paletteButton = useRef<HTMLButtonElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const backTo = useRef<HTMLElement | null>(null);
  const tabStrip = useRef<HTMLElement>(null);

  const groups = useMemo(() => groupBySection(questions, test.sections), [questions, test.sections]);
  const tally = useMemo(() => tallyOf(questions, sheet), [questions, sheet]);

  // Kept after every change. This effect stands before the one that reads
  // the sheet back, on purpose: when both run, the newest sheet is written
  // first and that is the one read.
  useEffect(() => {
    if (restored && !done.current) saveSheet(attemptId, sheet);
  }, [restored, attemptId, sheet]);

  // A refresh or a tab opened again finds the sheet where it was left.
  useEffect(() => {
    const kept = loadSheet(attemptId, questions);
    if (kept) setSheet(kept);
    setRestored(true);
  }, [attemptId, questions]);

  // The countdown starts from what the server said was left when it made this page.
  useEffect(() => {
    setClock(startClock());
  }, [secondsLeft]);

  // Leaving with the test not submitted is asked about once by the browser.
  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      if (done.current) return;
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, []);

  // A new question starts at its top: on a desktop the question column scrolls, on a phone the page does.
  useEffect(() => {
    pane.current?.scrollTo(0, 0);
    window.scrollTo(0, 0);
  }, [sheet.current]);

  // On a phone the tabs are one row that scrolls sideways: the tab of the section in hand is brought into it.
  const section = questions[sheet.current]?.section ?? "";
  useEffect(() => {
    const strip = tabStrip.current;
    const tab = strip?.querySelector<HTMLElement>('[aria-current="true"]');
    if (!strip || !tab) return;
    const left = tab.offsetLeft - 12;
    const right = tab.offsetLeft + tab.offsetWidth + 12;
    if (left < strip.scrollLeft) strip.scrollLeft = left;
    else if (right > strip.scrollLeft + strip.clientWidth) strip.scrollLeft = right - strip.clientWidth;
  }, [section, sheet.lang]);

  // The page behind an open drawer or dialog stays where it is.
  const covered = paletteOpen || confirming || timeUp;
  useEffect(() => {
    if (!covered) return;
    const before = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = before;
    };
  }, [covered]);

  useEffect(() => {
    if (paletteOpen) closeButton.current?.focus();
  }, [paletteOpen]);

  const send = useCallback(async () => {
    if (busy.current || done.current) return;
    busy.current = true;
    setSending(true);
    const held = sheetRef.current;
    const whole = test.durationMin * 60;
    const left = clock ? Math.max(0, secondsLeft - secondsGone(clock)) : secondsLeft;
    const href = await submitAttempt({ attemptId, answers: held.answers, lang: held.lang, secondsUsed: Math.min(whole, Math.max(0, whole - left)) }, resultHref);
    if (href === null) {
      // Everything stays as it is: the answers are in the page and in the browser's store.
      busy.current = false;
      setSending(false);
      setFailed(true);
      return;
    }
    done.current = true;
    forgetSheet(attemptId);
    // Replaced, not pushed: the Back button must not lead into a test that is over.
    window.location.replace(href);
  }, [attemptId, clock, resultHref, secondsLeft, test.durationMin]);

  // Zero on the clock: the test goes in by itself, with no question asked.
  const onTimeUp = useCallback(() => {
    if (timeUpSeen.current) return;
    timeUpSeen.current = true;
    setTimeUp(true);
    setConfirming(false);
    setPaletteOpen(false);
    setFailed(false);
    void send();
  }, [send]);

  useEffect(() => {
    if (!timeUp || !failed || sending || retries >= MAX_RETRIES) return;
    const timer = window.setTimeout(() => {
      setRetries((n) => n + 1);
      void send();
    }, RETRY_MS);
    return () => window.clearTimeout(timer);
  }, [timeUp, failed, sending, retries, send]);

  // The browser says the connection is back: no reason to wait for the next try.
  useEffect(() => {
    if (!timeUp || !failed) return;
    const again = () => void send();
    window.addEventListener("online", again);
    return () => window.removeEventListener("online", again);
  }, [timeUp, failed, send]);

  const open = useCallback((index: number) => setSheet((s) => openQuestion(s, questions, index)), [questions]);

  const closePalette = useCallback(() => {
    setPaletteOpen(false);
    // Back to the button that opened the drawer. On a desktop that button is not shown and this does nothing.
    paletteButton.current?.focus();
  }, []);

  const openFromPalette = useCallback(
    (index: number) => {
      open(index);
      closePalette();
    },
    [open, closePalette],
  );

  const choose = useCallback((option: number) => setSheet((s) => (questions[s.current] ? setAnswer(s, questions[s.current].id, option) : s)), [questions]);

  /** The next question; after the last one the paper starts again at the first, as on the real console. */
  const onward = (s: Sheet, marked: boolean): Sheet => {
    const here = questions[s.current];
    if (!here) return s;
    return openQuestion(setMark(s, here.id, marked), questions, (s.current + 1) % questions.length);
  };

  const askSubmit = () => {
    backTo.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setPaletteOpen(false);
    setFailed(false);
    setConfirming(true);
  };

  const goBack = () => {
    setConfirming(false);
    setFailed(false);
    backTo.current?.focus();
  };

  const question = questions[sheet.current];
  if (!question) return <p className="p-6 font-exam text-[16px] text-[#111827]">This test has no questions.</p>;

  const answer = sheet.answers[question.id];
  const locked = !restored || sending || timeUp;
  // A test without sections is one unnamed group: it gets no tabs.
  const tabbed = groups.length > 1 || (groups[0]?.key ?? "") !== "";

  return (
    <div className="flex min-h-screen flex-col bg-white font-exam text-[#111827] supports-[min-height:100dvh]:min-h-[100dvh] lg:h-screen lg:min-h-0 lg:overflow-hidden">
      <header className="sticky top-0 z-30 lg:static">
        <div className="flex min-h-[56px] items-center gap-2.5 bg-rrb-bannerDark px-3 py-1.5 text-white lg:min-h-[60px] lg:gap-4 lg:px-6">
          <div className="order-1 shrink-0 lg:order-3">
            <Photo student={student} />
          </div>
          <div className="order-2 min-w-0 flex-1 lg:order-1">
            <h1 className="truncate text-[14px] font-bold leading-[1.6] lg:text-[18px]" lang={sheet.lang}>
              {pick(sheet.lang, test.titleEn, test.titleHi)}
            </h1>
            <p className="truncate text-[12px] leading-[1.5] text-white/85 lg:hidden">{student.name}</p>
          </div>
          <div className="order-3 lg:order-2">
            <ExamTimer clock={clock} secondsLeft={secondsLeft} onTimeUp={onTimeUp} />
          </div>
          <p className="order-4 hidden max-w-[220px] truncate text-[15px] font-semibold lg:block">{student.name}</p>
        </div>

        {/* A phone has no room for the palette beside the question: this row opens it as a drawer and says where the student is. */}
        <div className="flex items-center gap-2 border-b border-[#c9d0da] bg-[#eef2f7] px-3 py-1.5 lg:hidden">
          <button
            ref={paletteButton}
            type="button"
            onClick={() => setPaletteOpen(true)}
            aria-haspopup="dialog"
            aria-expanded={paletteOpen}
            aria-controls="cbt-palette"
            className={`${QUIET} flex items-center gap-2 border-rrb-banner text-rrb-bannerDark`}
          >
            <span className="tabular-nums">
              Q {sheet.current + 1} / {questions.length}
            </span>
            <GridIcon />
            <span>Palette</span>
          </button>
          <button type="button" onClick={askSubmit} disabled={locked} className={`${SUBMIT} ml-auto px-5`}>
            Submit
          </button>
        </div>
      </header>

      {tabbed && (
        <nav ref={tabStrip} aria-label="Sections" className="relative flex shrink-0 gap-2 overflow-x-auto border-b border-[#c9d0da] bg-[#eef2f7] px-3 py-1.5 lg:px-6">
          {groups.map((group) => {
            const here = group.key === question.section;
            return (
              <button
                key={group.key}
                type="button"
                onClick={() => open(group.indexes[0])}
                aria-current={here ? "true" : undefined}
                lang={sheet.lang}
                className={`min-h-[44px] shrink-0 whitespace-nowrap rounded-[4px] px-3 text-[13.5px] font-bold leading-[1.6] lg:min-h-[36px] ${FOCUS} ${
                  here ? "bg-rrb-banner text-white" : "border border-rrb-banner/60 bg-white text-rrb-bannerDark hover:bg-[#e8f1fb]"
                }`}
              >
                {sectionName(test.sections, group.key, sheet.lang)}
              </button>
            );
          })}
        </nav>
      )}

      <div className="flex flex-1 flex-col lg:min-h-0 lg:flex-row">
        <main className="flex min-w-0 flex-1 flex-col">
          <div className="flex shrink-0 items-center justify-between gap-3 border-b border-[#d3d9e1] px-3 py-1.5 lg:px-6 lg:py-2">
            <h2 className="text-[16px] font-bold leading-[1.4] lg:text-[17px]" aria-live="polite">
              Question No. {sheet.current + 1}
            </h2>
            <label className="flex items-center gap-2 text-[13.5px] font-semibold">
              View in:
              <select
                value={sheet.lang}
                disabled={!restored}
                onChange={(event) => {
                  const lang = event.target.value === "hi" ? "hi" : "en";
                  setSheet((s) => ({ ...s, lang }));
                }}
                className={`min-h-[44px] rounded-[4px] border border-[#8794a6] bg-white px-2 text-[14.5px] leading-[1.6] text-[#111827] lg:min-h-[36px] ${FOCUS}`}
              >
                <option value="en">English</option>
                <option value="hi" lang="hi">
                  हिन्दी
                </option>
              </select>
            </label>
          </div>

          <div ref={pane} className="flex-1 lg:min-h-0 lg:overflow-y-auto">
            <QuestionPane question={question} lang={sheet.lang} chosen={isOption(answer) ? answer : null} disabled={locked} onChoose={choose} />
          </div>

          {/* On a phone this bar stays at the bottom of the screen while the question scrolls, and sits under the last option at the end: it never hides one. */}
          <div className="sticky bottom-0 z-20 grid shrink-0 grid-cols-2 gap-2 border-t border-[#c9d0da] bg-[#eef2f7] p-2 pb-[max(8px,env(safe-area-inset-bottom))] lg:static lg:flex lg:items-center lg:px-6 lg:py-2.5">
            <button type="button" disabled={locked} onClick={() => setSheet((s) => onward(s, true))} className={QUIET}>
              Mark for Review &amp; Next
            </button>
            <button type="button" disabled={locked} onClick={() => setSheet((s) => setAnswer(s, question.id, null))} className={QUIET}>
              Clear Response
            </button>
            <button type="button" disabled={locked || sheet.current === 0} onClick={() => open(sheet.current - 1)} className={`${QUIET} lg:ml-auto`}>
              Previous
            </button>
            <button type="button" disabled={locked} onClick={() => setSheet((s) => onward(s, false))} className={`${PRIMARY} lg:min-w-[140px]`}>
              Save &amp; Next
            </button>
          </div>
        </main>

        {paletteOpen && <div className="fixed inset-0 z-40 bg-black/55 lg:hidden" onClick={closePalette} aria-hidden="true" />}
        <aside
          id="cbt-palette"
          aria-label="Question palette"
          role={paletteOpen ? "dialog" : undefined}
          aria-modal={paletteOpen ? "true" : undefined}
          onKeyDown={paletteOpen ? (event) => holdFocus(event, closePalette) : undefined}
          className={`${
            paletteOpen ? "fixed inset-y-0 right-0 z-50 flex w-[min(88vw,360px)] shadow-xl" : "hidden"
          } flex-col bg-[#f4f6f9] lg:static lg:z-auto lg:flex lg:w-[320px] lg:shrink-0 lg:border-l lg:border-[#c9d0da] lg:shadow-none`}
        >
          <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[#c9d0da] bg-white py-1.5 pl-3 pr-2 lg:hidden">
            <h2 className="text-[15px] font-bold">Question Palette</h2>
            <button ref={closeButton} type="button" onClick={closePalette} className={QUIET}>
              Close
            </button>
          </div>
          <div className="shrink-0 border-b border-[#c9d0da] px-3 py-3">
            <PaletteLegend tally={tally} />
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-3">
            <QuestionPalette groups={groups} questions={questions} sections={test.sections} sheet={sheet} onOpen={openFromPalette} />
          </div>
          <div className="shrink-0 border-t border-[#c9d0da] bg-white p-3 pb-[max(12px,env(safe-area-inset-bottom))]">
            <button type="button" onClick={askSubmit} disabled={locked} className={`${SUBMIT} w-full`}>
              Submit
            </button>
          </div>
        </aside>
      </div>

      {confirming && !timeUp && (
        <SubmitDialog groups={groups} questions={questions} sections={test.sections} sheet={sheet} sending={sending} failed={failed} onBack={goBack} onSubmit={() => void send()} />
      )}
      {timeUp && <TimeUpDialog sending={sending} failed={failed} retrying={retries < MAX_RETRIES} onSubmit={() => void send()} />}
    </div>
  );
}

export default CbtExam;

/** The student's photo as the console's small box shows it, or the first letter of the name without one. */
function Photo({ student }: { student: CbtStudent }) {
  const [broken, setBroken] = useState(false);
  const img = useRef<HTMLImageElement>(null);
  // A photo that failed before the page's script ran raised its error to nobody: look once.
  useEffect(() => {
    if (img.current?.complete && img.current.naturalWidth === 0) setBroken(true);
  }, []);

  const box = "h-[38px] w-[38px] shrink-0 rounded-[3px] border border-white/60 lg:h-[42px] lg:w-[42px]";
  if (student.photoUrl && !broken) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img ref={img} src={student.photoUrl} alt="" onError={() => setBroken(true)} className={`${box} bg-white object-cover`} />;
  }
  const initial = (Array.from(student.name.trim())[0] ?? "").toUpperCase();
  return (
    <span className={`${box} flex items-center justify-center bg-white/15 text-[18px] font-bold leading-none`} aria-hidden="true">
      {initial}
    </span>
  );
}

/** Nine small squares: the palette, drawn so it does not hang on a font having the glyph. */
function GridIcon() {
  const at = [1, 6.5, 12];
  return (
    <svg viewBox="0 0 16 16" className="h-[15px] w-[15px] shrink-0" fill="currentColor" aria-hidden="true">
      {at.flatMap((y) => at.map((x) => <rect key={`${x}-${y}`} x={x} y={y} width="3" height="3" rx="0.6" />))}
    </svg>
  );
}
