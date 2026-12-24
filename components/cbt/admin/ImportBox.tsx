"use client";

import { useRef, useState, useTransition } from "react";
import type { SaveState } from "@/lib/admin-result";
import { IMPORT_COLUMNS, parseImport, templateCsv, type ImportResult } from "@/lib/cbt/import";
import type { CbtSection } from "@/lib/cbt/types";
import { importQuestions } from "@/app/admin/(panel)/cbt/actions";

const quiet = "rounded border border-gray-400 bg-white px-4 py-1.5 text-[12px] font-semibold text-gray-800 hover:bg-gray-100 disabled:opacity-50";

/** A .csv of two hundred long questions is well under this; anything larger is not a sheet of questions. */
const MAX_FILE_BYTES = 2 * 1024 * 1024;

/**
 * Bringing in a whole sheet of questions.
 *
 * The rows are checked here in the browser first, so the setter sees
 * every mistake with its row number before anything is sent, and a sheet
 * with a mistake in it sends nothing at all. The server runs the same
 * check again when a button is pressed; this one is for the setter's
 * eyes, not for safety.
 */
export function ImportBox({
  testId,
  slug,
  sections,
  draftCount,
  topics,
}: {
  testId: string;
  slug: string;
  sections: CbtSection[];
  draftCount: number;
  /** The database keeps a topic on each question: the template then has the column. */
  topics: boolean;
}) {
  const headings = IMPORT_COLUMNS.filter((column) => topics || column !== "topic");
  const [text, setText] = useState("");
  const [checked, setChecked] = useState<ImportResult | null>(null);
  const [fileNote, setFileNote] = useState<string | null>(null);
  const [outcome, setOutcome] = useState<SaveState | null>(null);
  const [sending, startTransition] = useTransition();
  const fileInput = useRef<HTMLInputElement>(null);

  /** New text makes the last check a check of something else. */
  const replaceText = (next: string) => {
    setText(next);
    setChecked(null);
    setOutcome(null);
  };

  const readFile = async (file: File) => {
    setFileNote(null);
    if (/\.(xlsx?|ods|numbers)$/i.test(file.name)) {
      setFileNote(`"${file.name}" is a workbook, which this box cannot read. Open it, select the rows with their headings, copy, and paste them into the box below. Or save it as "CSV UTF-8" and choose that file.`);
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      setFileNote(`"${file.name}" is too large to be a sheet of questions. Choose the .csv file of this test.`);
      return;
    }
    const bytes = new Uint8Array(await file.arrayBuffer());
    // Excel's "Unicode Text" is two bytes a letter and says so in its first two; everything else is read as UTF-8.
    const twoByte = bytes[0] === 0xff && bytes[1] === 0xfe;
    replaceText(new TextDecoder(twoByte ? "utf-16le" : "utf-8").decode(bytes));
    setFileNote(`"${file.name}" is in the box below. Press Check.`);
  };

  const downloadTemplate = () => {
    // The mark in front tells Excel the file is UTF-8; without it Excel shows the Hindi as rows of odd letters.
    const url = URL.createObjectURL(new Blob(["\uFEFF", templateCsv(sections, topics)], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `${slug}-questions.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const send = (mode: "append" | "replace") => {
    const formData = new FormData();
    formData.set("test_id", testId);
    formData.set("mode", mode);
    formData.set("text", text);
    startTransition(async () => {
      try {
        const result = await importQuestions(null, formData);
        setOutcome(result);
        if (result.ok) {
          setText("");
          setChecked(null);
          setFileNote(null);
        }
      } catch {
        setOutcome({ ok: false, message: "That did not reach the server. Check the connection and try again; nothing was saved." });
      }
    });
  };

  const fine = checked?.rows.length ?? 0;
  const ready = checked !== null && checked.errors.length === 0 && fine > 0;

  return (
    <section id="import" className="mt-6 scroll-mt-20 rounded border border-gray-300 bg-white p-5">
      <h2 className="text-[13px] font-bold uppercase tracking-wide text-gray-500">5 · Bring in a whole sheet</h2>
      <p className="mt-1 text-[13px] text-gray-700">
        Type the questions in Excel or Google Sheets, one question on each row, with the headings in the first row. Then select the rows with their headings, copy, and paste them into the box below. A
        .csv file works too.
      </p>

      <div className="mt-3 rounded border border-gray-300 bg-gray-50 p-3 text-[12px] text-gray-700">
        <p className="font-semibold text-gray-800">The headings of the first row</p>
        <p className="mt-1 break-words font-mono text-[11.5px] leading-relaxed text-gray-800">{headings.join("  ·  ")}</p>
        <ul className="mt-2 list-disc space-y-0.5 pl-5">
          <li>
            <b>answer</b> is the letter of the right option: A, B, C or D (1, 2, 3 or 4 works too).
          </li>
          {sections.length > 0 && (
            <li>
              <b>section</b> is one of: {sections.map((s) => s.en || s.key).join(", ")}. The Hindi name or the short name works too.
            </li>
          )}
          {topics && (
            <li>
              <b>topic</b> is a few words on what the question is about (Percentage, Blood Relations). It may be left empty; spell one topic the same way on every row.
            </li>
          )}
          <li>The Hindi columns, the explanations and the picture may be left empty. A question needs its text and all four options in at least one language.</li>
          <li>Nothing is saved until every row is right, so one mistake cannot leave half a paper.</li>
        </ul>
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" onClick={downloadTemplate} className={quiet}>
            Download template
          </button>
          <button type="button" onClick={() => fileInput.current?.click()} className={quiet}>
            Choose a .csv file…
          </button>
          <input
            ref={fileInput}
            type="file"
            accept=".csv,.tsv,.txt,text/csv,text/plain,text/tab-separated-values"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void readFile(file);
              // The same file chosen again, after a fix, must be read again.
              e.target.value = "";
            }}
          />
        </div>
        {fileNote && <p className="mt-2 font-semibold text-gray-800">{fileNote}</p>}
      </div>

      <textarea
        value={text}
        onChange={(e) => replaceText(e.target.value)}
        rows={8}
        wrap="off"
        spellCheck={false}
        aria-label="Rows pasted from your sheet"
        placeholder="Paste the rows from your sheet here, with the row of headings first…"
        className="mt-3 w-full rounded border border-gray-400 px-3 py-2 font-mono text-[12px]"
      />

      <div className="mt-2 flex flex-wrap items-center gap-3">
        <button
          type="button"
          disabled={!text.trim() || sending}
          onClick={() => {
            setOutcome(null);
            setChecked(parseImport(text, sections));
          }}
          className="rounded bg-indigo-800 px-6 py-2 text-sm font-semibold text-white hover:bg-indigo-900 disabled:opacity-60"
        >
          Check
        </button>
        <span className="text-[12px] text-gray-600">Checking saves nothing. It tells you how many rows are fine and what is wrong with the others.</span>
      </div>

      {checked && (
        <div className="mt-3" role="status">
          {checked.errors.length === 0 ? (
            <p className="rounded border border-green-300 bg-green-50 px-4 py-2.5 text-[13px] font-semibold text-green-800">
              ✓ {fine} row{fine === 1 ? " is" : "s are"} fine, with no mistakes. Choose below what to do with {fine === 1 ? "it" : "them"}.
            </p>
          ) : (
            <div className="rounded border border-red-300 bg-red-50 px-4 py-3">
              <p className="text-[13px] font-bold text-red-800">
                {fine} row{fine === 1 ? " is" : "s are"} fine. {checked.errors.length} mistake{checked.errors.length === 1 ? "" : "s"} to put right first:
              </p>
              <ul className="mt-1 max-h-72 list-disc space-y-0.5 overflow-y-auto pl-5 text-[13px] text-red-800">
                {checked.errors.map((line, i) => (
                  <li key={i}>{line}</li>
                ))}
              </ul>
              <p className="mt-2 text-[12px] text-red-900">Put them right in your sheet (the row numbers are the sheet&apos;s own), paste the rows again and press Check. Nothing has been saved.</p>
            </div>
          )}
          {checked.notes.map((line, i) => (
            <p key={i} className="mt-2 rounded border border-amber-300 bg-amber-50 px-4 py-2 text-[12px] text-amber-900">
              {line}
            </p>
          ))}
        </div>
      )}

      {ready && (
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <button type="button" disabled={sending} onClick={() => send("append")} className="rounded bg-green-700 px-6 py-2 text-sm font-semibold text-white hover:bg-green-800 disabled:opacity-60">
            {sending ? "Saving…" : `Add ${fine} question${fine === 1 ? "" : "s"}`}
          </button>
          {draftCount > 0 && (
            <button
              type="button"
              disabled={sending}
              onClick={() => {
                const ask = `Replace all ${draftCount} question${draftCount === 1 ? "" : "s"} of this test with these ${fine}?\n\nThe ${draftCount} there now ${draftCount === 1 ? "is" : "are"} deleted from the draft. Students keep what they have until you publish.`;
                if (window.confirm(ask)) send("replace");
              }}
              className="rounded border border-red-400 bg-white px-4 py-2 text-[13px] font-semibold text-red-700 hover:bg-red-50 disabled:opacity-60"
            >
              Replace all questions with these {fine}
            </button>
          )}
          <span className="text-[12px] text-gray-600">
            {draftCount > 0 ? `"Add" puts them after the ${draftCount} already here.` : "They become the first questions of this test."}
          </span>
        </div>
      )}

      {outcome && (
        <p role={outcome.ok ? "status" : "alert"} className={`mt-3 text-[13px] font-semibold ${outcome.ok ? "text-green-700" : "text-red-700"}`}>
          {outcome.ok ? `✓ ${outcome.message}` : `✕ ${outcome.message}`}
        </p>
      )}
    </section>
  );
}
