"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "@/components/Link";
import type { CutOff, HistoryPoint, StandingWire } from "@/app/api/watch-table/score/route";
import { BTN_GO, BTN_LINE, CARD } from "@/components/student/ui";
import { PortalBanner } from "@/components/wt/PortalBanner";
import { AttemptHistory, CutOffBanner, ExpertComment, StandingCards, Stat, TScoreHero, TimeAnalysis } from "@/components/wt/ResultPanels";
import { otherExamOfKind, otherKind, otherTest } from "@/lib/exam/others";
import { generalInstructions } from "@/lib/hall/instructions";
import { isStimulus, type HallPaper, type HallQuestion } from "@/lib/hall/paper";
import type { KindSettings } from "@/lib/hall/types";
import { attemptStorageKey, type AttemptState } from "@/lib/wt/state";
import type { TScore } from "@/lib/wt/tscore";
import { resolveResultView, type OptionValue, type ResultView as ResultFlags } from "@/lib/wt/types";
import { secs, verdictOf } from "@/lib/wt/verdict";
import { HallDialog } from "./HallFrame";
import { HallGeneralInstructions } from "./HallGeneralInstructions";
import { HallReview, NOT_MARKED } from "./HallReview";

/** One question as the score route sends it back for the review. A test that is not marked sends no verdict and no key. */
interface WireQuestion {
  id: string;
  promptEn?: string;
  promptHi?: string;
  options?: OptionValue[];
  given: OptionValue | null;
  correct?: OptionValue;
  isCorrect?: boolean;
  topic?: string;
  image?: string;
  stimulus?: unknown;
}

interface Marked {
  unscored?: false;
  questions: WireQuestion[];
  score: { total: number; attempted: number; correct: number; wrong: number; accuracy: number };
  tScore: TScore | null;
  standing: StandingWire | null;
  cutOff: CutOff | null;
  expertComment: string | null;
  durationSec?: number | null;
  history?: HistoryPoint[];
  view?: ResultFlags;
}
interface Unmarked {
  unscored: true;
  questions: WireQuestion[];
  score: { total: number; attempted: number };
  durationSec?: number | null;
  view?: ResultFlags;
}

/**
 * The result and the review of a paper of another exam (Station Master).
 *
 * The page hands this screen no question and no key: only the paper's name
 * and its public settings. On the submit it posts what the candidate chose
 * to /api/watch-table/score, exactly as ALP's result screen does. The server
 * keeps that copy with the sitting and marks every later visit from it, so
 * the same result shows on a reload or on another device, and opening this
 * page before submitting shows nothing. The questions of the review come
 * back only inside that answer.
 *
 * The figures are drawn with the panels of ALP's result page, so a T-score
 * here looks and reads as it does everywhere on the portal.
 */
