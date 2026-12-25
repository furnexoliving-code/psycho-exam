"use client";

import { useState } from "react";
import { checkHallPaper, type HallCheck } from "../../hall-actions";
import { amberBox, plain, primary } from "./look";
import { NO_ANSWER_FROM_PORTAL } from "./useRun";

/**
 * "Check this paper": asks the server to go through every stored question
 * with the rules of its test. Green when all are in order, a numbered list
 * in red when not. What is only worth a look (a number in the instructions
 * that no longer fits, a line the portal cannot draw) comes in amber and
 * stops nothing.
 */
export function CheckPanel({ slug }: { slug: string }) {
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<HallCheck | null>(null);

  const check = async () => {
    setBusy(true);
    setResult(null);
    try {
      setResult(await checkHallPaper(slug));
    } catch {
      setResult({ ok: false, message: NO_ANSWER_FROM_PORTAL, count: 0, warnings: [] });
    }
    setBusy(false);
  };

  return (
    <div>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <button type="button" onClick={check} disabled={busy} className={primary}>
          {busy ? "Checking…" : "Check this paper"}
        </button>
        <a href={`/admin/preview/${slug}`} target="_blank" rel="noreferrer" className={`${plain} py-2`} title="Opens in a new tab. Nothing you do there is saved.">
          Preview as the student will see it ↗
        </a>
      </div>

      {result && (
        <div className="mt-4 space-y-3" aria-live="polite">
          {result.ok ? (
            <p role="status" className="rounded border border-green-300 bg-green-50 px-4 py-3 text-[14px] font-semibold text-green-800">
              ✓ {result.message}
            </p>
          ) : (
            <div role="alert" className="rounded border border-red-300 bg-red-50 px-4 py-3 text-[13px] text-red-800">
              <p className="font-semibold">✕ {result.message}</p>
              {(result.list?.length ?? 0) > 0 && (
                <ol className="mt-2 list-decimal space-y-1 pl-6">
                  {result.list?.map((line, i) => (
                    <li key={i}>{line}</li>
                  ))}
                </ol>
              )}
            </div>
          )}

          {result.warnings.length > 0 && (
            <div className={`${amberBox} px-4 py-3 text-[13px]`}>
              <p className="font-semibold">Worth a look. {result.warnings.length === 1 ? "This is" : "These are"} not a fault, and nothing stops because of {result.warnings.length === 1 ? "it" : "them"}:</p>
              <ul className="mt-2 list-disc space-y-1 pl-6">
                {result.warnings.map((line, i) => (
                  <li key={i}>{line}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
