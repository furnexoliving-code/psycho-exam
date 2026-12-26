"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ConfirmBox } from "@/components/wt/ConfirmBox";
import { useExamChrome } from "@/components/wt/ExamChrome";
import { groupLabel, otherKind, otherTest } from "@/lib/exam/others";
import { memoryAt, memoryPartsShown, memoryTimes } from "@/lib/hall/memory";
import type { HallPaper, HallQuestion } from "@/lib/hall/paper";
import { shapeModule } from "@/lib/hall/shapes";
import { REACHED_KEY, groupOf } from "@/lib/hall/types";
import { useAttempt } from "@/lib/wt/state";
import type { OptionValue } from "@/lib/wt/types";
import { HallFrame, HallWaiting } from "./HallFrame";
import { HallMemoryScreen } from "./HallMemory";
import { paletteCounts } from "./HallPalette";
import { studyPicture } from "./shapes/MemoryReference";

/** How often the answer sheet goes up to the server while the questions are open. ALP's own number. */
const SAVE_EVERY_MS = 60000;
/** A press on Save this soon after the last sending rides the next one: the answer is already safe in the browser. */
const SAVE_GAP_MS = 20000;
/** How long the word "Saved" stays beside the button. */
const SAVED_SHOWN_MS = 2500;

/**
 * What an editor's preview changes: no sitting is open on the server, so
 * nothing is sent to it, and the end is the page's own to draw.
 */
export interface HallPreview {
  /** Where "Back to the paper" leads. */
  backHref: string;
  /** A line of the page's own for the bar, such as questions that could not be shown. */
  note?: string;
  /** "Run it again": the page starts this screen afresh. */
  onRestart: () => void;
  /** The sitting is over, by Submit or by the clock. The sheet is handed over; it went nowhere else. */
  onEnd: (answers: Record<string, OptionValue | null>) => void;
}

/**
 * A sitting of a paper of another exam (Station Master), on the screen of
 * its hall: the instruction screen with its own clock, then the test.
 *
 * Everything behind the screen is the machinery of the ALP papers, used as
 * it is: the attempt and its two clocks (useAttempt), the start call when
 * the questions open, the sheet sent to the server as it changes, and the
 * move to the result. That plumbing is copied from FigureExam so that the
 * two never part; only what is on screen differs.
 *
 * It takes the props the test page gives the ALP screens, and `preview`
 * for the editor's preview.
 */
