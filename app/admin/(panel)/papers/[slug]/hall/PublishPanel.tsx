"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { publishHallPaper, type HallPublished } from "../../hall-actions";
import { amberBox, plain, primary } from "./look";
import { NO_ANSWER_FROM_PORTAL } from "./useRun";

/**
 * The Published switch of a Station Master paper.
 *
 * Publish asks the server, which checks every question first and refuses
 * with the list when anything is not in order. Taking a paper back to a
 * draft asks once before it does it, since students lose the paper at
 * that moment.
 */
export function PublishPanel({ slug, published, scored }: { slug: string; published: boolean; scored: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<HallPublished | null>(null);

  const set = async (on: boolean) => {
    if (!on && !window.confirm("Take this paper back to a draft?\n\nStudents will no longer be able to open it. The results already recorded are kept.")) return;
    setBusy(true);
    setResult(null);
    try {
      const answer = await publishHallPaper(slug, on);
      setResult(answer);
      if (answer.ok) router.refresh();
    } catch {
      setResult({ ok: false, message: NO_ANSWER_FROM_PORTAL });
    }
    setBusy(false);
  };

  return (
    <div>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <span className={`rounded px-2.5 py-1 text-[12px] font-bold ${published ? "bg-green-100 text-green-800" : "bg-gray-200 text-gray-700"}`}>{published ? "Published" : "Draft"}</span>
        {published ? (
          <button type="button" onClick={() => set(false)} disabled={busy} className={`${plain} py-2`}>
            {busy ? "Working…" : "Take back to draft"}
          </button>
        ) : (
          <button type="button" onClick={() => set(true)} disabled={busy} className={primary}>
            {busy ? "Checking and publishing…" : "Publish this paper"}
          </button>
        )}
        <a href={`/test/${slug}`} target="_blank" rel="noreferrer" className={`${plain} py-2`} title="Opens in a new tab. This is a real sitting: it is recorded, with its result.">
          Sit it for real ↗
        </a>
        {scored && (
          <a href={`/admin/papers/${slug}/results`} className={`${plain} py-2`}>
            Results of this paper
          </a>
        )}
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
          {result.note && <p className={`${amberBox} px-4 py-3 text-[13px]`}>{result.note}</p>}
        </div>
      )}
    </div>
  );
}
