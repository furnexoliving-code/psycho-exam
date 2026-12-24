"use client";

import { useRef, useState, useTransition } from "react";
import type { SaveState } from "@/lib/admin-result";
import { OPTION_LETTERS } from "@/lib/cbt/rules";
import { sectionName } from "@/lib/cbt/score";
import { problemsOf } from "@/lib/cbt/snapshot";
import type { CbtQuestionDraft, CbtSection } from "@/lib/cbt/types";
import { deleteQuestion, moveQuestion } from "@/app/admin/(panel)/cbt/actions";
import { QuestionForm } from "./QuestionForm";

type Action = (prev: SaveState | null, formData: FormData) => Promise<SaveState>;

const rowButton = "font-semibold hover:underline disabled:cursor-default disabled:text-gray-300 disabled:no-underline";

/**
 * The questions of a test: a short line each, with what is wrong with it
 * in red, and under the list the form that adds one or changes the one
 * picked. The form sits below rather than inside the list, so a question
 * and its Hindi can lie side by side at full width.
 */
export function QuestionsPanel({
  testId,
  sections,
  drafts,
  topics,
  editId = null,
}: {
  testId: string;
  sections: CbtSection[];
  drafts: CbtQuestionDraft[];
  /** The database keeps a topic on each question. */
  topics: boolean;
  /** A question to open in the form when the page arrives: the review page links here with one. */
  editId?: string | null;
}) {
  const [editingId, setEditingId] = useState<string | null>(editId);
  const [note, setNote] = useState<SaveState | null>(null);
  const [busy, startTransition] = useTransition();
  const formBox = useRef<HTMLDivElement>(null);

  const known = new Set(sections.map((s) => s.key));
  // The topics in use, most used first: the form offers them, so one topic is not spelt two ways.
  const used = new Map<string, number>();
  for (const q of drafts) if (q.topic) used.set(q.topic, (used.get(q.topic) ?? 0) + 1);
  const topicList = [...used.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([name]) => name);
  // A question deleted while its form was open has no form to show.
  const editingAt = drafts.findIndex((q) => q.id === editingId);
  const editing = editingAt >= 0 ? drafts[editingAt] : null;

  /** Sends one row's button to the server and shows what came back above the list. */
  const send = (action: Action, q: CbtQuestionDraft, extra: Record<string, string> = {}) => {
    const formData = new FormData();
    formData.set("test_id", testId);
    formData.set("id", q.id);
    formData.set("label", q.qEn || q.qHi);
    for (const [name, value] of Object.entries(extra)) formData.set(name, value);
    startTransition(async () => {
      try {
        setNote(await action(null, formData));
      } catch {
        setNote({ ok: false, message: "That did not reach the server. Check the connection and try again." });
      }
    });
  };

  const edit = (id: string) => {
    setEditingId(id);
    setNote(null);
    formBox.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <section id="questions" className="mt-6 scroll-mt-20 rounded border border-gray-300 bg-white p-5">
      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <h2 className="text-[13px] font-bold uppercase tracking-wide text-gray-500">3 · Questions ({drafts.length})</h2>
        {sections.length > 0 && drafts.length > 0 && (
          <p className="text-[12px] text-gray-600">
            {sections.map((s) => `${s.en || s.key}: ${drafts.filter((q) => q.section === s.key).length}`).join(" · ")}
          </p>
        )}
      </div>
      {topics && drafts.length > 0 && (
        <p className="mt-1 text-[12px] text-gray-600">
          {topicList.length === 0
            ? "No question has a topic yet. A topic is optional: with one on each question, students and you see which topics went badly."
            : `${topicList.length} topic${topicList.length === 1 ? "" : "s"} on ${drafts.filter((q) => q.topic).length} of ${drafts.length} questions.`}
        </p>
      )}

      {note && (
        <p role={note.ok ? "status" : "alert"} className={`mt-2 text-[13px] font-semibold ${note.ok ? "text-green-700" : "text-red-700"}`}>
          {note.ok ? `✓ ${note.message}` : `✕ ${note.message}`}
        </p>
      )}

      {drafts.length === 0 ? (
        <p className="mt-3 rounded border border-dashed border-gray-300 px-4 py-6 text-center text-[13px] text-gray-500">
          No questions yet. Type the first one in the form below, or bring in a whole sheet further down.
        </p>
      ) : (
        <ol className="mt-3 divide-y divide-gray-200 rounded border border-gray-300" aria-busy={busy || undefined}>
          {drafts.map((q, i) => {
            const problems = problemsOf(q, known);
            const answer = OPTION_LETTERS[q.answer] ?? "?";
            return (
              <li key={q.id} className={`px-3 py-2 ${q.id === editingId ? "bg-indigo-50" : ""}`}>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span className="w-8 shrink-0 text-right text-[12px] font-semibold tabular-nums text-gray-500">{i + 1}.</span>
                  {sections.length > 0 && (
                    <span className="max-w-[150px] shrink-0 truncate rounded bg-gray-200 px-1.5 py-0.5 text-[10px] font-semibold text-gray-700" title={sectionName(sections, q.section, "en")}>
                      {q.section ? sectionName(sections, q.section, "en") : "No section"}
                    </span>
                  )}
                  <p className="min-w-0 flex-1 basis-[240px] truncate text-[13px] text-gray-900" lang={q.qEn.trim() ? undefined : "hi"}>
                    {(q.qEn.trim() || q.qHi.trim() || "(no question text)").replace(/\s+/g, " ")}
                  </p>
                  {q.topic && (
                    <span className="max-w-[170px] shrink-0 truncate rounded bg-indigo-100 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-900" title={`Topic: ${q.topic}`}>
                      {q.topic}
                    </span>
                  )}
                  <span className="shrink-0 rounded bg-green-100 px-1.5 py-0.5 text-[11px] font-bold text-green-800">Answer {answer}</span>
                  {!q.qHi.trim() && <span className="shrink-0 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-900">No Hindi</span>}
                  {!q.qEn.trim() && <span className="shrink-0 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-900">No English</span>}
                  <span className="flex shrink-0 items-center gap-3 text-[12px]">
                    <button type="button" onClick={() => edit(q.id)} className={`${rowButton} text-rrb-banner`}>
                      Edit
                    </button>
                    <button type="button" disabled={busy || i === 0} onClick={() => send(moveQuestion, q, { direction: "up" })} className={`${rowButton} text-gray-700`}>
                      Move up
                    </button>
                    <button type="button" disabled={busy || i === drafts.length - 1} onClick={() => send(moveQuestion, q, { direction: "down" })} className={`${rowButton} text-gray-700`}>
                      Move down
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        if (window.confirm(`Delete question ${i + 1}?\n\n${(q.qEn || q.qHi).slice(0, 120)}`)) send(deleteQuestion, q);
                      }}
                      className={`${rowButton} text-red-700`}
                    >
                      Delete
                    </button>
                  </span>
                </div>
                {problems.length > 0 && <p className="mt-1 pl-11 text-[12px] font-semibold text-red-700">✕ {problems.join("; ")}</p>}
              </li>
            );
          })}
        </ol>
      )}

      <div ref={formBox} id="question-form" className="scroll-mt-20">
        <QuestionForm
          // A fresh form for each question opened, and for "add" again once the edit is done.
          key={editing?.id ?? "new"}
          testId={testId}
          sections={sections}
          topics={topics ? topicList : null}
          draft={editing}
          number={editing ? editingAt + 1 : drafts.length + 1}
          onSaved={(result) => {
            setEditingId(null);
            setNote(result);
          }}
          onCancel={() => setEditingId(null)}
        />
      </div>
    </section>
  );
}
