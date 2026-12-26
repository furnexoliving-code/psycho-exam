import Link from "@/components/Link";
import { otherExamOfKind, otherKind, otherTest } from "@/lib/exam/others";
import { formatDateTime } from "@/lib/format-time";
import { tScoresOf } from "@/lib/wt/cohorts";
import { listPublishedPapersOfEveryExam } from "@/lib/wt/db";
import type { PastAttemptRow } from "@/lib/wt/history";

/**
 * On the admin's page of one student: the papers they sat of an exam other
 * than ALP (Station Master), one block per exam, under ALP's own part of
 * the page. ALP's part counts by its five batteries and is not touched.
 *
 * A test that is not marked shows "Not marked": no marks, no T-score.
 * Nothing is drawn for a student who has sat no such paper.
 */
export async function HallAttemptsBlock({ attempts, admin }: { attempts: PastAttemptRow[]; admin: boolean }) {
  const mine = attempts.filter((a) => otherKind(a.category));
  if (mine.length === 0) return null;

  const idBySlug = new Map((await listPublishedPapersOfEveryExam()).map((p) => [p.slug, p.id]));
  const scored = (a: PastAttemptRow) => otherTest(otherKind(a.category)?.test)?.scored !== false;
  // Only the marked ones are measured: an unmarked sitting holds 0 marks, and a T-score of that would mean nothing.
  const marked = mine.filter(scored);
  const ts = await tScoresOf(marked.map((a) => ({ paperId: idBySlug.get(a.paperSlug) ?? "", marks: a.marks, total: a.total })));
  const tOf = new Map(marked.map((a, i) => [a.id, ts[i] ?? null]));

  const exams = [...new Map(mine.map((a) => [otherExamOfKind(a.category)!.id, otherExamOfKind(a.category)!])).values()];
  const cell = "border border-gray-300 px-2 py-1.5";

  return (
    <div className="mt-4 space-y-4">
      {exams.map((exam) => {
        const rows = mine.filter((a) => otherExamOfKind(a.category)?.id === exam.id);
        return (
          <section key={exam.id} className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
            <h2 className="text-[14px] font-bold text-gray-900">
              {exam.short} <span className="font-normal text-gray-500">· every paper sat, newest first, with the T-score it earns today</span>
            </h2>
            <div className="mt-2 max-h-[480px] overflow-auto">
              <table className="w-full border-collapse text-[12px]">
                <thead className="sticky top-0">
                  <tr className="bg-gray-100 text-left text-gray-700">
                    <th className={cell}>Paper</th>
                    <th className={cell}>Test</th>
                    <th className={cell}>When</th>
                    <th className={cell}>Marks</th>
                    <th className={cell}>Attempted</th>
                    <th className={cell}>T</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((a) => {
                    const test = otherTest(otherKind(a.category)?.test);
                    const isMarked = scored(a);
                    const t = tOf.get(a.id) ?? null;
                    return (
                      <tr key={a.id} className="bg-white even:bg-gray-50">
                        <td className={`${cell} font-semibold text-gray-900`}>
                          {admin && isMarked && a.paperSlug ? (
                            <Link href={`/admin/papers/${a.paperSlug}/results`} className="text-rrb-banner hover:underline">
                              {a.paperName}
                            </Link>
                          ) : (
                            a.paperName
                          )}
                        </td>
                        <td className={cell}>{test ? `Test ${test.order} · ${test.title}` : "—"}</td>
                        <td className={`${cell} whitespace-nowrap`}>{formatDateTime(a.submittedAt)}</td>
                        <td className={`${cell} tabular-nums`}>{isMarked ? `${a.marks} / ${a.total}` : <span className="text-gray-500">Not marked</span>}</td>
                        <td className={`${cell} tabular-nums`}>
                          {a.attempted} / {a.total}
                        </td>
                        <td className={`${cell} font-semibold tabular-nums ${t === null ? "text-gray-400" : "text-gray-900"}`}>{t === null ? "—" : t.toFixed(1)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        );
      })}
    </div>
  );
}
