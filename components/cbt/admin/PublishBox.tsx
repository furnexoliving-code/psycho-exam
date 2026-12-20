"use client";

import { useActionState } from "react";
import { publishTest, unpublishTest } from "@/app/admin/(panel)/cbt/actions";

/**
 * Publishing, and taking a test down again.
 *
 * The two lists come from the server, worked out on the draft as it is
 * saved. The Publish button is dead while anything in the first list
 * stands, and the server refuses the same draft whatever the button says.
 */
export function PublishBox({
  testId,
  title,
  isPublished,
  version,
  draftCount,
  unpublishedChanges,
  problems,
  warnings,
}: {
  testId: string;
  title: string;
  isPublished: boolean;
  version: number;
  draftCount: number;
  unpublishedChanges: boolean;
  problems: string[];
  warnings: string[];
}) {
  const [published, publish, publishing] = useActionState(publishTest, null);
  const [takenDown, unpublish, unpublishing] = useActionState(unpublishTest, null);
  const blocked = problems.length > 0;
  // A published test whose draft is what students already have: there is nothing to send.
  const nothingNew = isPublished && !unpublishedChanges;
  const questions = `${draftCount} question${draftCount === 1 ? "" : "s"}`;
  const ask = isPublished
    ? `Send the changes to students now? They will get version ${version + 1}, with ${questions}.\n\nA student who is in the middle of this test is marked on the new version, so publish when nobody is sitting it.`
    : `Publish "${title}" with ${questions}? Students see it at once.`;
  // Only a published test is marked: an attempt handed in while the test is down is turned away.
  const askDown = `Take "${title}" off the students' list? Nothing is deleted: its questions and every result are kept, and you can publish it again.\n\nA student who is in the middle of this test cannot hand it in while it is down, so do this when nobody is sitting it.`;

  return (
    <section id="publish" className="mt-6 scroll-mt-20 rounded border border-gray-300 bg-white p-5">
      <h2 className="text-[13px] font-bold uppercase tracking-wide text-gray-500">2 · Publish</h2>
      <p className="mt-1 text-[12px] text-gray-600">
        Publishing sends the questions below to students as they stand now. What you change afterwards stays here, unseen, until you publish again.
      </p>

      {blocked ? (
        <div className="mt-3 rounded border border-red-300 bg-red-50 px-4 py-3">
          <p className="text-[13px] font-bold text-red-800">
            Put {problems.length === 1 ? "this" : `these ${problems.length}`} right before publishing
          </p>
          <ul className="mt-1 list-disc space-y-0.5 pl-5 text-[13px] text-red-800">
            {problems.map((line, i) => (
              <li key={i}>{line}</li>
            ))}
          </ul>
        </div>
      ) : (
        <p className="mt-3 rounded border border-green-300 bg-green-50 px-4 py-2.5 text-[13px] font-semibold text-green-800">✓ Nothing stops this test being published.</p>
      )}

      {warnings.length > 0 && (
        <div className="mt-3 rounded border border-amber-300 bg-amber-50 px-4 py-3">
          <p className="text-[13px] font-bold text-amber-900">Worth a look (these do not stop publishing)</p>
          <ul className="mt-1 list-disc space-y-0.5 pl-5 text-[13px] text-amber-900">
            {warnings.map((line, i) => (
              <li key={i}>{line}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <form action={publish}>
          <input type="hidden" name="test_id" value={testId} />
          <button
            type="submit"
            disabled={blocked || nothingNew || publishing}
            onClick={(event) => {
              if (!window.confirm(ask)) event.preventDefault();
            }}
            className="rounded bg-green-700 px-6 py-2 text-sm font-semibold text-white hover:bg-green-800 disabled:cursor-not-allowed disabled:bg-gray-300 disabled:text-gray-600"
          >
            {publishing ? "Publishing…" : isPublished ? "Publish the changes" : "Publish this test"}
          </button>
        </form>

        {isPublished && (
          <form action={unpublish}>
            <input type="hidden" name="test_id" value={testId} />
            <button
              type="submit"
              disabled={unpublishing}
              onClick={(event) => {
                if (!window.confirm(askDown)) event.preventDefault();
              }}
              className="rounded border border-gray-400 bg-white px-4 py-2 text-[13px] font-semibold text-gray-800 hover:bg-gray-100 disabled:opacity-60"
            >
              {unpublishing ? "Taking it down…" : "Unpublish (hide from students)"}
            </button>
          </form>
        )}

        {blocked && <span className="text-[12px] text-gray-600">The Publish button wakes up once the list above is empty.</span>}
        {!blocked && nothingNew && <span className="text-[12px] text-gray-600">Nothing new to publish: students already have these questions.</span>}
      </div>

      {/* A "published" from before the latest edit would sit beside a status line that says otherwise. */}
      {published && !(published.ok && unpublishedChanges) && <Outcome state={published} />}
      {takenDown && !(takenDown.ok && isPublished) && <Outcome state={takenDown} />}
    </section>
  );
}

function Outcome({ state }: { state: { ok: boolean; message: string } }) {
  return (
    <p role={state.ok ? "status" : "alert"} className={`mt-3 text-[13px] font-semibold ${state.ok ? "text-green-700" : "text-red-700"}`}>
      {state.ok ? `✓ ${state.message}` : `✕ ${state.message}`}
    </p>
  );
}
