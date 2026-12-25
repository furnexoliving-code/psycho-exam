"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { btn, btnPrimary } from "@/components/admin/series/ui";

/**
 * Marking a test's attempts again, in two presses: the first looks at
 * every attempt and says what would change, writing nothing; the second
 * writes it. Both walk the attempts a stretch at a time, so a test with
 * very many attempts shows how far the work has got and no step runs out
 * of time.
 *
 * The page hands over the step to call (a server action, with the test
 * it is for already fixed on the server): a CBT test and a practice paper
 * are marked by different rules, and walked the same way.
 */

/** The sentence for a check that found nothing to change. */
function nothingToDo(seen: number, skipped: number): string {
  const can = seen - skipped;
  if (can <= 0) return "no attempt here can be marked again.";
  const who = skipped > 0 ? `the ${n(can)} attempt${can === 1 ? "" : "s"} that can be marked again` : can === 1 ? "the one attempt" : `all ${n(can)} attempts`;
  return `${who} already ${can === 1 ? "has" : "have"} the marks this key gives.`;
}

/** What one step did, and where the next one starts. */
export interface RemarkStepResult {
  after: string | null;
  seen: number;
  changed: number;
  up: number;
  down: number;
  /** Attempts whose score stays and whose counts of right and wrong change. */
  level?: number;
  /** Attempts that cannot be marked again and keep the marks they had. */
  skipped?: number;
  done: boolean;
}

export type RemarkReply = { ok: true; step: RemarkStepResult } | { ok: false; message: string };

export type RemarkStepCall = (input: { after: string | null; apply: boolean; changedBefore: number }) => Promise<RemarkReply>;

type Phase = "idle" | "checking" | "checked" | "applying" | "applied" | "failed";

interface Totals {
  seen: number;
  changed: number;
  up: number;
  down: number;
  level: number;
  skipped: number;
}

const NONE: Totals = { seen: 0, changed: 0, up: 0, down: 0, level: 0, skipped: 0 };

function n(value: number): string {
  return value.toLocaleString("en-IN");
}

export function RemarkBox({
  step,
  finished,
  byWhat,
  skippedNote = "",
}: {
  /** One step of the walk. */
  step: RemarkStepCall;
  /** How many attempts there are to walk, for the progress line. */
  finished: number;
  /** What the attempts are marked by, as the question before writing says it: "the key students have now (version 2)". */
  byWhat: string;
  /** Why some attempts are left as they are, said after their number. */
  skippedNote?: string;
}) {
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>("idle");
  const [totals, setTotals] = useState<Totals>(NONE);
  const [fault, setFault] = useState("");
  // The page left while a walk was running: the walk stops asking for more.
  const here = useRef(true);
  useEffect(() => {
    here.current = true;
    return () => {
      here.current = false;
    };
  }, []);

  const walk = async (apply: boolean) => {
    setPhase(apply ? "applying" : "checking");
    setFault("");
    const sum: Totals = { ...NONE };
    setTotals(sum);
    let after: string | null = null;
    try {
      for (;;) {
        const reply = await step({ after, apply, changedBefore: sum.changed });
        if (!here.current) return;
        if (!reply.ok) {
          setFault(reply.message);
          setPhase("failed");
          return;
        }
        sum.seen += reply.step.seen;
        sum.changed += reply.step.changed;
        sum.up += reply.step.up;
        sum.down += reply.step.down;
        sum.level += reply.step.level ?? 0;
        sum.skipped += reply.step.skipped ?? 0;
        setTotals({ ...sum });
        after = reply.step.after;
        if (reply.step.done) break;
      }
    } catch {
      if (!here.current) return;
      setFault(apply ? "The connection was lost part of the way. Press the button again: attempts already marked again stay right, and the rest are done." : "The connection was lost. Press the button again.");
      setPhase("failed");
      return;
    }
    setPhase(apply ? "applied" : "checked");
    if (apply) router.refresh();
  };

  const busy = phase === "checking" || phase === "applying";
  const how = [totals.up > 0 ? `${n(totals.up)} score${totals.up === 1 ? "" : "s"} go up` : "", totals.down > 0 ? `${n(totals.down)} go down` : "", totals.level > 0 ? `${n(totals.level)} keep the score but count differently` : ""]
    .filter(Boolean)
    .join(", ");

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" disabled={busy || finished === 0} onClick={() => void walk(false)} className={phase === "checked" && totals.changed > 0 ? btn : btnPrimary}>
          {phase === "checking" ? "Checking…" : "🔎 Check what would change"}
        </button>
        {phase === "checked" && totals.changed > 0 && (
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              const ask = `Mark ${n(totals.changed)} attempt${totals.changed === 1 ? "" : "s"} again?\n\nTheir marks are worked out afresh from the answers the students gave, by ${byWhat}. ${how ? `${how[0].toUpperCase()}${how.slice(1)}. ` : ""}Ranks follow the new marks at once.`;
              if (window.confirm(ask)) void walk(true);
            }}
            className={btnPrimary}
          >
            ✅ Mark {n(totals.changed)} attempt{totals.changed === 1 ? "" : "s"} again
          </button>
        )}
        {finished === 0 && <span className="text-[12.5px] text-gray-500">No attempt has been handed in yet.</span>}
      </div>

      <div className="mt-2 min-h-[20px] text-[13px]" aria-live="polite">
        {busy && (
          <p className="font-semibold text-[#0d2a6b]">
            {phase === "applying" ? "Marking again" : "Checking"}: {n(totals.seen)} of {n(Math.max(finished, totals.seen))} attempts done… Keep this page open.
          </p>
        )}
        {phase === "checked" &&
          (totals.changed === 0 ? (
            <p className="font-semibold text-green-700">✓ Nothing to mark again: {nothingToDo(totals.seen, totals.skipped)}</p>
          ) : (
            <p className="font-semibold text-amber-900">
              {n(totals.changed)} of {n(totals.seen)} attempts would change{how ? `: ${how}` : ""}. Nothing has been written yet.
            </p>
          ))}
        {(phase === "checked" || phase === "applied") && totals.skipped > 0 && (
          <p className="mt-1 text-[12.5px] text-gray-600">
            {n(totals.skipped)} attempt{totals.skipped === 1 ? " is" : "s are"} left as {totals.skipped === 1 ? "it is" : "they are"}
            {skippedNote ? `: ${skippedNote}` : "."}
          </p>
        )}
        {phase === "applied" && (
          <p role="status" className="font-semibold text-green-700">
            ✓ {n(totals.changed)} attempt{totals.changed === 1 ? "" : "s"} marked again{how ? ` (${how.replace(/ go /g, " went ").replace(" keep ", " kept ")})` : ""}. Ranks follow the new marks from now.
          </p>
        )}
        {phase === "failed" && (
          <p role="alert" className="font-semibold text-red-700">
            ✕ {fault}
          </p>
        )}
      </div>
    </div>
  );
}
