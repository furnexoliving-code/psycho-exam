"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import type { SaveState } from "@/lib/admin-result";
import { MAX_DOCX_BYTES, makeDocx, readWordSheet, sheetText, type WordPicture, type WordSheet } from "@/lib/cbt/docx";
import { IMPORT_COLUMNS, parseImport, templateCsv, templateRows, type ImportResult } from "@/lib/cbt/import";
import type { CbtSection } from "@/lib/cbt/types";
import { MAX_PICTURE_BYTES, uploadPicture } from "@/components/admin/upload";
import { importQuestions } from "@/app/admin/(panel)/cbt/actions";

const quiet = "rounded border border-gray-400 bg-white px-4 py-1.5 text-[12px] font-semibold text-gray-800 hover:bg-gray-100 disabled:opacity-50";

/** A .csv of two hundred long questions is well under this; anything larger is not a sheet of questions. */
const MAX_FILE_BYTES = 2 * 1024 * 1024;

const DOCX_TYPE = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

/** How many pictures of a Word file are uploaded at a time. */
const UPLOADS_AT_ONCE = 3;

/** What stands in the picture's cell while the rows are only checked: the real link is there once the picture is uploaded. */
const STAND_IN = "/picture-in-the-word-file";

/** The lines at the top of the Word template. */
const WORD_NOTES = [
  "Questions for the portal",
  "1. Type one question on each row of the table below. Leave the first row as it is: it holds the headings.",
  "2. A picture: click into the last cell of the question's row (image) and paste or insert the picture there. One picture for one question; it is shown under the question.",
  "3. answer is the letter of the right option: A, B, C or D.",
  "4. Powers and formulas: use Word's superscript and subscript buttons, or type x^2 and H_2O. Do not use Word's equation tool: put such a formula in as a picture.",
  "5. A column you do not need (the Hindi ones, the explanations, the topic) may be left empty or deleted. A question needs its text and all four options in at least one language.",
  "6. Delete the two example rows. For a new row, press Tab in the last cell of the table.",
  "7. Save the file as a Word Document (.docx) and choose it on the test's page: 5 · Bring in a whole sheet, Choose a Word file.",
  "",
];

/** How wide a column of the Word template is, against the others. */
function columnWeight(heading: string): number {
  if (heading.startsWith("question")) return 3;
  if (heading.startsWith("explanation") || heading === "image") return 1.6;
  if (heading === "answer") return 0.8;
  if (/^[a-d]_/.test(heading)) return 0.9;
  return 1.1;
}

/** A Word file that has been read, and what the portal will upload from it. */
interface WordFile {
  name: string;
  sheet: WordSheet;
  /** Each picture as it will be uploaded (cut where Word crops it), by the picture's key. */
  files: Map<string, File>;
  /** One small view of each picture for the setter to look over, with the row it belongs to. */
  views: { row: number; url: string }[];
}

/** The row an error line names, for putting the lines in the table's order. */
function rowOf(line: string): number {
  const m = /^Row (\d+)\b/.exec(line);
  return m ? Number(m[1]) : 0;
}

/** The picture as a student is to see it: the part Word shows. Word keeps the cropped-off part in the file. */
async function asShown(picture: WordPicture): Promise<Blob> {
  const whole = new Blob([picture.bytes.slice()], { type: picture.type });
  if (!picture.crop) return whole;
  const bitmap = await createImageBitmap(whole);
  try {
    const { left, top, right, bottom } = picture.crop;
    const width = Math.max(1, Math.round(bitmap.width * (1 - left - right)));
    const height = Math.max(1, Math.round(bitmap.height * (1 - top - bottom)));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("no canvas");
    context.drawImage(bitmap, Math.round(bitmap.width * left), Math.round(bitmap.height * top), width, height, 0, 0, width, height);
    return await new Promise<Blob>((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("no picture"))), "image/png"));
  } finally {
    bitmap.close();
  }
}

/** The rows of a Word file as the text of a sheet, the link of each picture in its cell. */
function wordText(sheet: WordSheet, linkOf: (picture: WordPicture) => string): string {
  return sheetText(
    sheet.rows.map((cells, i) => {
      const picture = sheet.pictures[i];
      return picture ? cells.map((cell, k) => (k === sheet.imageAt ? linkOf(picture) : cell)) : cells;
    }),
  );
}

