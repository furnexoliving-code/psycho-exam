import Link from "@/components/Link";
import { PendingButton } from "@/components/admin/PendingButton";
import { RowForm } from "@/components/admin/RowForm";
import { SaveForm } from "@/components/admin/SaveForm";
import { formatDateTime } from "@/lib/format-time";
import type { CbtQuestionDraft, CbtTest } from "@/lib/cbt/types";
import { deleteTest, saveTest } from "@/app/admin/(panel)/cbt/actions";
import { NEGATIVE_CHOICES, negativeValue, sectionsToText } from "./form-fields";
import { ImportBox } from "./ImportBox";
import { PublishBox } from "./PublishBox";
import { QuestionsPanel } from "./QuestionsPanel";

const field = "w-full rounded border border-gray-400 px-3 py-2 text-[13px]";
const label = "mb-1 block text-[12px] font-semibold text-gray-700";
const heading = "text-[13px] font-bold uppercase tracking-wide text-gray-500";

/**
 * The page of one CBT test in the panel, top to bottom in the order the
 * work is done: where the test stands, its details, publishing, its
 * questions, the form for one question, and bringing in a whole sheet.
 * It draws what it is given, so the local preview can show it with
 * sample questions.
 */
export function CbtEditorView({
  test,
  drafts,
  problems,
  warnings,
  unpublishedChanges,
  isAdmin,
  topics = false,
  answersChanged = 0,
  editId = null,
}: {
  test: CbtTest;
  drafts: CbtQuestionDraft[];
  /** What stops the draft being published, and what the setter should look at: both from buildSnapshot, worked out on the server. */
  problems: string[];
  warnings: string[];
  /** The draft is not what students have. */
  unpublishedChanges: boolean;
  /** Only the admin may delete a test. */
  isAdmin: boolean;
  /** The database keeps a topic on each question (supabase/review.sql has been run). */
  topics?: boolean;
  /** Questions whose right answer in the draft is not the one students have. */
  answersChanged?: number;
  /** A question to open in the form straight away. */
  editId?: string | null;
}) {
  const negative = negativeValue(test);
  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <Link href="/admin/cbt" className="text-[13px] font-semibold text-rrb-banner hover:underline">
          ← CBT tests
        </Link>
        <h1 className="text-xl font-bold text-gray-900">{test.titleEn}</h1>
        <span className={`rounded px-2 py-0.5 text-[11px] font-semibold ${test.isPublished ? "bg-green-100 text-green-800" : "bg-gray-200 text-gray-700"}`}>
          {test.isPublished ? `Published v${test.version}` : "Draft"}
        </span>
        <span className="ml-auto flex flex-wrap items-center gap-2">
          {/* What students made of the paper: only a test that has been published has anything to show. */}
          {test.version > 0 && (
            <Link href={`/admin/cbt/${test.id}/review`} className="rounded border border-indigo-300 bg-indigo-50 px-4 py-1.5 text-[12px] font-semibold text-indigo-900 hover:bg-indigo-100">
              📊 Review and re-mark
            </Link>
          )}
          {/* Only a published test has a page for students: until then its address answers "not found". */}
          {test.isPublished && (
            <Link href={`/cbt/${test.slug}`} target="_blank" className="rounded border border-gray-400 bg-white px-4 py-1.5 text-[12px] font-semibold text-gray-800 hover:bg-gray-100">
              See the students&apos; page ↗
            </Link>
          )}
        </span>
      </div>

      <StatusLine test={test} draftCount={drafts.length} unpublishedChanges={unpublishedChanges} />
      {answersChanged > 0 && (
        <p className="mt-2 rounded border border-amber-300 bg-amber-50 px-4 py-2.5 text-[13px] text-amber-900">
          <b>
            The right answer of {answersChanged} question{answersChanged === 1 ? "" : "s"} is not the one students have.
          </b>{" "}
          Publishing sends the new answer{answersChanged === 1 ? "" : "s"}. Attempts already handed in keep their marks until you mark them again on the{" "}
          <Link href={`/admin/cbt/${test.id}/review#remark`} className="font-semibold underline">
            review page
          </Link>
          .
        </p>
      )}

      <nav className="mt-3 flex flex-wrap gap-1.5" aria-label="Jump to a part of this page">
        {[
          ["#details", "1 · Details"],
          ["#publish", "2 · Publish"],
          ["#questions", `3 · Questions (${drafts.length})`],
          ["#question-form", "4 · Add a question"],
          ["#import", "5 · Bring in a sheet"],
        ].map(([href, text]) => (
          <a key={href} href={href} className="rounded-full border border-gray-300 bg-white px-3 py-1 text-[12px] font-semibold text-gray-700 hover:border-indigo-700 hover:text-indigo-800">
            {text}
          </a>
        ))}
      </nav>

      <SaveForm action={saveTest} submitLabel="Save the details" className="mt-4 rounded border border-gray-300 bg-white p-5">
        <input type="hidden" name="test_id" value={test.id} />
        <h2 id="details" className={`scroll-mt-20 ${heading}`}>
          1 · Details
        </h2>
        <div className="mt-3 grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className={label}>Title (English)</span>
            <input name="title_en" required maxLength={150} defaultValue={test.titleEn} className={field} />
          </label>
          <label className="block">
            <span className={label}>Title (Hindi)</span>
            <input name="title_hi" maxLength={150} defaultValue={test.titleHi} lang="hi" className={field} />
          </label>
          <label className="block">
            <span className={label}>One line under the title (English)</span>
            <input name="note_en" maxLength={200} defaultValue={test.noteEn} placeholder="Mathematics, Reasoning, Basic Science and Engineering" className={field} />
          </label>
          <label className="block">
            <span className={label}>One line under the title (Hindi)</span>
            <input name="note_hi" maxLength={200} defaultValue={test.noteHi} lang="hi" className={field} />
          </label>
        </div>

        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <label className="block">
            <span className={label}>Group on the students&apos; list</span>
            <input name="group" maxLength={40} defaultValue={test.group} placeholder="Part A" className={field} />
          </label>
          <label className="block">
            <span className={label}>Time (minutes)</span>
            <input name="duration_min" type="number" min={1} max={300} required defaultValue={test.durationMin} className={field} />
          </label>
          <label className="block">
            <span className={label}>Marks for a right answer</span>
            <input name="marks_right" type="number" min={1} max={10} required defaultValue={test.marksRight} className={field} />
          </label>
          <label className="block">
            <span className={label}>A wrong answer takes off</span>
            <select key={negative} name="negative" defaultValue={negative} className={field}>
              {NEGATIVE_CHOICES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
              {!NEGATIVE_CHOICES.some((c) => c.value === negative) && <option value={negative}>{negative} of a mark (choose one from the list to save)</option>}
            </select>
          </label>
          <label className="block">
            <span className={label}>Who may take it</span>
            <select key={test.access} name="access" defaultValue={test.access} className={field}>
              <option value="free">Every student (free)</option>
              <option value="paid">Only students with a package (paid)</option>
            </select>
          </label>
          <label className="block">
            <span className={label}>Place on the list (smaller comes first)</span>
            <input name="sort" type="number" min={0} max={9999} required defaultValue={test.sort} className={field} />
          </label>
        </div>

        <label className="mt-4 block">
          <span className={label}>Sections, one on each line: short name | English name | Hindi name</span>
          <textarea
            name="sections"
            rows={Math.max(3, test.sections.length + 1)}
            defaultValue={sectionsToText(test.sections)}
            placeholder={"maths | Mathematics | गणित\nreasoning | General Intelligence and Reasoning | सामान्य बुद्धि एवं तर्कशक्ति"}
            className={`${field} font-mono text-[12.5px] leading-relaxed`}
          />
          <span className="mt-1 block text-[11px] text-gray-500">
            Leave the box empty for a test with no sections. The short name is what ties each question to its section, so do not change it once questions are in.
          </span>
        </label>

        <p className="mt-3 text-[12px] text-gray-600">
          Web address: <span className="font-mono text-gray-800">{test.slug}</span> (set when the test was made).{" "}
          {test.isPublished ? "This test is published, so what you save here reaches students at once. Only the questions wait for Publish." : "Students see none of this until you publish the test."}
        </p>
      </SaveForm>

      <PublishBox
        testId={test.id}
        title={test.titleEn}
        isPublished={test.isPublished}
        version={test.version}
        draftCount={drafts.length}
        unpublishedChanges={unpublishedChanges}
        problems={problems}
        warnings={warnings}
      />

      <QuestionsPanel testId={test.id} sections={test.sections} drafts={drafts} topics={topics} editId={editId} />

      <ImportBox testId={test.id} slug={test.slug} sections={test.sections} draftCount={drafts.length} topics={topics} />

      {isAdmin && (
        <RowForm action={deleteTest} className="mt-6">
          <input type="hidden" name="test_id" value={test.id} />
          <PendingButton
            pendingLabel="Deleting…"
            confirm={`Delete the test "${test.titleEn}"?\n\nIts ${drafts.length} question${drafts.length === 1 ? "" : "s"} and every student's attempts and results for it go with it. This cannot be undone.`}
            className="text-[12px] font-semibold text-red-700 hover:underline disabled:opacity-60"
          >
            Delete this test
          </PendingButton>
        </RowForm>
      )}
    </>
  );
}

