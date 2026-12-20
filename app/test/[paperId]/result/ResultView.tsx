"use client";

import { MockBreak } from "@/components/wt/MockBreak";
import { ShareResult } from "@/components/ShareResult";
import { ReportQuestion } from "@/components/wt/ReportQuestion";

import { useEffect, useState } from "react";
import Link from "@/components/Link";
import { PortalBanner } from "@/components/wt/PortalBanner";
import type {
  CutOff,
  HistoryPoint,
  MarkedQuestion,
  StandingWire,
  TopicRow,
} from "@/app/api/watch-table/score/route";
import {
  AttemptHistory,
  Card,
  CutOffBanner,
  ExpertComment,
  OUTCOME,
  OutcomeTag,
  StandingCards,
  Stat,
  TScoreHero,
  TimeAnalysis,
  TopicBreakdown,
  type Outcome,
} from "@/components/wt/ResultPanels";
import { WatchTableDiagram } from "@/components/wt/WatchTableDiagram";
import { attemptStorageKey, type AttemptState } from "@/lib/wt/state";
import { resolveResultView, type ResultView as ResultFlags, type WatchTable } from "@/lib/wt/types";
import { formatTScore, type TScore } from "@/lib/wt/tscore";
import { mapOf, sheetOf } from "@/lib/wt/figure-sample";
import { ShareCard } from "@/components/ShareCard";
import { BTN_GO, BTN_LINE, CARD, CHIP, CHIP_ON } from "@/components/student/ui";
import { paceOf, secs, verdictOf } from "@/lib/wt/verdict";

interface Score {
  total: number;
  attempted: number;
  correct: number;
  wrong: number;
  accuracy: number;
}

type Filter = "all" | "correct" | "incorrect" | "unattempted";

const FILTERS: { id: Filter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "correct", label: "Correct" },
  { id: "incorrect", label: "Incorrect" },
  { id: "unattempted", label: "Unattempted" },
];

function groupOf(q: MarkedQuestion): Outcome {
  if (q.given === null) return "unattempted";
  return q.isCorrect ? "correct" : "incorrect";
}

/**
 * Result and review.
 *
 * The page is handed no answer key. On the submit it posts what the candidate
 * chose; the server keeps that copy with the sitting and every later visit is
 * marked from it, so this page shows the same result on a reload, on another
 * device, or after the browser's own copy is gone — and opening it before
 * submitting shows nothing.
 */