/**
 * Bringing in a whole sheet of questions.
 *
 * The rows are checked here in the browser first, so the setter sees
 * every mistake with its row number before anything is sent, and a sheet
 * with a mistake in it sends nothing at all. The server runs the same
 * check again when a button is pressed; this one is for the setter's
 * eyes, not for safety.
 *
 * A Word file is the same sheet typed as a table, and it can carry the
 * pictures. It is read here in the browser; its pictures are uploaded
 * only when the setter presses Add or Replace, and the rows then go to
 * the server as a sheet does, with the link of each picture in its cell.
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
  const [word, setWord] = useState<WordFile | null>(null);
  const [checked, setChecked] = useState<ImportResult | null>(null);
  const [fileNote, setFileNote] = useState<string | null>(null);
  const [reading, setReading] = useState(false);
  const [uploading, setUploading] = useState<string | null>(null);
  const [outcome, setOutcome] = useState<SaveState | null>(null);
  const [sending, startTransition] = useTransition();
  const fileInput = useRef<HTMLInputElement>(null);
  const wordInput = useRef<HTMLInputElement>(null);
  /** The links of the pictures already uploaded from the Word file in hand, so pressing again after a failure uploads only the rest. */
  const links = useRef(new Map<string, string>());
  /** The small views made for the Word file in hand; the browser keeps each until it is let go. */
  const views = useRef<string[]>([]);

  const dropWord = () => {
    for (const url of views.current) URL.revokeObjectURL(url);
    views.current = [];
    links.current = new Map();
    setWord(null);
  };
  useEffect(
    () => () => {
      for (const url of views.current) URL.revokeObjectURL(url);
    },
    [],
  );

  /** New text makes the last check a check of something else. */
  const replaceText = (next: string) => {
    setText(next);
    setChecked(null);
    setOutcome(null);
  };

  const readWord = async (file: File) => {
    setFileNote(null);
    setOutcome(null);
    if (file.size > MAX_DOCX_BYTES) {
      setFileNote(`"${file.name}" is larger than ${Math.round(MAX_DOCX_BYTES / 1024 / 1024)} MB. Split the questions over two or three files, or make the pictures smaller.`);
      return;
    }
    setReading(true);
    try {
      const sheet = await readWordSheet(new Uint8Array(await file.arrayBuffer()));
      const problems = [...sheet.problems];
      const files = new Map<string, File>();
      const shown: { row: number; url: string }[] = [];
      const made: string[] = [];
      for (let i = 0; i < sheet.pictures.length; i++) {
        const picture = sheet.pictures[i];
        if (!picture) continue;
        let ready = files.get(picture.key);
        if (!ready) {
          try {
            const blob = await asShown(picture);
            const ending = blob.type === "image/jpeg" ? "jpg" : blob.type.replace("image/", "") || "png";
            ready = new File([blob], `row-${i + 1}.${ending}`, { type: blob.type });
          } catch {
            problems.push(
              `Row ${i + 1}: its picture is cropped in Word, and the cut could not be made here. In Word, select the picture, choose Compress Pictures with "Delete cropped areas of pictures" ticked, save, and choose the file again.`,
            );
            continue;
          }
          if (ready.size > MAX_PICTURE_BYTES) {
            problems.push(`Row ${i + 1}: its picture is ${(ready.size / 1024 / 1024).toFixed(1)} MB. Keep each picture under 5 MB: make it smaller in Word (Compress Pictures), or save it as JPG.`);
            continue;
          }
          files.set(picture.key, ready);
        }
        const url = URL.createObjectURL(ready);
        made.push(url);
        shown.push({ row: i + 1, url });
      }

      // The rows are checked as a sheet's are, so every mistake of the file is listed in one go.
      const hasRows = sheet.rows.length > 1;
      const result: ImportResult = hasRows ? parseImport(wordText(sheet, () => STAND_IN), sections) : { rows: [], errors: [], notes: [] };
      const errors = [...problems, ...result.errors].sort((a, b) => rowOf(a) - rowOf(b));

      dropWord();
      views.current = made;
      setText("");
      setWord({ name: file.name, sheet, files, views: shown });
      setChecked({ rows: result.rows, errors, notes: [...sheet.notes, ...result.notes] });
    } catch (e) {
      setFileNote(`"${file.name}": ${e instanceof Error && e.message ? e.message : "it could not be read."}`);
    } finally {
      setReading(false);
    }
  };

  const readFile = async (file: File) => {
    setFileNote(null);
    if (/\.docx$/i.test(file.name)) {
      await readWord(file);
      return;
    }
    if (/\.(doc|rtf|odt|pages)$/i.test(file.name)) {
      setFileNote(`"${file.name}" is not a .docx file. Open it in Word, use File, Save As, choose Word Document (.docx), and choose the saved file with "Choose a Word file".`);
      return;
    }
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
    dropWord();
    replaceText(new TextDecoder(twoByte ? "utf-16le" : "utf-8").decode(bytes));
    setFileNote(`"${file.name}" is in the box below. Press Check.`);
  };

  const download = (parts: BlobPart[], type: string, name: string) => {
    const url = URL.createObjectURL(new Blob(parts, { type }));
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    a.click();
    URL.revokeObjectURL(url);
  };

  // The mark in front tells Excel the file is UTF-8; without it Excel shows the Hindi as rows of odd letters.
  const downloadTemplate = () => download(["\uFEFF", templateCsv(sections, topics)], "text/csv;charset=utf-8", `${slug}-questions.csv`);

  const downloadWordTemplate = () => {
    const rows = templateRows(sections, topics);
    download([makeDocx(rows, WORD_NOTES, rows[0].map(columnWeight)).slice()], DOCX_TYPE, `${slug}-questions.docx`);
  };

  /** Uploads the pictures of the Word file that are not uploaded yet. Throws, in words fit to show, when one fails. */
  const uploadPictures = async (file: WordFile) => {
    const waiting = [...file.files].filter(([key]) => !links.current.has(key));
    const total = file.files.size;
    let next = 0;
    const failures: Error[] = [];
    const tell = () => setUploading(`Uploading the pictures: ${links.current.size} of ${total} done…`);
    tell();
    const worker = async () => {
      while (failures.length === 0 && next < waiting.length) {
        const [key, picture] = waiting[next++];
        try {
          links.current.set(key, await uploadPicture(picture));
          tell();
        } catch (e) {
          failures.push(e instanceof Error ? e : new Error("A picture could not be uploaded."));
        }
      }
    };
    await Promise.all(Array.from({ length: Math.min(UPLOADS_AT_ONCE, waiting.length) }, worker));
    if (failures.length > 0) throw failures[0];
  };

  const send = async (mode: "append" | "replace") => {
    setOutcome(null);
    let body = text;
    if (word) {
      try {
        await uploadPictures(word);
      } catch (e) {
        setUploading(null);
        const done = links.current.size;
        setOutcome({
          ok: false,
          message: `${e instanceof Error ? e.message : "A picture could not be uploaded."} No question was saved.${done > 0 ? ` ${done} picture${done === 1 ? " is" : "s are"} already uploaded and will not be sent again: press the button once more.` : ""}`,
        });
        return;
      }
      body = wordText(word.sheet, (picture) => links.current.get(picture.key) ?? "");
      setUploading("Saving the questions…");
    }
    const formData = new FormData();
    formData.set("test_id", testId);
    formData.set("mode", mode);
    formData.set("text", body);
    if (word) formData.set("source", "word");
    startTransition(async () => {
      try {
        const result = await importQuestions(null, formData);
        setOutcome(result);
        if (result.ok) {
          setText("");
          setChecked(null);
          setFileNote(null);
          dropWord();
        }
      } catch {
        setOutcome({ ok: false, message: "That did not reach the server. Check the connection and try again; nothing was saved." });
      } finally {
        setUploading(null);
      }
    });
  };

  const busy = sending || uploading !== null;
  const fine = checked?.rows.length ?? 0;
  const ready = checked !== null && checked.errors.length === 0 && fine > 0;
  const questionRows = word ? word.sheet.rows.slice(1).filter((cells, i) => cells.some((cell) => cell !== "") || word.sheet.pictures[i + 1] !== null).length : 0;

  return (
    <section id="import" className="mt-6 scroll-mt-20 rounded border border-gray-300 bg-white p-5">
      <h2 className="text-[13px] font-bold uppercase tracking-wide text-gray-500">5 · Bring in a whole sheet</h2>
      <p className="mt-1 text-[13px] text-gray-700">
        Type the questions in Excel or Google Sheets, one question on each row, with the headings in the first row. Then select the rows with their headings, copy, and paste them into the box below. A
        .csv file works too. Questions with pictures come in from a Word file, a little further down.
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
          <button type="button" disabled={busy || reading} onClick={() => fileInput.current?.click()} className={quiet}>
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

        <div className="mt-3 border-t border-gray-300 pt-3">
          <p className="font-semibold text-gray-800">From a Word file, with the pictures</p>
          <p className="mt-1">
            A sheet cannot carry a picture; a Word file can. In Word, make a table with the same headings in its first row and one question on each row. Paste a question&apos;s picture into the{" "}
            <b>image</b> cell of its row: the portal uploads it and shows it under the question.
          </p>
          <ul className="mt-2 list-disc space-y-0.5 pl-5">
            <li>One picture for one question. An option cannot be a picture.</li>
            <li>
              Superscript and subscript made with Word&apos;s buttons are kept (x<sup>2</sup>, H<sub>2</sub>O). A formula made with Word&apos;s equation tool is not text: put it in as a picture.
            </li>
            <li>The file must be a Word Document (.docx). An old .doc is saved as .docx first: File, Save As.</li>
          </ul>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" onClick={downloadWordTemplate} className={quiet}>
              Download Word template
            </button>
            <button type="button" disabled={busy || reading} onClick={() => wordInput.current?.click()} className={quiet}>
              {reading ? "Reading the file…" : "Choose a Word file…"}
            </button>
            <input
              ref={wordInput}
              type="file"
              accept={`.docx,${DOCX_TYPE}`}
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void readFile(file);
                e.target.value = "";
              }}
            />
          </div>
        </div>
        {fileNote && (
          <p role="status" className="mt-2 font-semibold text-gray-800">
            {fileNote}
          </p>
        )}
      </div>

      {word ? (
        <div className="mt-3 rounded border border-indigo-300 bg-indigo-50 p-3 text-[13px] text-gray-800" data-word-file>
          <div className="flex flex-wrap items-center gap-3">
            <p className="font-semibold">
              Word file: {word.name}{" "}
              <span className="font-normal text-gray-700">
                · {questionRows} row{questionRows === 1 ? "" : "s"} of questions, {word.views.length} with a picture
              </span>
            </p>
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                dropWord();
                setChecked(null);
                setOutcome(null);
              }}
              className={quiet}
            >
              Take this file away
            </button>
          </div>
          {word.views.length > 0 && (
            <>
              <p className="mt-2 text-[12px] text-gray-700">
                The pictures as students will see them, each with the row of the table it belongs to (the headings are row 1).{ready ? " They are uploaded when you press the green button." : ""}
              </p>
              <ul className="mt-2 flex max-h-72 flex-wrap gap-2 overflow-y-auto">
                {word.views.map((view) => (
                  <li key={view.row} className="rounded border border-gray-300 bg-white p-1 text-center">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={view.url} alt={`The picture of row ${view.row}`} className="h-20 w-28 object-contain" />
                    <span className="mt-0.5 block text-[11px] font-semibold text-gray-700">Row {view.row}</span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      ) : (
        <>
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
              disabled={!text.trim() || busy}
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
        </>
      )}

      {checked && (
        <div className="mt-3" role="status">
          {checked.errors.length === 0 ? (
            <p className="rounded border border-green-300 bg-green-50 px-4 py-2.5 text-[13px] font-semibold text-green-800">
              ✓ {fine} row{fine === 1 ? " is" : "s are"} fine, with no mistakes. Choose below what to do with {fine === 1 ? "it" : "them"}.
            </p>
          ) : (
            <div className="rounded border border-red-300 bg-red-50 px-4 py-3">
              <p className="text-[13px] font-bold text-red-800">
                {word && fine === 0 ? "" : `${fine} row${fine === 1 ? " is" : "s are"} fine. `}
                {checked.errors.length} mistake{checked.errors.length === 1 ? "" : "s"} to put right first:
              </p>
              <ul className="mt-1 max-h-72 list-disc space-y-0.5 overflow-y-auto pl-5 text-[13px] text-red-800">
                {checked.errors.map((line, i) => (
                  <li key={i}>{line}</li>
                ))}
              </ul>
              <p className="mt-2 text-[12px] text-red-900">
                {word
                  ? "Put them right in the Word file (the rows are counted down the table, the headings being row 1), save it, and choose the file again. Nothing has been saved, and no picture has been uploaded."
                  : "Put them right in your sheet (the row numbers are the sheet's own), paste the rows again and press Check. Nothing has been saved."}
              </p>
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
          <button type="button" disabled={busy} onClick={() => void send("append")} className="rounded bg-green-700 px-6 py-2 text-sm font-semibold text-white hover:bg-green-800 disabled:opacity-60">
            {busy ? (uploading ?? "Saving…") : `Add ${fine} question${fine === 1 ? "" : "s"}`}
          </button>
          {draftCount > 0 && (
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                const ask = `Replace all ${draftCount} question${draftCount === 1 ? "" : "s"} of this test with these ${fine}?\n\nThe ${draftCount} there now ${draftCount === 1 ? "is" : "are"} deleted from the draft. Students keep what they have until you publish.`;
                if (window.confirm(ask)) void send("replace");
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
