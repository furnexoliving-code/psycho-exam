"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { continueMock, type MockNext } from "@/app/mock/actions";
import { PhotoBox } from "@/components/wt/PhotoBox";
import { PortalBanner } from "@/components/wt/PortalBanner";
import { otherExam } from "@/lib/exam/others";
import { attemptStorageKey, type AttemptState } from "@/lib/wt/state";
import { generalInstructions } from "@/lib/hall/instructions";
import { HallDialog } from "./HallFrame";
import { HallGeneralInstructions } from "./HallGeneralInstructions";
import { HallBreakSummary, HallFinalSummary } from "./HallSummary";

/** "01:00": the break's clock, minutes and seconds. */
function mmss(totalSec: number): string {
  const s = Math.max(0, Math.floor(totalSec));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

/**
 * What follows a test sat inside a Full Mock of an exam other than ALP
 * (Station Master): the break with the Exam Summary, and after the last
 * test the final summary with `Next`, which opens the scorecard.
 *
 * Reached from the result page of the test just ended. It first hands the
 * answer sheet to the marking route, which puts the attempt on record (no
 * mark is shown here), then moves the mock on, which answers with the
 * summary. ALP's break (components/wt/MockBreak.tsx) is another file.
 *
 * `initial` is a break already running: the page was loaded again after
 * the mock had moved on, so nothing is sent and the clock shows what is
 * left of the same break.
 */
export function HallBreak({
  paperId,
  exam,
  current,
  candidate,
  storageOwner = "guest",
  initial = null,
}: {
  /** The address name of the paper just finished. */
  paperId: string;
  /** The exam of the mock ("asm"), for the banner's words. */
  exam: string;
  /** The number of the test just finished (101 to 105). */
  current: number;
  candidate: { name: string; photoUrl: string | null };
  storageOwner?: string;
  initial?: { next: Extract<MockNext, { next: "paper" }>; leftSec: number } | null;
}) {
  const router = useRouter();
  const spec = otherExam(exam);
  const [next, setNext] = useState<MockNext | null>(initial?.next ?? null);
  const [left, setLeft] = useState<number | null>(initial ? initial.leftSec : null);
  const [failed, setFailed] = useState(false);
  // The banner's Instructions button opens this exam's own general instructions, never ALP's.
  const [general, setGeneral] = useState(false);
  const generalText = generalInstructions(exam);

  // The sheet is handed in and the mock moved on once for this screen,
  // however often the effect is run: a second call would find the test
  // already finished and be told there is nothing to move.
  const sent = useRef(false);
  const shown = useRef(false);
  useEffect(() => {
    shown.current = true;
    if (initial || sent.current) {
      return () => {
        shown.current = false;
      };
    }
    sent.current = true;
    (async () => {
      const storageKey = attemptStorageKey(storageOwner, paperId);
      let attempt: AttemptState | null = null;
      try {
        const raw = window.localStorage.getItem(storageKey);
        if (raw) attempt = JSON.parse(raw) as AttemptState;
      } catch {
        attempt = null;
      }
      // The sheet is handed in once; a second visit asks only for what the server holds.
      const record = attempt?.submitted === true && attempt.recorded !== true;
      try {
        const response = await fetch("/api/watch-table/score", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ paperId, answers: attempt?.answers ?? {}, record }),
        });
        if (response.status === 401) {
          window.location.assign(`/login?next=${encodeURIComponent(window.location.pathname)}`);
          return;
        }
        // 403: nothing was handed in for this test (it was opened and never
        // reached the questions). The mock still moves on; the test counts
        // as taken with nothing answered.
        if (!response.ok && response.status !== 403) throw new Error(String(response.status));
        if (response.ok && record && attempt) {
          try {
            window.localStorage.setItem(storageKey, JSON.stringify({ ...attempt, recorded: true }));
          } catch {
            // The server refuses a second record for the same sitting anyway.
          }
        }
        const moved = await continueMock(paperId);
        if (!shown.current) return;
        if (moved.next === "none") {
          router.replace("/dashboard");
          return;
        }
        if (moved.next === "paper") setLeft(moved.gapSec);
        setNext(moved);
      } catch {
        if (shown.current) setFailed(true);
      }
    })();
    return () => {
      shown.current = false;
    };
  }, [paperId, storageOwner, router, initial]);

  // The break's clock. At 00:00 the next test opens by itself; a move inside
  // the app, so a browser in full screen stays in it.
  useEffect(() => {
    if (!next || next.next !== "paper" || left === null) return;
    if (left <= 0) {
      router.replace(next.url);
      return;
    }
    const t = setTimeout(() => setLeft((v) => (v === null ? v : v - 1)), 1000);
    return () => clearTimeout(t);
  }, [left, next, router]);

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-white font-exam">
      <PortalBanner tag={spec?.banner.tag} strip={spec?.banner.strip} notice={spec?.banner.notice} badge={spec?.banner.badge} showInstructions={false} onGeneral={() => setGeneral(true)} />
      {general && (
        <HallDialog label="Instructions" title="Instructions" note={null} onClose={() => setGeneral(false)}>
          {generalText ? <HallGeneralInstructions text={generalText} /> : <p className="px-5 py-6 text-[15px] text-[#333]">This exam has no general instructions.</p>}
        </HallDialog>
      )}

      <div className="flex items-start justify-end border-b border-[#dcdcdc] bg-[#f3f3f3] px-4 py-2">
        <div className="flex items-center gap-3 bg-white px-4 py-2">
          <PhotoBox photoUrl={candidate.photoUrl} />
          <div className="max-w-[180px] truncate text-[15px] font-semibold leading-tight text-gray-900">{candidate.name}</div>
        </div>
      </div>

      <div className="wt-scroll-host min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-6">
        {failed ? (
          <div className="mx-auto max-w-xl py-10 text-center">
            <p className="text-[14px] text-red-700">The mock could not be moved on. Check the connection and try again.</p>
            <button type="button" onClick={() => window.location.reload()} className="mt-4 rounded bg-[#2a7fc0] px-6 py-2 text-sm font-semibold text-white hover:bg-[#2470ab]">
              Try again
            </button>
          </div>
        ) : !next ? (
          <p className="py-10 text-center text-[14px] text-gray-600">Saving your answers…</p>
        ) : next.next === "paper" ? (
          <div className="mx-auto max-w-5xl">
            <div className="border-b border-[#dcdcdc] pb-2 text-center text-[15px] font-semibold text-[#222222]" role="timer">
              Break Time Left :<span className="tabular-nums">{mmss(left ?? 0)}</span>
            </div>
            <div className="mt-3 border border-[#c9c9c9]">
              <h1 className="bg-[#cfe3f5] px-3 py-1.5 text-[15px] font-bold text-[#222222]">Exam Summary</h1>
              <div className="p-3">
                <HallBreakSummary tests={next.summary} current={current} />
              </div>
            </div>
          </div>
        ) : next.next === "done" ? (
          <div className="mx-auto max-w-5xl">
            <div className="border border-[#c9c9c9]">
              <h1 className="bg-[#cfe3f5] px-3 py-1.5 text-[15px] font-bold text-[#222222]">Exam Summary</h1>
              <div className="p-3">
                <HallFinalSummary tests={next.summary} />
              </div>
            </div>
            <div className="mt-4 flex justify-center">
              <a href={next.url} className="rounded bg-[#2a7fc0] px-10 py-2.5 text-[14px] font-semibold text-white hover:bg-[#2470ab]">
                Next
              </a>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