export function ResultView({
  paperId,
  displayName,
  allowedSec,
  table,
  imageUrl,
  imageWidthPct,
  kind = "directions",
  studyImages = [],
  partImages = [],
  questionsPerPart = 10,
  category,
  candidate,
  nav,
  reattempt = true,
  storageOwner = "guest",
  mock,
}: {
  paperId: string;
  displayName: string;
  /** The paper's own time limit, for the time panel. */
  allowedSec: number;
  /** The paper's diagram, shown beside the review. */
  table: WatchTable;
  imageUrl?: string;
  imageWidthPct?: number;
  /** A Perceptual Speed paper's review has no diagram beside it: each question carries its own picture. */
  kind?: "directions" | "figure";
  /** A Memory Test paper's study screens: each part's picture is shown again above its questions. */
  studyImages?: string[];
  /**
   * A paper in parts on the Following Directions engine (Letter Table Test
   * Type-II): the tables of the parts after the first; the first part's is
   * imageUrl. Each part's table is then shown above its questions, as it
   * was asked against, rather than one table beside them all.
   */
  partImages?: string[];
  questionsPerPart?: number;
  /** The paper's kind of test: a sheet test's review shows each pile, sheet or map once, above its questions. */
  category?: string | null;
  /** The student, named on the scorecard so a shared picture says whose it is. */
  candidate?: { name: string; photoUrl: string | null } | null;
  /** Where to go next: the next paper of this kind, and this kind's page under Practice. */
  nav?: { nextSlug: string | null; nextName: string | null; seriesHref: string; seriesName: string } | null;
  /** Whether the student may sit this paper again: off for a paper no longer open to students. */
  reattempt?: boolean;
  /** Whose attempt to look for in this browser. */
  storageOwner?: string;
  /** Set when this test was sat as part of a Full Mock: the mock moves on from here. */
  mock?: {
    name: string;
    step: number;
    total: number;
    gapSec: number;
    battery: number;
    candidate: string;
    rollNo: string;
    photoUrl: string | null;
  };
}) {
  // The Brick, Similarity and map tests: one picture asks a part's whole
  // group of questions, so the review draws it once, large, with the
  // group's rows beneath, as the test screen did, rather than a thumbnail
  // of it on every row.
  const noun = sheetOf(category)?.noun ?? mapOf(category)?.noun ?? null;
  const sheetNoun = noun ? noun[0].toUpperCase() + noun.slice(1) : null;
  // The tables of a paper in parts, the first part's first; empty for a
  // paper of one table, which sits beside the questions instead.
  const partTables: (string | undefined)[] = partImages.length > 0 ? [imageUrl, ...partImages] : [];
  const perPart = Math.max(1, Math.floor(questionsPerPart) || 1);
  const [marked, setMarked] = useState<MarkedQuestion[] | null>(null);
  const [score, setScore] = useState<Score | null>(null);
  const [tScore, setTScore] = useState<TScore | null>(null);
  const [topics, setTopics] = useState<TopicRow[]>([]);
  const [standing, setStanding] = useState<StandingWire | null>(null);
  const [cutOff, setCutOff] = useState<CutOff | null>(null);
  const [comment, setComment] = useState<string | null>(null);
  const [history, setHistory] = useState<HistoryPoint[]>([]);
  const [takenSec, setTakenSec] = useState<number | null>(null);
  const [filter, setFilter] = useState<Filter>("all");
  const [view, setView] = useState<Required<ResultFlags>>(resolveResultView());
  const [state, setState] = useState<"loading" | "missing" | "ready" | "error">("loading");

  useEffect(() => {
    let cancelled = false;

    (async () => {
      const storageKey = attemptStorageKey(storageOwner, paperId);

      // The browser's copy of the attempt, if there is one. Its absence is not
      // a missing result any more: the server holds the submission.
      let attempt: AttemptState | null = null;
      try {
        const raw = window.localStorage.getItem(storageKey);
        if (raw) attempt = JSON.parse(raw) as AttemptState;
      } catch {
        attempt = null;
      }

      const answers = attempt?.answers ?? {};
      // The submit that ends the attempt is sent once. A reload asks for the
      // result the server already holds rather than submitting again.
      const record = attempt?.submitted === true && attempt.recorded !== true;

      // The browser's own estimate, only until the server's measurement lands.
      const spent =
        typeof attempt?.remainingSec === "number"
          ? Math.max(0, allowedSec - attempt.remainingSec)
          : null;
      setTakenSec(spent);

      try {
        const response = await fetch("/api/watch-table/score", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ paperId, answers, record }),
        });

        if (response.status === 401) {
          // The session ended between the paper and its result.
          window.location.assign(
            `/login?next=${encodeURIComponent(window.location.pathname)}`,
          );
          return;
        }
        if (response.status === 403) {
          if (!cancelled) setState("missing");
          return;
        }
        if (!response.ok) throw new Error(String(response.status));

        const data = (await response.json()) as {
          questions: MarkedQuestion[];
          score: Score;
          tScore: TScore | null;
          topics: TopicRow[];
          standing: StandingWire | null;
          cutOff: CutOff | null;
          expertComment: string | null;
          durationSec?: number | null;
          history?: HistoryPoint[];
          view?: ResultFlags;
        };
        if (cancelled) return;

        if (record && attempt) {
          try {
            window.localStorage.setItem(
              storageKey,
              JSON.stringify({ ...attempt, recorded: true }),
            );
          } catch {
            // If storage is unavailable the server still refuses a second
            // record for the same sitting, so nothing is counted twice.
          }
        }

        setView(resolveResultView(data.view));
        // The server measured this sitting; its figure beats the browser's own
        // estimate.
        if (typeof data.durationSec === "number") setTakenSec(data.durationSec);
        setHistory(data.history ?? []);
        setMarked(data.questions);
        // The wrong ones first: on a paper of seventy questions that is
        // what a student opens the review for. All stays one tap away.
        if ((data.questions as MarkedQuestion[]).some((q) => groupOf(q) === "incorrect")) setFilter("incorrect");
        setScore(data.score);
        setTScore(data.tScore);
        setTopics(data.topics ?? []);
        setStanding(data.standing);
        setCutOff(data.cutOff);
        setComment(data.expertComment);
        setState("ready");
      } catch {
        if (!cancelled) setState("error");
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [paperId, allowedSec, storageOwner]);

  // When this sitting was recorded: the newest attempt on record, which the
  // server lists last; failing that, now.
  const satAt = history.length > 0 ? history[history.length - 1].at : Date.now();
  const satOn = new Date(satAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
  // The attempt before this one, for the "last time" line.
  const previous = history.length > 1 ? history[history.length - 2] : null;
  const verdict = score ? verdictOf(cutOff, tScore?.value ?? null, score.correct) : null;
  const band = tScore
    ? tScore.value >= 60
      ? "🌟 Well above average"
      : tScore.value >= 50
        ? "👍 Above average"
        : tScore.value >= 40
          ? "💪 A little below average"
          : "📚 Below average"
    : "";
  const paceNow = score && view.timeAnalysis ? paceOf(takenSec, allowedSec, score.attempted, score.total) : null;
  const cardPace =
    paceNow && paceNow.mine !== null && score
      ? {
          need: secs(paceNow.need),
          mine: secs(paceNow.mine),
          verdict:
            paceNow.reach !== null && paceNow.reach < score.total
              ? `At this pace the clock reaches ${paceNow.reach} of ${score.total}: speed up.`
              : `At this pace all ${score.total} fit inside the clock.`,
        }
      : null;
  // The line that goes with the picture, and on WhatsApp by itself.
  const shareText = score
    ? [
        `🎯 ${candidate?.name ? `${candidate.name} · ` : ""}${displayName}`,
        `${tScore && view.tScore ? `T-Score ${tScore.value.toFixed(1)} · ` : ""}Score ${score.correct}/${score.total} · Attempted ${score.attempted}${view.accuracy ? ` · Accuracy ${score.accuracy.toFixed(0)}%` : ""}`,
        verdict ? `${verdict.ok ? "✅" : "📈"} ${verdict.label} (${verdict.note})` : "",
        "",
        "RRB ALP Psycho Test की असली RDSO pattern में practice, T-Score तुरंत 👉 https://kautilyaonline.com",
        "Kautilya Classes · Railway Psycho Test Portal",
      ].filter((l, i) => l !== "" || i === 3).join("\n")
    : "";

  if (state === "missing" || state === "error") {
    return (
      <Shell>
        {/* The white card the other signed-in pages show when there is
            nothing to list; the picture over the heading is decoration. */}
        <div className={`${CARD} px-5 py-10`}>
          <div
            aria-hidden="true"
            className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-mist text-[28px] ring-1 ring-brand-line"
          >
            {state === "missing" ? "📝" : "⚠️"}
          </div>
          <h1 className="mt-4 text-xl font-extrabold text-brand-ink">
            {state === "missing" ? "Nothing submitted yet" : "Could not load your result"}
          </h1>
          <p className="mt-2 text-[14px] text-gray-600">
            {state === "missing"
              ? "You have not submitted this paper yet. Sit it and submit, and the result appears here."
              : "Something went wrong while marking the paper. Try again."}
          </p>
          {state === "missing" ? (
            <Link href={`/test/${paperId}`} className={`${BTN_GO} mt-6`}>
              Go to the test
            </Link>
          ) : (
            // A retry, not a route back into the paper: the answers are still
            // here and the server still holds the sitting, so asking again is
            // all it takes.
            <button type="button" onClick={() => window.location.reload()} className={`${BTN_GO} mt-6`}>
              Try again
            </button>
          )}
        </div>
      </Shell>
    );
  }

  // Question numbers stay the paper's own, so filtering never renumbers a
  // question out from under the candidate.
  const numbered = (marked ?? []).map((q, i) => ({ q, i }));
  const visible =
    filter === "all" ? numbered : numbered.filter(({ q }) => groupOf(q) === filter);

  const counts: Record<Filter, number> = {
    all: numbered.length,
    correct: numbered.filter(({ q }) => groupOf(q) === "correct").length,
    incorrect: numbered.filter(({ q }) => groupOf(q) === "incorrect").length,
    unattempted: numbered.filter(({ q }) => groupOf(q) === "unattempted").length,
  };

  if (state === "loading" || !marked || !score) {
    return (
      <Shell>
        <p className="py-8 text-center text-[14px] text-gray-500">Marking your paper…</p>
      </Shell>
    );
  }

  // Inside a mock the marks wait for the scorecard; this screen is the gap
  // before the next test, and it opens that test by itself.
  if (mock) {
    return <MockBreak paperId={paperId} mock={mock} />;
  }

  return (
    <div className="viz flex min-h-screen flex-col bg-brand-mist">
      <div className="no-print">
        <PortalBanner showInstructions={false} showQuestionPaper={false} />
      </div>

      {/* Under the hall's banner, which keeps its own look, the content
          takes the typeface and the palette of the other signed-in pages.
          Three of the analysis colours are pointed at the brand's tokens
          here, one level below the element that carries "viz": on that
          element itself the rule in globals.css would win. The colours of
          the charts' marks are left as they were. */}
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 font-brand text-brand-ink [--hairline:theme(colors.brand.line)] [--plane:theme(colors.brand.mist)] [--text-primary:theme(colors.brand.ink)] sm:px-5 sm:py-8">
        <ShareCard
          id="share-card"
          name={candidate?.name ?? ""}
          paper={displayName}
          date={satOn}
          tScore={view.tScore && tScore ? tScore.value : null}
          band={view.tScore ? band : ""}
          marks={score.correct}
          total={score.total}
          attempted={score.attempted}
          accuracy={view.accuracy ? score.accuracy : null}
          percentile={view.percentile && standing?.percentile !== undefined ? standing.percentile : null}
          verdict={verdict}
          previous={previous ? previous.marks : null}
          pace={cardPace}
        />
        <div id="result-capture" className="rounded-2xl" style={{ background: "var(--plane)" }}>
        {/* The head wears the navy of the signed-in pages' band. On a phone
            it is set tighter, so the first numbers come sooner. */}
        <header className="kc-hero flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-4 text-white shadow-lift sm:gap-4 sm:px-6 sm:py-5">
          <div className="flex min-w-0 items-center gap-3 sm:gap-4">
            {candidate?.photoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={candidate.photoUrl} alt="" className="h-14 w-14 shrink-0 rounded-full border-2 border-white/70 object-cover" draggable={false} />
            ) : (
              <span aria-hidden="true" className="text-[40px] leading-none">📊</span>
            )}
            <div className="min-w-0">
              <h1 className="break-words text-[22px] font-extrabold leading-tight tracking-tight sm:text-[26px]">
                {candidate?.name ? candidate.name : "Your Result"}
              </h1>
              <p className="mt-0.5 text-[13px] text-white/85">
                {displayName}
                {/* The dot and the date stay together when the line breaks. */}
                {candidate?.name && <span className="ml-2 whitespace-nowrap text-white/70">· {satOn}</span>}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            <span className="rounded-full bg-white/15 px-4 py-1.5 text-[12px] font-semibold">
              <span aria-hidden="true">✨</span> {score.correct} of {score.total} correct
            </span>
            {verdict && (
              // One word on the result against the bar: the institute's own
              // cut-off when set, else the hall's T-score of 42. A pill on
              // one line; when the longer note wraps on a phone the corners
              // stay a card's rather than a half circle the text runs into.
              <span
                className="rounded-2xl px-4 py-1.5 text-[12px] font-bold"
                style={{ background: verdict.ok ? "#d1fae5" : "#fee2e2", color: verdict.ok ? "#047857" : "#b91c1c" }}
                title={verdict.note}
              >
                {verdict.ok ? "✓ " : "▲ "}{verdict.label} · {verdict.note}
              </span>
            )}
            {previous && (
              <span className="rounded-2xl bg-white/15 px-4 py-1.5 text-[12px] font-semibold" title="Your last attempt of this paper">
                Last time {previous.marks}/{previous.total} → now {score.correct}/{score.total}{" "}
                <strong style={{ color: score.correct > previous.marks ? "#a7f3d0" : score.correct < previous.marks ? "#fecaca" : "#ffffff" }}>
                  ({score.correct > previous.marks ? "+" : ""}{score.correct - previous.marks})
                </strong>
              </span>
            )}
            <ShareResult targetId="share-card" fileName={`${displayName} - result`.replace(/[^\w\- ]+/g, "").trim() || "result"} title={`${displayName} result`} text={shareText} />
          </div>
        </header>

        {/* The way on, right under the scorecard rather than below a long
            review; left out of the shared picture and the print. On a
            phone the buttons sit on a grid of two, each tall enough for a
            thumb, instead of three ragged rows, with less side padding so
            a half-width button keeps its words on one line; the one warm
            button is the step that leads on. */}
        <div className="no-capture no-print mt-3 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:gap-3">
          {nav?.nextSlug ? (
            // The next paper of this kind first: the way a student keeps
            // going. Sitting this one again is the second button.
            <Link href={`/test/${nav.nextSlug}`} className={`${BTN_GO} max-sm:px-3`} title={nav.nextName ?? undefined}>
              <span aria-hidden="true">▶</span> Next paper
            </Link>
          ) : null}
          {reattempt && (
            <Link href={`/test/${paperId}`} className={nav?.nextSlug ? `${BTN_LINE} max-sm:px-3` : `${BTN_GO} col-span-2`}>
              <span aria-hidden="true">🔁</span> Re-attempt
            </Link>
          )}
          {nav && (
            <Link href={nav.seriesHref} className={`${BTN_LINE} col-span-2 text-center`}>
              <span aria-hidden="true">📄</span> All {nav.seriesName} papers
            </Link>
          )}
          <Link href="/practice" className={`${BTN_LINE} max-sm:px-3`}>
            <span aria-hidden="true">📚</span> Practice
          </Link>
          {/* The candidate's own page, not the public front door — after a
              test, "home" means where their tests and results are. */}
          <Link href="/dashboard" className={`${BTN_LINE} max-sm:px-3`}>
            <span aria-hidden="true">🏠</span> Home
          </Link>
        </div>

        {/* The hero figure, with the expert's word beside it when there is one. */}
        <div className={`mt-5 grid grid-cols-1 gap-4 ${comment && view.expertComment ? "lg:grid-cols-2" : ""}`}>
          <TScoreHero
            tScore={tScore}
            marks={score.correct}
            total={score.total}
            showFormula={view.tScoreFormula}
            showStats={view.tScoreStats}
            showTScore={view.tScore}
          />
          {view.expertComment && <ExpertComment comment={comment} />}
        </div>

        <div className="mt-4">
          <CutOffBanner cutOff={cutOff} />
        </div>

        {/* Two tiles across on a phone, where one a row made a long column
            of short numbers, and a last tile left alone takes its whole
            row; three across on a tablet; on a wide screen however many
            tiles the paper shows share one row, so five leave no hole
            where a sixth would be. */}
        <div className="mt-4 grid grid-cols-2 gap-2 max-sm:[&>*:last-child:nth-child(odd)]:col-span-2 sm:grid-cols-3 sm:gap-3 lg:grid-flow-col lg:auto-cols-fr lg:grid-cols-none">
          {tScore && (
            <Stat label="Score" value={String(score.correct)} foot={`of ${score.total}`} emoji="🏆" tone="amber" />
          )}
          <Stat label="Attempted" value={String(score.attempted)} foot={`of ${score.total}`} emoji="✍️" tone="blue" />
          <Stat label="Incorrect" value={String(score.wrong)} emoji="❌" tone="red" />
          {view.accuracy && (
            <Stat label="Accuracy" value={`${score.accuracy.toFixed(0)}%`} foot="of attempted" emoji="🎯" tone="green" />
          )}
          <StandingCards standing={standing} showRank={view.rank} showPercentile={view.percentile} />
        </div>
        <p className="mt-2 pb-1 text-[11px] text-gray-500">Kautilya Classes · Psycho Test Portal · as per RDSO pattern</p>
        </div>

        <div className="mt-4 space-y-4">
          {view.topicBreakdown && <TopicBreakdown topics={topics} />}
          {/* One column on a phone, sized to the screen: left to size
              itself, the column grew to the attempts table and pushed the
              page sideways. On a wide screen the cards share the row, and
              a card with no neighbour takes it whole. */}
          <div className="grid grid-cols-1 gap-4 lg:grid-flow-col lg:auto-cols-fr lg:grid-cols-none">
            {view.timeAnalysis && (
              <TimeAnalysis
                takenSec={takenSec}
                allowedSec={allowedSec}
                attempted={score.attempted}
                total={score.total}
              />
            )}
            {view.attemptHistory && <AttemptHistory attempts={history} />}
          </div>
        </div>

        {view.review && (
        <div className="mt-8">
          <h2
            className="flex items-center gap-2 text-[18px] font-bold"
            style={{ color: "var(--text-primary)" }}
          >
            <span aria-hidden="true" className="text-[22px] leading-none">🔍</span>
            Review
          </h2>
          <p className="mt-1 text-[13px]" style={{ color: "var(--text-secondary)" }}>
            {kind === "figure"
              ? "Each question is shown as it was, with your answer and the correct one."
              : partTables.length > 0
                ? "Each part's table stays beside the questions, and every question names its part, so each one can be worked through again against the table it was asked on."
                : "The diagram stays beside the questions, so each one can be worked through again against it."}
            {filter === "incorrect" && counts.incorrect > 0 && (
              <span className="ml-1 font-semibold" style={{ color: "var(--text-primary)" }}>
                Showing the {counts.incorrect} you got wrong; tap All for every question.
                <span className="ml-1 font-normal" lang="hi">गलत वाले दिख रहे हैं; सभी के लिए All दबाएँ।</span>
              </span>
            )}
          </p>

          <div className="mt-3 flex flex-wrap gap-2">
            {FILTERS.map((f) => {
              const active = filter === f.id;
              const mark = f.id === "all" ? null : OUTCOME[f.id];
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setFilter(f.id)}
                  aria-pressed={active}
                  // The shared chip, made a thumb's height on a phone.
                  className={`${active ? CHIP_ON : CHIP} max-sm:min-h-[44px]`}
                >
                  {mark && (
                    <span
                      aria-hidden="true"
                      className="flex h-[16px] w-[16px] items-center justify-center rounded-full text-[10px] text-white"
                      style={{ background: mark.color }}
                    >
                      {mark.glyph}
                    </span>
                  )}
                  {f.label}
                  <span
                    className="tabular-nums"
                    style={{ color: active ? "rgba(255,255,255,0.7)" : "var(--text-muted)" }}
                  >
                    {counts[f.id]}
                  </span>
                </button>
              );
            })}
          </div>

          {visible.length === 0 && (
            <Card className="mt-4">
              <p className="text-center text-[13px]" style={{ color: "var(--text-muted)" }}>
                Nothing in this group.
              </p>
            </Card>
          )}

          <div className="mt-4 flex flex-col gap-5 lg:flex-row lg:items-start">
            {/* Left half — the diagram. Sticky rather than repeated per question:
                one paper has one diagram, and scrolling must not lose sight of it.
                A paper in parts keeps every part's table here, each labelled with
                its questions, and each question names its part. A picture paper
                has none: each question shows its own. */}
            {kind !== "figure" && (
            <aside className="lg:sticky lg:top-4 lg:w-1/2 lg:shrink-0">
              <Card>
                {/* Capped and scrollable: a tall diagram must not push the
                    questions off the screen it is meant to sit beside. */}
                <div className={`max-h-[80vh] overflow-auto ${partTables.length > 0 ? "space-y-4" : "flex justify-center"}`}>
                  {partTables.length > 0 ? (
                    // A part the paper's questions never reached (a short
                    // draft) is left out, as the test left it out.
                    partTables.map((tableImage, p) => (p === 0 || p * perPart < numbered.length) && (
                      <div key={p}>
                        <p className="mb-1 text-[12px] font-semibold" style={{ color: "var(--text-secondary)" }}>
                          Part {p + 1} · Questions {p * perPart + 1}–{p === partTables.length - 1 ? numbered.length : Math.min((p + 1) * perPart, numbered.length)} / <span lang="hi">भाग {p + 1} की तालिका</span>
                        </p>
                        <div className="flex justify-center">
                          {tableImage ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={tableImage}
                              alt={`Table of part ${p + 1}`}
                              className="h-auto max-h-[36vh] w-auto max-w-full"
                              draggable={false}
                            />
                          ) : (
                            <WatchTableDiagram table={table} />
                          )}
                        </div>
                      </div>
                    ))
                  ) : imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={imageUrl}
                      alt="Watch table diagram"
                      className="h-auto max-w-full"
                      style={{ width: `${imageWidthPct ?? 100}%` }}
                    />
                  ) : (
                    <WatchTableDiagram table={table} />
                  )}
                </div>
              </Card>
            </aside>
            )}

            <ol className="min-w-0 flex-1 space-y-3">
            {visible.map(({ q, i }, vi) => {
              const outcome = groupOf(q);
              // On a Memory Test paper, each part's study screen sits above
              // its questions, as it did in the test — the review then shows
              // what was to be remembered next to what was answered.
              // On a paper in parts the last table takes every question past
              // it, as the test did (lib/wt/db.ts toPaper), so the review
              // never names a part the test did not have.
              const partOf = (at: number) => {
                const n = Math.floor(at / perPart);
                return partTables.length > 0 ? Math.min(n, partTables.length - 1) : n;
              };
              const partNo = partOf(i);
              const previous = vi > 0 ? partOf(visible[vi - 1].i) : -1;
              const study = studyImages.length > 0 && partNo !== previous ? studyImages[partNo] : undefined;
              const sheet = sheetNoun && q.image && partNo !== previous ? q.image : undefined;
              return (
                <li
                  key={q.id}
                  data-outcome={outcome}
                  className="rounded-xl p-4 shadow-soft"
                  style={{
                    background: "var(--surface-1)",
                    border: "1px solid var(--hairline)",
                    borderLeft: `4px solid ${OUTCOME[outcome].color}`,
                  }}
                >
                  {(study || sheet) && (
                    <div
                      className="-mx-4 -mt-4 mb-4 rounded-t-xl px-4 py-3"
                      style={{ background: "var(--plane)", borderBottom: "1px solid var(--hairline)" }}
                    >
                      {study && (
                        <>
                          <p className="text-[12px] font-semibold" style={{ color: "var(--text-secondary)" }}>
                            Study Screen Part {partNo + 1} / <span lang="hi">अध्ययन स्क्रीन भाग -{partNo + 1}</span>
                          </p>
                          <div className="mt-2 inline-block border border-[#555] bg-white p-3">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={study}
                              alt={`Study screen for part ${partNo + 1}`}
                              className="h-auto max-h-[50vh] max-w-full"
                              draggable={false}
                            />
                          </div>
                          <p className="mt-3 text-[12px] font-semibold" style={{ color: "var(--text-secondary)" }}>
                            Test Screen Part {partNo + 1} / <span lang="hi">परीक्षण स्क्रीन भाग -{partNo + 1}</span>
                          </p>
                        </>
                      )}
                      {sheet && (
                        <>
                          {!study && (
                            <p className="text-[12px] font-semibold" style={{ color: "var(--text-secondary)" }}>
                              {sheetNoun} {partNo + 1} · Questions {partNo * perPart + 1}–{Math.min((partNo + 1) * perPart, numbered.length)}
                            </p>
                          )}
                          <div className="mt-2 inline-block border border-[#555] bg-white p-3">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={sheet}
                              alt={`${sheetNoun} ${partNo + 1}`}
                              className="h-auto max-h-[70vh] max-w-full"
                              style={{ minHeight: 240 }}
                              draggable={false}
                            />
                          </div>
                        </>
                      )}
                    </div>
                  )}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[12px] font-semibold" style={{ color: "var(--text-muted)" }}>
                      Q. {i + 1}
                      {partTables.length > 0 && (
                        <span className="ml-2 rounded px-1.5 py-0.5 text-[11px]" style={{ background: "var(--plane)", color: "var(--text-secondary)" }}>
                          Part {partNo + 1} · <span lang="hi">भाग {partNo + 1}</span>
                        </span>
                      )}
                      {q.promptImage ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={q.promptImage} alt="" className="ml-2 inline-block h-12 w-auto align-middle" draggable={false} />
                      ) : sheetNoun && q.promptEn ? (
                        <span className="ml-2 text-[15px] font-bold" style={{ color: "var(--text-primary)" }}>{q.promptEn}</span>
                      ) : null}
                    </span>
                    <OutcomeTag outcome={outcome} />
                  </div>

                  {q.image && !sheetNoun && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={q.image}
                      alt=""
                      className="mt-2 h-[72px] w-auto max-w-full"
                      draggable={false}
                    />
                  )}
                  {q.optionImages && q.optionImages.length > 0 && (
                    // The options as the candidate saw them, with their own
                    // choice and (when the key is shown) the right one marked.
                    <div className="mt-2 flex flex-wrap items-end gap-x-4 gap-y-2">
                      {q.options.map((option, oi) => {
                        const mine = q.given === option;
                        const right = view.correctAnswers && q.correct === option;
                        const ring = right
                          ? "var(--good)"
                          : mine
                            ? "var(--critical)"
                            : "transparent";
                        return (
                          <span key={String(option)} className="flex flex-col items-center gap-1 text-[12px]">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={q.optionImages![oi]}
                              alt={`Option ${String(option)}`}
                              className="h-[64px] w-auto rounded"
                              style={{ outline: `3px solid ${ring}`, outlineOffset: 2 }}
                              draggable={false}
                            />
                            <span style={{ color: "var(--text-secondary)" }}>
                              {String(option)}
                              {mine && <span className="ml-1 font-semibold" style={{ color: right ? "var(--good)" : "var(--critical)" }}>{right ? "✓ you" : "✕ you"}</span>}
                              {right && !mine && <span className="ml-1 font-semibold" style={{ color: "var(--good)" }}>✓</span>}
                            </span>
                          </span>
                        );
                      })}
                    </div>
                  )}
                  {q.promptEn && !sheetNoun && !q.promptImage && (
                  <p className="mt-1.5 text-[15px]" style={{ color: "var(--text-primary)" }}>
                    {q.promptEn}
                  </p>
                  )}
                  {q.promptHi && (
                    <p className="text-[15px]" style={{ color: "var(--text-secondary)" }} lang="hi">
                      {q.promptHi}
                    </p>
                  )}

                  <p className="mt-2 flex flex-wrap gap-x-6 text-[13px]">
                    <span style={{ color: "var(--text-secondary)" }}>
                      Your answer:{" "}
                      <strong style={{ color: "var(--text-primary)" }}>
                        {q.given ?? "not attempted"}
                      </strong>
                    </span>
                    {view.correctAnswers && (
                      <span style={{ color: "var(--text-secondary)" }}>
                        Correct:{" "}
                        <strong style={{ color: "var(--text-primary)" }}>{q.correct}</strong>
                      </span>
                    )}
                    {q.topic && (
                      <span
                        className="rounded px-2 py-0.5 text-[11px]"
                        style={{ background: "var(--plane)", color: "var(--text-secondary)" }}
                      >
                        {q.topic}
                      </span>
                    )}
                  </p>

                  {storageOwner !== "guest" && <ReportQuestion paperSlug={paperId} questionId={q.id} />}
                </li>
              );
            })}
            </ol>
          </div>
        </div>
        )}

      </main>
    </div>
  );
}

/**
 * The gap between two tests of a Full Mock. The mock is moved on as soon
 * as this test's attempt is on record, then the next test opens when the
 * gap runs out — with no way back, as in the hall.
 */
function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-brand-mist">
      <PortalBanner showInstructions={false} showQuestionPaper={false} />
      <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-12 text-center font-brand text-brand-ink sm:px-5">
        {children}
      </main>
    </div>
  );
}