/** Where the test stands: what students have now, against what the draft below holds. */
function StatusLine({ test, draftCount, unpublishedChanges }: { test: CbtTest; draftCount: number; unpublishedChanges: boolean }) {
  const drafts = `${draftCount} draft question${draftCount === 1 ? "" : "s"}`;
  if (!test.isPublished) {
    return (
      <p className="mt-3 rounded border border-gray-300 bg-white px-4 py-2.5 text-[13px] text-gray-800">
        <b>Draft.</b> Students cannot see this test{test.version > 0 ? `; it was taken down after version ${test.version}` : ""}. {drafts}; publish to show the test to students.
      </p>
    );
  }
  const live = (
    <b>
      Published, version {test.version}, {test.questionCount} question{test.questionCount === 1 ? "" : "s"} live
      {test.publishedAt ? ` since ${formatDateTime(test.publishedAt)}` : ""}.
    </b>
  );
  return unpublishedChanges ? (
    <p className="mt-3 rounded border border-amber-300 bg-amber-50 px-4 py-2.5 text-[13px] text-amber-900">
      {live} The questions below are not what students see: {drafts}; publish to send your changes to students.
    </p>
  ) : (
    <p className="mt-3 rounded border border-green-300 bg-green-50 px-4 py-2.5 text-[13px] text-green-900">
      {live} Students see the questions below exactly as they stand.
    </p>
  );
}
