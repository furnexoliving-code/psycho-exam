import Link from "next/link";
import { AdminNotice } from "@/components/admin/AdminNotice";
import type { ExamSpec } from "@/lib/exam/types";
import { NOT_READY, stationMasterReady } from "@/lib/hall/ready";
import { seriesSettings } from "@/lib/settings";
import type { PaperSummary } from "@/lib/wt/db";
import { NewHallPaperForm, type NewPaperChoice } from "./NewHallPaperForm";

/**
 * The tab of an exam other than ALP (Station Master, Section Controller) on
 * Test papers: the form that makes a paper, and under it the five tests in
 * the hall's order, each with its papers.
 *
 * Until supabase/station-master.sql has been run it shows the one sentence
 * that says so and nothing else, since no such paper can be made or kept
 * before that.
 */
export async function HallPapersAdminView({ exam, papers, error, saved }: { exam: ExamSpec; papers: PaperSummary[]; error?: string; saved?: string }) {
  const [ready, series] = await Promise.all([stationMasterReady(), seriesSettings()]);
  if (!ready) {
    return (
      <p role="alert" className="max-w-3xl rounded border border-amber-300 bg-amber-50 px-4 py-3 text-[13px] leading-relaxed text-amber-900">
        {NOT_READY}
      </p>
    );
  }

  const tests = exam.tests.map((test) => {
    const kinds = exam.kinds.filter((kind) => kind.test === test.key);
    return { test, kinds, papers: papers.filter((paper) => kinds.some((kind) => kind.id === paper.category)) };
  });
  const choices: NewPaperChoice[] = tests.flatMap(({ test, kinds }) =>
    kinds.map((kind) => ({ kind: kind.id, label: `Test ${test.order} · ${test.title}`, title: test.title, instructionMin: kind.starts.instructionMin, testMin: kind.starts.testMin, ...(kind.shape === "memory" ? { clockByParts: true } : {}) })),
  );
  const published = papers.filter((paper) => paper.isPublished).length;

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Test papers</h1>
          <p className="mt-1 text-[13px] text-gray-600">
            {papers.length} paper{papers.length === 1 ? "" : "s"} · {published} published · {papers.length - published} draft, across the 5 tests of {exam.short}.
          </p>
        </div>
        <nav className="flex flex-wrap gap-1.5" aria-label="Jump to a test">
          {tests.map(({ test, papers: mine }) => (
            <a key={test.key} href={`#test-${test.order}`} className="rounded-full border border-gray-300 bg-white px-3 py-1 text-[12px] font-semibold text-gray-700 hover:border-indigo-700 hover:text-indigo-800">
              Test {test.order} <span className="text-gray-400">· {mine.length}</span>
            </a>
          ))}
        </nav>
      </div>

      <AdminNotice error={error} saved={saved} />

      {/* Such an exam reaches students only through the test series. Said while their pages still work the old way. */}
      {!series.students && (
        <p className="mt-4 rounded border border-amber-300 bg-amber-50 px-4 py-2.5 text-[13px] leading-relaxed text-amber-900">
          Students can open {exam.short} only after the student pages are moved to Test Series (Test Series, then Move students to the series). Until then these papers stay
          hidden from students.
        </p>
      )}

      {/* What can be done today, said whichever way the student pages work. */}
      <p className="mt-3 max-w-3xl text-[13px] leading-relaxed text-gray-600">
        Make a paper, add its questions, preview it, then publish it from the paper&apos;s own page. A published paper reaches students through the {exam.short} test series,
        never through ALP&apos;s lists.
      </p>

      {/* The key makes the form anew on another exam's tab, so that it never holds a test of the tab that was open before. */}
      <NewHallPaperForm key={exam.id} exam={exam.id} choices={choices} />

      {tests.map(({ test, papers: mine }) => (
        <section key={test.key} id={`test-${test.order}`} className="mt-5 scroll-mt-4 rounded border border-gray-300 bg-white">
          <div className="flex flex-wrap items-center gap-3 px-4 py-3">
            <h2 className="text-[14px] font-bold text-gray-900">
              Test {test.order} · {test.title}{" "}
              <span className="font-normal text-gray-500" lang="hi">
                / {test.hindi}
              </span>
            </h2>
            <span className="text-[12px] text-gray-500">{mine.length === 0 ? "no paper yet" : `${mine.length} paper${mine.length === 1 ? "" : "s"}`}</span>
            {!test.scored && <span className="rounded bg-gray-200 px-2 py-0.5 text-[11px] font-semibold text-gray-700">Not marked</span>}
          </div>
          <div className="border-t border-gray-200 px-4 pb-4">
            {mine.length === 0 ? (
              <p className="mt-3 rounded border border-dashed border-gray-300 px-4 py-3 text-center text-[12px] text-gray-500">
                No paper here yet. Use{" "}
                <a href="#new-paper" className="font-semibold text-indigo-800 underline">
                  New paper
                </a>{" "}
                at the top and choose Test {test.order} · {test.title}.
              </p>
            ) : (
              <PaperTable papers={mine} />
            )}
          </div>
        </section>
      ))}
    </>
  );
}

function PaperTable({ papers }: { papers: PaperSummary[] }) {
  return (
    <div className="mt-3 overflow-x-auto">
      <table className="w-full border-collapse text-[13px]">
        <thead>
          <tr className="bg-rrb-banner text-left text-white">
            {/* The narrow columns have a set width, so that the five tables of the page stand in line with one another. */}
            <th className="border border-gray-300 px-3 py-2">Paper</th>
            <th className="w-[104px] border border-gray-300 px-3 py-2">Questions</th>
            <th className="w-[118px] border border-gray-300 px-3 py-2">Instructions</th>
            <th className="w-[104px] border border-gray-300 px-3 py-2">Test time</th>
            <th className="w-[150px] border border-gray-300 px-3 py-2">Status</th>
            <th className="w-[150px] border border-gray-300 px-3 py-2" />
          </tr>
        </thead>
        <tbody>
          {papers.map((paper) => (
            <tr key={paper.id} className="bg-white even:bg-gray-50">
              <td className="border border-gray-300 px-3 py-2">
                <div className="font-semibold text-gray-900">{paper.displayName}</div>
                <div className="text-[11px] text-gray-500">{paper.slug}</div>
              </td>
              <td className="border border-gray-300 px-3 py-2 tabular-nums">{paper.questionCount}</td>
              <td className="border border-gray-300 px-3 py-2">{paper.instructionTimeMin} min</td>
              <td className="border border-gray-300 px-3 py-2">{paper.timeLimitMin} min</td>
              <td className="border border-gray-300 px-3 py-2">
                <span className={`rounded px-2 py-0.5 text-[11px] font-semibold ${paper.isPublished ? "bg-green-100 text-green-800" : "bg-gray-200 text-gray-700"}`}>
                  {paper.isPublished ? "Published" : "Draft"}
                  {paper.mockOnly ? " · Mock only" : ""}
                </span>
              </td>
              <td className="border border-gray-300 px-3 py-2">
                <div className="flex items-center gap-4">
                  <Link href={`/admin/papers/${paper.slug}`} className="font-semibold text-rrb-banner hover:underline">
                    Open
                  </Link>
                  <Link
                    href={`/admin/preview/${paper.slug}`}
                    target="_blank"
                    className="text-[12px] font-semibold text-gray-700 hover:underline"
                    title="See the paper as a student will see it. Opens in a new tab; nothing is saved."
                  >
                    Preview
                  </Link>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
