"use client";

import Link from "next/link";
import { useCallback, useLayoutEffect, useMemo, useRef, useState } from "react";
import { HallExam, HallPreviewBar, type HallPreview } from "@/components/hall/HallExam";
import { HallRails, HallShell } from "@/components/hall/HallFrame";
import { HallReview } from "@/components/hall/HallReview";
import { ExamChromeProvider } from "@/components/wt/ExamChrome";
import { otherKind, otherTest } from "@/lib/exam/others";
import type { HallPaper } from "@/lib/hall/paper";
import { attemptStorageKey } from "@/lib/wt/state";
import type { OptionValue } from "@/lib/wt/types";
import { previewKeys } from "./actions";

type Sheet = Record<string, OptionValue | null>;
type Keys = Record<string, OptionValue | "">;

/**
 * Runs the editor's preview: the student's screen from the first second
 * of the instruction time to the end, then the result and the review,
 * all in this browser.
 *
 * The page comes without the keys, as a student's will. When a run is
 * over this screen asks the server for them, once, and the review is drawn
 * with what comes back. Nothing else goes to the server.
 */
export function PreviewRun({
  paper,
  slug,
  owner,
  candidateName,
  photoUrl,
  backHref,
  note,
}: {
  /** As a student's browser would get it: no key in it. */
  paper: HallPaper;
  /** The paper's address, which the keys are asked by at the end. */
  slug: string;
  /** Whose corner of the browser's store the run is kept in while it lasts. */
  owner: string;
  candidateName: string;
  photoUrl: string | null;
  backHref: string;
  note?: string;
}) {
  // Each run is a screen of its own: "Run it again" throws the old one away.
  const [run, setRun] = useState(0);
  const [sheet, setSheet] = useState<Sheet | null>(null);
  // The keys of the result: null until the server has given them, after the end of a run.
  const [keys, setKeys] = useState<Keys | null>(null);
  const [failed, setFailed] = useState(false);
  // Counts the askings, so that an answer which comes back after "Run it again" is thrown away.
  const asking = useRef(0);
  const storageKey = attemptStorageKey(owner, paper.id);
  // A test that is not marked has no key to ask for.
  const scored = otherTest(otherKind(paper.category)?.test)?.scored ?? true;

  const forget = useCallback(() => {
    try {
      window.localStorage.removeItem(storageKey);
    } catch {
      // Nothing to do.
    }
  }, [storageKey]);
  // A preview always starts from the beginning. The attempt keeps itself in
  // the browser's store and would pick up where the last run stopped, so the
  // store is emptied before the exam under this looks into it (a layout
  // effect runs before the effects of the screen it wraps).
  useLayoutEffect(forget, [forget, run]);

  const askKeys = useCallback(async () => {
    const mine = ++asking.current;
    setFailed(false);
    let got: Keys | null = null;
    try {
      got = await previewKeys(slug);
    } catch {
      got = null;
    }
    if (mine !== asking.current) return;
    if (got) setKeys(got);
    else setFailed(true);
  }, [slug]);

  const restart = useCallback(() => {
    forget();
    asking.current += 1;
    setSheet(null);
    setKeys(null);
    setFailed(false);
    setRun((n) => n + 1);
  }, [forget]);
  const end = useCallback(
    (answers: Sheet) => {
      setSheet(answers);
      if (scored) void askKeys();
      else setKeys({});
    },
    [scored, askKeys],
  );
  const preview: HallPreview = useMemo(() => ({ backHref, note, onRestart: restart, onEnd: end }), [backHref, note, restart, end]);

  if (sheet) return <PreviewResult paper={paper} keys={keys} failed={failed} onAskAgain={askKeys} sheet={sheet} backHref={backHref} onRestart={restart} />;
  return (
    <ExamChromeProvider battery={null} photoUrl={photoUrl}>
      <HallExam key={run} paper={paper} candidateName={candidateName} elapsedSec={null} questionElapsedSec={null} storageOwner={owner} preview={preview} />
    </ExamChromeProvider>
  );
}

/**
 * The end of a preview: the result and the review a student would get,
 * drawn from the paper this page already holds and the keys asked at the
 * end. No attempt is recorded.
 */
function PreviewResult({
  paper,
  keys,
  failed,
  onAskAgain,
  sheet,
  backHref,
  onRestart,
}: {
  paper: HallPaper;
  /** null while the server has not given them yet. */
  keys: Keys | null;
  /** True when the server did not give them. */
  failed: boolean;
  onAskAgain: () => void;
  sheet: Sheet;
  backHref: string;
  onRestart: () => void;
}) {
  const body = useRef<HTMLDivElement | null>(null);
  const test = otherTest(otherKind(paper.category)?.test);
  // Only the paper's own questions: the sheet also carries an entry that is no answer.
  const given = useMemo(() => {
    const out: Sheet = {};
    for (const question of paper.questions) out[question.id] = sheet[question.id] ?? null;
    return out;
  }, [paper.questions, sheet]);

  return (
    <HallShell
      paper={paper}
      top={
        <HallPreviewBar label="Preview of the result · nothing was saved">
          <button type="button" onClick={onRestart} className="underline">
            Run it again
          </button>
          <Link href={backHref} className="underline">
            Back to the paper
          </Link>
        </HallPreviewBar>
      }
    >
      <main className="relative min-h-0 flex-1 border-b border-[#cdcdcd]">
        <div ref={body} className="wt-scroll-host h-full pb-[14px] pr-[12px]">
          <div className="px-4 py-5 sm:px-6">
            <h1 className="text-[18px] font-bold text-[#1e2428]">{paper.displayName}</h1>
            {test && (
              <p className="mt-0.5 text-[14px] text-[#4a4a4a]">
                Test {test.order}: {test.title} / <span lang="hi">{test.hindi}</span>
              </p>
            )}
            <div className="mt-5">
              {keys ? (
                <HallReview paper={paper} given={given} keys={keys} />
              ) : failed ? (
                <div role="alert" className="max-w-xl rounded border border-[#f2bdb8] bg-[#fce8e6] px-4 py-3 text-[14px] text-[#a50e0e]">
                  <p className="font-semibold">The result could not be worked out, because the portal did not answer.</p>
                  <p className="mt-1">Your answers of this run are still here. Check the connection, then try again.</p>
                  <button type="button" onClick={onAskAgain} className="mt-3 rounded bg-[#a50e0e] px-4 py-1.5 text-[13px] font-semibold text-white hover:bg-[#8c0b0b]">
                    Try again
                  </button>
                </div>
              ) : (
                <p role="status" className="text-[14px] text-[#4a4a4a]">
                  Working out the result…
                </p>
              )}
            </div>
          </div>
        </div>
        <HallRails target={body} />
      </main>
    </HallShell>
  );
}