export function HallExam({
  paper,
  candidateName = "Candidate",
  elapsedSec = null,
  questionElapsedSec = null,
  storageOwner = "guest",
  preview,
}: {
  paper: HallPaper;
  candidateName?: string;
  /** Given by the page as to every exam screen. The hall's own screen shows no roll number. */
  rollNo?: string;
  elapsedSec?: number | null;
  questionElapsedSec?: number | null;
  storageOwner?: string;
  preview?: HallPreview;
}) {
  const { state, dispatch, clearSaved } = useAttempt(paper, elapsedSec, questionElapsedSec, storageOwner);
  const [confirmStart, setConfirmStart] = useState(false);
  const [confirmSubmit, setConfirmSubmit] = useState(false);
  const [saved, setSaved] = useState(false);
  const { mockSummary, photoUrl, goToResult } = useExamChrome();
  const previewing = preview !== undefined;

  const kind = otherKind(paper.category);
  const test = otherTest(kind?.test);
  const paging = shapeModule(kind?.shape ?? "strip").paging;
  // The two switches of a practice paper. Inside a Full Mock neither
  // applies: the hall has no way on before the time and no way out before
  // the bell.
  const inMock = mockSummary !== null;
  const maySkip = !inMock && paper.kindSettings.practice?.skipInstructions === true;
  const maySubmit = !inMock && paper.kindSettings.practice?.submitEarly === true;

  // The pages: every question at once, or in the Spatial Scanning Test the
  // questions of one map at a time. `ends[p]` is how many questions have
  // been shown once page p is open.
  const pages = useMemo(() => pagesOf(paper.questions, paging), [paper.questions, paging]);
  const ends = useMemo(() => {
    let shown = 0;
    return pages.map((page) => (shown += page.length));
  }, [pages]);
  // Which page is open is read from the sheet's reserved entry, so a reload
  // lands on the same map and the server's copy knows how far the
  // candidate came.
  const reached = state.answers[REACHED_KEY];

  // The Memory Test: the clock, not a button, says which part is open and
  // which of its screens (the map to memorise, the questions, the interval
  // before the next part). It follows from the seconds of the test that
  // have gone by, so a reload lands on the same screen.
  const isMemory = kind?.shape === "memory";
  const times = useMemo(() => memoryTimes(paper.kindSettings), [paper.kindSettings]);
  const totalSec = paper.timeLimitMin * 60;
  // A preview may walk on without waiting: the seconds it has skipped.
  const [skippedSec, setSkippedSec] = useState(0);
  const moment = isMemory ? memoryAt(times, pages.length, totalSec, totalSec - state.remainingSec + skippedSec) : null;

  const page = moment ? moment.part : pageAt(ends, typeof reached === "number" ? reached : 0);
  const lastPage = page >= pages.length - 1;
  // How many questions the candidate has been shown: in the Memory Test, those of the parts whose questions have opened.
  const memoryShown = moment ? (ends[memoryPartsShown(moment) - 1] ?? 0) : 0;

  const finish = useCallback(() => {
    dispatch({ type: "submit" });
  }, [dispatch]);

  // Submitted, by the button or by the clock, means the result, at once.
  // In a preview there is no result on the server: the page draws its own
  // end from the sheet, and this browser forgets the run.
  const ended = useRef(false);
  useEffect(() => {
    if (state.submitted && state.startedAt !== 0) {
      if (preview) {
        if (ended.current) return;
        ended.current = true;
        clearSaved();
        preview.onEnd(state.answers);
        return;
      }
      // A full load on its own, a client-side move inside a Full Mock; see ExamChrome.
      goToResult(paper.id);
    }
  }, [state.submitted, state.startedAt, state.answers, paper.id, goToResult, preview, clearSaved]);

  // The sheet goes up to the server as it changes, so a browser that dies
  // mid-paper has lost nothing. The same as the ALP papers.
  const answersRef = useRef(state.answers);
  answersRef.current = state.answers;
  const sentRef = useRef<string>("");
  // When the sheet last went up, for the save button's own rule below.
  const sentAtRef = useRef(0);
  // The save button sends the sheet up at once; the effect below keeps the
  // sender current.
  const sendRef = useRef<(keepalive: boolean) => void>(() => undefined);
  const testing = onTestPhase(state);
  useEffect(() => {
    // A preview has no sitting to save into.
    if (!testing || previewing) return;
    const send = (keepalive: boolean) => {
      const answers = answersRef.current;
      const serialised = JSON.stringify(answers);
      if (serialised === sentRef.current) return;
      sentRef.current = serialised;
      sentAtRef.current = Date.now();
      void fetch("/api/watch-table/save", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ paperId: paper.id, answers }),
        keepalive,
      })
        .then(async (res) => {
          // A save the server could not take goes again on the next tick,
          // which only a cleared sentRef does. A save the server refused
          // is not sent again until the sheet changes. As in FigureExam.
          if (!res.ok) sentRef.current = "";
          else await res.json().catch(() => null);
        })
        .catch(() => {
          sentRef.current = "";
        });
    };
    sendRef.current = send;
    // Every minute while the questions are open, when the sheet has
    // changed, and at once when the tab is hidden: not after every answer.
    const timer = window.setInterval(() => send(false), SAVE_EVERY_MS);
    const onHide = () => {
      if (document.visibilityState === "hidden") send(true);
    };
    document.addEventListener("visibilitychange", onHide);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onHide);
    };
  }, [testing, paper.id, previewing]);

  // Tell the server the moment the questions open, once: that is where the
  // time on the paper is measured from.
  const announcedStart = useRef(false);
  useEffect(() => {
    if (previewing || !onTestPhase(state) || announcedStart.current) return;
    announcedStart.current = true;
    void fetch("/api/watch-table/start", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ paperId: paper.id, paperDbId: paper.dbId }),
      keepalive: true,
    }).catch(() => undefined);
  }, [state, paper.id, paper.dbId, previewing]);

  // The sheet's reserved entry: how many questions the candidate has been
  // shown. It is written the moment the questions open (the first page) and
  // again at every Save & Next, through the same action as an answer, so it
  // travels in the same sheet. The counts on screen never read it as an
  // answer: they are worked out from the paper's questions.
  useEffect(() => {
    if (!testing || isMemory || typeof reached === "number") return;
    dispatch({ type: "answer", questionId: REACHED_KEY, value: ends[0] ?? 0 });
  }, [testing, isMemory, reached, ends, dispatch]);

  // The Memory Test writes the same entry as its clock opens the questions
  // of each part: none while the first map is being memorised.
  useEffect(() => {
    if (!testing || !isMemory) return;
    if (typeof reached === "number" && reached >= memoryShown) return;
    dispatch({ type: "answer", questionId: REACHED_KEY, value: memoryShown });
  }, [testing, isMemory, reached, memoryShown, dispatch]);

  // A new map on screen: the sheet goes up at once, with the mark of how
  // far the candidate has come. (Declared after the sender's effect, so the
  // sender is in place when this runs.)
  const pageSent = useRef<number | null>(null);
  // In the Memory Test every screen the clock opens counts: the answers of a part go up the moment its questions close.
  const screenNow = moment ? moment.part * 3 + (moment.phase === "study" ? 0 : moment.phase === "answer" ? 1 : 2) : page;
  useEffect(() => {
    if (!testing) return;
    if (pageSent.current !== null && screenNow > pageSent.current) sendRef.current(false);
    pageSent.current = screenNow;
  }, [testing, screenNow]);

  const pick = useCallback(
    (question: HallQuestion, value: OptionValue | null) => {
      if (value === null) dispatch({ type: "clear", questionId: question.id });
      else dispatch({ type: "answer", questionId: question.id, value });
    },
    [dispatch],
  );

  // "Saved" shows after every press: each click is already kept in this
  // browser by the attempt itself, whenever the sheet travels.
  const savedTimer = useRef<number | null>(null);
  useEffect(
    () => () => {
      if (savedTimer.current !== null) window.clearTimeout(savedTimer.current);
    },
    [],
  );
  const save = () => {
    setSaved(true);
    if (savedTimer.current !== null) window.clearTimeout(savedTimer.current);
    savedTimer.current = window.setTimeout(() => setSaved(false), SAVED_SHOWN_MS);
    if (paging === "group" && !lastPage && !isMemory) {
      // Save & Next: the next map opens and there is no way back to this
      // one. The effect above sends the sheet once the new mark is in it.
      dispatch({ type: "answer", questionId: REACHED_KEY, value: ends[page + 1] });
      return;
    }
    // The page stays: a sheet sent a moment ago is not sent again for one
    // more click; it rides the next sending.
    if (Date.now() - sentAtRef.current < SAVE_GAP_MS) return;
    sendRef.current(false);
  };

  const top = preview ? (
    <HallPreviewBar label="Preview · nothing is saved" note={preview.note}>
      {state.phase === "instructions" ? (
        <button type="button" data-allow-mouse="true" disabled={state.startedAt === 0} onClick={() => dispatch({ type: "begin-test" })} className="underline">
          Skip this wait
        </button>
      ) : (
        <>
          {moment && !(moment.phase === "answer" && lastPage) && (
            <button type="button" data-allow-mouse="true" disabled={!testing} onClick={() => setSkippedSec((was) => was + moment.leftSec)} className="underline">
              Skip this screen
            </button>
          )}
          <button type="button" data-allow-mouse="true" disabled={!testing} onClick={finish} className="underline">
            End the test now
          </button>
        </>
      )}
      <button type="button" data-allow-mouse="true" onClick={preview.onRestart} className="underline">
        Run it again
      </button>
      <Link href={preview.backHref} className="underline">
        Back to the paper
      </Link>
    </HallPreviewBar>
  ) : undefined;

  if (state.phase !== "test") {
    return (
      <>
        <HallWaiting
          paper={paper}
          top={top}
          // From the second test of a Full Mock on, the hall's grey bar names the test.
          bar={inMock && test && test.order > 1 ? `Group Instructions: ${groupLabel(test)}` : undefined}
          candidateName={candidateName}
          photoUrl={photoUrl}
          remainingSec={state.instructionRemainingSec}
          onStartNow={maySkip ? () => setConfirmStart(true) : undefined}
        />
        <ConfirmBox
          open={confirmStart}
          title="Start the test now?"
          body="The instruction time that is left will be skipped."
          confirmLabel="Start now"
          cancelLabel="Keep reading"
          onConfirm={() => {
            setConfirmStart(false);
            dispatch({ type: "begin-test" });
          }}
          onCancel={() => setConfirmStart(false)}
        />
      </>
    );
  }

  // The Memory Test, while no question is on screen: the map to memorise, or the interval before the next part.
  if (moment && moment.phase !== "answer") {
    const part = moment.phase === "study" ? moment.part : moment.part + 1;
    return (
      <HallMemoryScreen
        paper={paper}
        top={top}
        candidateName={candidateName}
        photoUrl={photoUrl}
        remainingSec={moment.leftSec}
        part={part + 1}
        parts={pages.length}
        picture={moment.phase === "study" ? studyPicture(paper, groupOf(pages[moment.part]?.[0]?.stimulus) ?? undefined) : null}
        screen={moment.phase}
      />
    );
  }

  return (
    <>
      <HallFrame
        paper={paper}
        top={top}
        candidateName={candidateName}
        photoUrl={photoUrl}
        // A part of the Memory Test has a clock of its own; the last one ends with the paper's.
        remainingSec={moment && !lastPage ? moment.leftSec : state.remainingSec}
        questions={pages[page] ?? []}
        firstNumber={(page > 0 ? ends[page - 1] : 0) + 1}
        answers={state.answers}
        onPick={pick}
        counts={paletteCounts(paper.questions, state.answers, paging === "group" ? ends[page] : undefined)}
        saveLabel={paging === "group" && !isMemory ? "Save & Next" : "Save"}
        onSave={save}
        saved={saved}
        submitLive={maySubmit && testing}
        onSubmit={() => setConfirmSubmit(true)}
      />
      <ConfirmBox
        // Shut by itself once the clock has ended the test: a box left open must not submit anything.
        open={confirmSubmit && testing}
        title="Submit the test?"
        body="You cannot come back to it."
        confirmLabel="Submit"
        cancelLabel="Keep answering"
        onConfirm={() => {
          setConfirmSubmit(false);
          clearSaved();
          finish();
        }}
        onCancel={() => setConfirmSubmit(false)}
      />
    </>
  );
}