export function HallResult({
  paperId,
  displayName,
  category,
  kindSettings,
  allowedSec,
  candidate,
  reattempt = true,
  storageOwner = "guest",
}: {
  paperId: string;
  displayName: string;
  /** The paper's kind, one of the ids of lib/exam ("asm_attention"). */
  category: string;
  /** The paper's public settings: Table 1 of the Information Ordering Test is drawn from them. */
  kindSettings: KindSettings;
  /** The paper's own time limit, for the time panel. */
  allowedSec: number;
  candidate?: { name: string; photoUrl: string | null } | null;
  /** Whether the candidate may sit the paper again from here. */
  reattempt?: boolean;
  /** Whose attempt to look for in this browser. */
  storageOwner?: string;
}) {
  const kind = otherKind(category);
  const test = otherTest(kind?.test);
  const exam = otherExamOfKind(category);
  const [data, setData] = useState<Marked | Unmarked | null>(null);
  const [state, setState] = useState<"loading" | "missing" | "ready" | "error">("loading");
  const [takenSec, setTakenSec] = useState<number | null>(null);
  const [general, setGeneral] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const storageKey = attemptStorageKey(storageOwner, paperId);
      // The browser's copy of the attempt, if there is one. Without it the
      // server still holds the submission.
      let attempt: AttemptState | null = null;
      try {
        const raw = window.localStorage.getItem(storageKey);
        if (raw) attempt = JSON.parse(raw) as AttemptState;
      } catch {
        attempt = null;
      }
      const answers = attempt?.answers ?? {};
      // The submit that ends the attempt is sent once. A reload asks for
      // the result the server already holds.
      const record = attempt?.submitted === true && attempt.recorded !== true;
      // The browser's own estimate, until the server's measurement lands.
      setTakenSec(typeof attempt?.remainingSec === "number" ? Math.max(0, allowedSec - attempt.remainingSec) : null);

      try {
        const response = await fetch("/api/watch-table/score", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ paperId, answers, record }),
        });
        if (response.status === 401) {
          window.location.assign(`/login?next=${encodeURIComponent(window.location.pathname)}`);
          return;
        }
        if (response.status === 403) {
          if (!cancelled) setState("missing");
          return;
        }
        if (!response.ok) throw new Error(String(response.status));
        const got = (await response.json()) as Marked | Unmarked;
        if (cancelled) return;
        if (record && attempt) {
          try {
            window.localStorage.setItem(storageKey, JSON.stringify({ ...attempt, recorded: true }));
          } catch {
            // The server refuses a second record for the same sitting anyway.
          }
        }
        if (typeof got.durationSec === "number") setTakenSec(got.durationSec);
        setData(got);
        setState("ready");
      } catch {
        if (!cancelled) setState("error");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [paperId, allowedSec, storageOwner]);

  // The paper of the review, built from what the server sent back: every
  // question it can draw, in the order it was sat. No key is in it; the
  // keys go to the review beside it.
  const review = useMemo(() => {
    if (!data || !kind) return null;
    const questions: HallQuestion[] = [];
    const given: Record<string, OptionValue | null> = {};
    const keys: Record<string, OptionValue | ""> = {};
    const verdicts: Record<string, boolean> = {};
    for (const q of data.questions) {
      if (!isStimulus(q.stimulus, kind.shape)) continue;
      questions.push({
        id: q.id,
        tableIndex: 0,
        prompt: { en: q.promptEn ?? "", hi: q.promptHi ?? "" },
        options: q.options ?? [],
        answer: -1,
        working: { en: "", hi: "" },
        topic: q.topic ?? "",
        ...(q.image ? { image: q.image } : {}),
        stimulus: q.stimulus,
      });
      given[q.id] = q.given;
      if (q.correct !== undefined) keys[q.id] = q.correct;
      if (typeof q.isCorrect === "boolean") verdicts[q.id] = q.isCorrect;
    }
    if (questions.length === 0) return null;
    const paper: HallPaper = {
      id: paperId,
      kind: "hall",
      category,
      title: displayName,
      displayName,
      timeLimitMin: Math.round(allowedSec / 60),
      instructionTimeLimitMin: 0,
      instructions: [],
      example: { table: { label: "Example", cells: [] }, text: [] },
      tables: [],
      questions,
      kindSettings,
    };
    return { paper, given, keys, verdicts };
  }, [data, kind, paperId, category, displayName, allowedSec, kindSettings]);

  const banner = (
    <div className="no-print">
      <PortalBanner tag={exam?.banner.tag} strip={exam?.banner.strip} notice={exam?.banner.notice} badge={exam?.banner.badge} showInstructions={false} showQuestionPaper={false} onGeneral={() => setGeneral(true)} />
    </div>
  );
  // A paper sat on its own has no rest period: the general instructions without the points about the rest.
  const generalText = exam ? generalInstructions(exam.id, 0) : null;
  const generalDialog = general ? (
    <HallDialog label="Instructions" title="Instructions" note={null} onClose={() => setGeneral(false)}>
      {generalText ? <HallGeneralInstructions text={generalText} /> : <p className="px-5 py-6 text-[15px] text-[#333]">This exam has no general instructions.</p>}
    </HallDialog>
  ) : null;
  const testLine = test ? (
    <>
      Test {test.order}: {test.title} / <span lang="hi">{test.hindi}</span>
    </>
  ) : null;

  if (state !== "ready" || !data) {
    return (
      <div className="flex min-h-screen flex-col bg-brand-mist">
        {banner}
        <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-12 text-center font-brand text-brand-ink sm:px-5">
          {state === "loading" ? (
            <p role="status" className="py-8 text-center text-[14px] text-gray-500">
              {kind && test && !test.scored ? "Saving your answers…" : "Marking your paper…"}
            </p>
          ) : (
            <div className={`${CARD} px-5 py-10`}>
              <div aria-hidden="true" className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-mist text-[28px] ring-1 ring-brand-line">
                {state === "missing" ? "📝" : "⚠️"}
              </div>
              <h1 className="mt-4 text-xl font-extrabold text-brand-ink">{state === "missing" ? "Nothing submitted yet" : "Could not load your result"}</h1>
              <p className="mt-2 text-[14px] text-gray-600">
                {state === "missing" ? "You have not submitted this paper yet. Sit it and submit, and the result appears here." : "Something went wrong while the portal was working out the result. Your answers are safe. Try again."}
              </p>
              {state === "missing" ? (
                <Link href={`/test/${paperId}`} className={`${BTN_GO} mt-6`}>
                  Go to the test
                </Link>
              ) : (
                <button type="button" onClick={() => window.location.reload()} className={`${BTN_GO} mt-6`}>
                  Try again
                </button>
              )}
            </div>
          )}
        </main>
        {generalDialog}
      </div>
    );
  }

  const view = resolveResultView(data.view);
  const marked = data.unscored ? null : data;
  const history = marked?.history ?? [];
  const satAt = history.length > 0 ? history[history.length - 1].at : Date.now();
  const satOn = new Date(satAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
  const verdict = marked ? verdictOf(marked.cutOff, marked.tScore?.value ?? null, marked.score.correct) : null;

  return (
    <div className="viz flex min-h-screen flex-col bg-brand-mist">
      {banner}
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 font-brand text-brand-ink [--hairline:theme(colors.brand.line)] [--plane:theme(colors.brand.mist)] [--text-primary:theme(colors.brand.ink)] sm:px-5 sm:py-8">
        <header className="kc-hero flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-4 text-white shadow-lift sm:gap-4 sm:px-6 sm:py-5">
          <div className="flex min-w-0 items-center gap-3 sm:gap-4">
            {candidate?.photoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={candidate.photoUrl} alt="" className="h-14 w-14 shrink-0 rounded-full border-2 border-white/70 object-cover" draggable={false} />
            ) : (
              <span aria-hidden="true" className="text-[40px] leading-none">
                {marked ? "📊" : "📝"}
              </span>
            )}
            <div className="min-w-0">
              <h1 className="break-words text-[22px] font-extrabold leading-tight tracking-tight sm:text-[26px]">{candidate?.name ? candidate.name : "Your Result"}</h1>
              <p className="mt-0.5 text-[13px] text-white/85">
                {displayName}
                <span className="ml-2 whitespace-nowrap text-white/70">· {satOn}</span>
              </p>
              {testLine && <p className="mt-0.5 text-[12px] text-white/75">{testLine}</p>}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            {marked ? (
              <span className="rounded-full bg-white/15 px-4 py-1.5 text-[12px] font-semibold">
                <span aria-hidden="true">✨</span> {marked.score.correct} of {marked.score.total} correct
              </span>
            ) : (
              <span className="rounded-full bg-white/15 px-4 py-1.5 text-[12px] font-semibold">Not marked · {data.score.attempted} of {data.score.total} answered</span>
            )}
            {verdict && (
              <span className={`rounded-2xl px-4 py-1.5 text-[12px] font-bold ${verdict.ok ? "bg-emerald-100 text-emerald-900" : "bg-amber-100 text-amber-900"}`}>
                {verdict.ok ? "✅" : "📈"} {verdict.label} <span className="font-semibold">({verdict.note})</span>
              </span>
            )}
          </div>
        </header>

        <div className="no-print mt-3 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:gap-3">
          {reattempt && (
            <Link href={`/test/${paperId}`} className={`${BTN_GO} max-sm:px-3`}>
              <span aria-hidden="true">🔁</span> Re-attempt
            </Link>
          )}
          <Link href="/dashboard" className={`${BTN_LINE} max-sm:px-3 ${reattempt ? "" : "col-span-2"}`}>
            <span aria-hidden="true">🏠</span> Home
          </Link>
        </div>

        {marked ? (
          <>
            <div className={`mt-5 grid grid-cols-1 gap-4 ${marked.expertComment && view.expertComment ? "lg:grid-cols-2" : ""}`}>
              <TScoreHero tScore={marked.tScore} marks={marked.score.correct} total={marked.score.total} showFormula={view.tScoreFormula} showStats={view.tScoreStats} showTScore={view.tScore} />
              {view.expertComment && <ExpertComment comment={marked.expertComment} />}
            </div>
            <div className="mt-4">
              <CutOffBanner cutOff={marked.cutOff} />
            </div>
            <div className="mt-4 grid grid-cols-2 gap-2 max-sm:[&>*:last-child:nth-child(odd)]:col-span-2 sm:grid-cols-3 sm:gap-3 lg:grid-flow-col lg:auto-cols-fr lg:grid-cols-none">
              <Stat label="Score" value={String(marked.score.correct)} foot={`of ${marked.score.total}`} emoji="🏆" tone="amber" />
              <Stat label="Attempted" value={String(marked.score.attempted)} foot={`of ${marked.score.total}`} emoji="✍️" tone="blue" />
              <Stat label="Incorrect" value={String(marked.score.wrong)} emoji="❌" tone="red" />
              {view.accuracy && <Stat label="Accuracy" value={`${marked.score.accuracy.toFixed(0)}%`} foot="of attempted" emoji="🎯" tone="green" />}
              <StandingCards standing={marked.standing} showRank={view.rank} showPercentile={view.percentile} />
            </div>
            <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-flow-col lg:auto-cols-fr lg:grid-cols-none">
              {/* In the Memory Test the clock, not the candidate, moves the screens on: a pace to speed up to would mislead. */}
              {view.timeAnalysis && kind?.shape !== "memory" && <TimeAnalysis takenSec={takenSec} allowedSec={allowedSec} attempted={marked.score.attempted} total={marked.score.total} />}
              {view.attemptHistory && <AttemptHistory attempts={history} />}
            </div>
          </>
        ) : (
          <div className={`${CARD} mt-5 px-5 py-5`}>
            <p className="text-[16px] font-extrabold text-brand-ink">
              <span aria-hidden="true">✅</span> Your answers are saved.
              <span className="ml-2 font-bold" lang="hi">
                आपके उत्तर सुरक्षित हैं।
              </span>
            </p>
            <p className="mt-2 text-[14.5px] text-gray-700">{NOT_MARKED.en}</p>
            <p className="text-[14.5px] text-gray-700" lang="hi">
              {NOT_MARKED.hi}
            </p>
            <div className="mt-4 grid grid-cols-2 gap-2 sm:max-w-md sm:gap-3">
              <Stat label="Answered" value={String(data.score.attempted)} foot={`of ${data.score.total}`} emoji="✍️" tone="blue" />
              {takenSec !== null && view.timeAnalysis && <Stat label="Time taken" value={secs(takenSec)} emoji="⏱️" tone="grey" />}
            </div>
          </div>
        )}

        {view.review && review && (
          <div className="mt-8">
            <h2 className="flex items-center gap-2 text-[18px] font-bold text-brand-ink">
              <span aria-hidden="true" className="text-[22px] leading-none">
                🔍
              </span>
              Review
            </h2>
            <p className="mt-1 text-[13px] text-gray-600">
              {marked ? "Each question is shown as it was, with your answer and the right one." : "Each statement is shown as it was, with the choice you made."}
            </p>
            <div className={`${CARD} mt-3 overflow-x-auto px-3 py-4 font-exam sm:px-5`}>
              <HallReview paper={review.paper} given={review.given} keys={review.keys} verdicts={review.verdicts} counts={false} />
            </div>
          </div>
        )}
        <p className="mt-6 pb-1 text-[11px] text-gray-500">Kautilya Classes · Psycho Test Portal</p>
      </main>
      {generalDialog}
    </div>
  );
}