/**
 * The amber bar of an editor's preview: what the page is, and the page's
 * own links. It stands above the banner so the screen under it is the
 * student's own.
 */
export function HallPreviewBar({ label, note, children }: { label: string; note?: string; children: React.ReactNode }) {
  return (
    <div className="flex shrink-0 flex-wrap items-center gap-x-5 gap-y-0.5 bg-amber-400 px-3 py-1 font-exam text-[12px] font-bold text-amber-950">
      <span>{label}</span>
      {note && <span className="font-semibold">{note}</span>}
      <span className="ml-auto flex flex-wrap items-center gap-x-5 gap-y-0.5">{children}</span>
    </div>
  );
}

/** The paper cut into the pages the candidate is shown: all of it, or the questions of one map after another. */
function pagesOf(questions: readonly HallQuestion[], paging: "all" | "group"): HallQuestion[][] {
  if (paging !== "group") return [[...questions]];
  const pageOf = (question: HallQuestion) => groupOf(question.stimulus) ?? 0;
  const pages: HallQuestion[][] = [];
  for (const question of questions) {
    const open = pages[pages.length - 1];
    if (open && pageOf(open[0]) === pageOf(question)) open.push(question);
    else pages.push([question]);
  }
  return pages.length > 0 ? pages : [[]];
}

/** The page that is open when `reached` questions have been shown: the first one that ends there or later. */
function pageAt(ends: readonly number[], reached: number): number {
  const at = ends.findIndex((end) => end >= reached);
  return at === -1 ? Math.max(0, ends.length - 1) : at;
}

/** The test is on screen and the clock is running. */
function onTestPhase(state: { phase: string; submitted: boolean; startedAt: number }): boolean {
  return state.phase === "test" && !state.submitted && state.startedAt !== 0;
}
