import Link from "next/link";
import { SaveForm } from "@/components/admin/SaveForm";
import { PendingButton } from "@/components/admin/PendingButton";
import { otherKind } from "@/lib/exam/others";
import type { ExamSpec } from "@/lib/exam/types";
import { indianLocalInput } from "@/lib/format-time";
import { seriesSettings } from "@/lib/settings";
import type { PaperSummary } from "@/lib/wt/db";
import { mockMinutes, mockStatus, type MockPaper, type MockTest } from "@/lib/wt/mock";
import { deleteMock, saveMock } from "../actions";

/**
 * The editor of a Full Mock of an exam other than ALP (Station Master):
 * one paper for each test of that exam, in the hall's order, then the same
 * rules as any mock. ALP's own editor is the page beside this file and is
 * not touched; the same two actions save and delete both.
 */
export async function HallMockBuilder({ slug, exam, mock, chosen, papers, admin, error }: { slug: string; exam: ExamSpec; mock: MockTest; chosen: MockPaper[]; papers: PaperSummary[]; admin: boolean; error?: string }) {
  const chosenByTest = new Map(chosen.map((p) => [p.battery, p.id]));
  const status = mockStatus(mock);
  const minutes = mockMinutes(mock, chosen);
  const tests = exam.tests.slice().sort((a, b) => a.order - b.order);
  const marked = tests.filter((t) => t.scored).length;
  const unmarked = tests.filter((t) => !t.scored);
  const oldWay = !(await seriesSettings()).students;
  const field = "w-full rounded border border-gray-400 px-3 py-2 text-[13px]";
  const label = "mb-1 block text-[12px] font-semibold text-gray-700";

  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <Link href="/admin/mocks" className="text-[13px] font-semibold text-rrb-banner hover:underline">← Full Mocks</Link>
        <h1 className="text-xl font-bold text-gray-900">{mock.name}</h1>
        <span className="rounded bg-teal-100 px-2 py-0.5 text-[11px] font-semibold text-teal-800">{exam.short}</span>
        <span className={`rounded px-2 py-0.5 text-[11px] font-semibold ${status === "live" ? "bg-green-100 text-green-800" : status === "scheduled" ? "bg-blue-100 text-blue-800" : "bg-gray-200 text-gray-700"}`}>
          {status === "live" ? "● Live" : status[0].toUpperCase() + status.slice(1)}
        </span>
        {admin && (
          <Link href={`/admin/mocks/${slug}/results`} className="ml-auto rounded border border-gray-400 bg-white px-4 py-1.5 text-[12px] font-semibold text-gray-800 hover:bg-gray-100">
            Results
          </Link>
        )}
        {mock.isPublished && (
          <Link href={`/mock/${slug}`} className="rounded border border-gray-400 bg-white px-4 py-1.5 text-[12px] font-semibold text-gray-800 hover:bg-gray-100" target="_blank">
            Sit it for real ↗
          </Link>
        )}
      </div>
      {error && <p role="alert" className="mt-3 rounded border border-red-300 bg-red-50 px-4 py-2 text-[13px] text-red-800">{error}</p>}
      {oldWay && (
        <p className="mt-3 rounded border border-amber-300 bg-amber-50 px-4 py-2 text-[13px] text-amber-900">
          Students can open {exam.short} only after the student pages are moved to Test Series (Test Series, then Move students to the series). Until then this mock stays hidden from students, published or not.
        </p>
      )}

      <SaveForm action={saveMock} submitLabel="Save the mock" className="mt-4 rounded border border-gray-300 bg-white p-5">
        <input type="hidden" name="slug" value={slug} />

        <h2 className="text-[13px] font-bold uppercase tracking-wide text-gray-500">Step 1 · The {tests.length} tests, in the hall&apos;s order</h2>
        <p className="mt-1 text-[12px] text-gray-600">
          One paper for each test of {exam.name}. Only a published paper with questions can go into a published mock. Prefer papers marked <b>MOCK ONLY</b> (tick &ldquo;Keep for Full Mocks only&rdquo; in the paper&apos;s settings): students cannot practise those,
          so the mock tests them fresh.
        </p>
        <table className="mt-3 w-full border-collapse text-[13px]">
          <thead>
            <tr className="bg-gray-100 text-left text-gray-700">
              <th className="px-3 py-2 font-semibold">#</th>
              <th className="px-3 py-2 font-semibold">Test</th>
              <th className="px-3 py-2 font-semibold">Paper</th>
            </tr>
          </thead>
          <tbody>
            {tests.map((test) => {
              const options = papers.filter((p) => otherKind(p.category)?.test === test.key);
              return (
                <tr key={test.key} className="border-t border-gray-200">
                  <td className="px-3 py-2 font-bold text-gray-700">{test.order}</td>
                  <td className="px-3 py-2 font-semibold text-gray-900">
                    {test.title}
                    {!test.scored && <span className="ml-2 rounded bg-gray-100 px-2 py-0.5 text-[11px] font-semibold text-gray-600">Not marked</span>}
                  </td>
                  <td className="px-3 py-2">
                    <select key={chosenByTest.get(test.key) ?? ""} name={`paper_${test.key}`} defaultValue={chosenByTest.get(test.key) ?? ""} className="w-full max-w-md rounded border border-gray-400 px-3 py-2 text-[13px]">
                      <option value="">— not in this mock —</option>
                      {options.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.displayName} · {p.questionCount} Q · {p.instructionTimeMin}+{p.timeLimitMin} min{p.mockOnly ? " · MOCK ONLY" : " · also in practice"}{p.isPublished ? "" : " · DRAFT"}
                        </option>
                      ))}
                    </select>
                    {options.length === 0 && <span className="mt-1 block text-[11px] text-amber-800">No paper of this test yet. Make one under Test Papers, {exam.short}.</span>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <p className="mt-2 text-[12px] text-gray-600">
          As saved: <strong>{chosen.length} tests · about {minutes} minutes</strong> with the breaks. Save to update this line.
        </p>
        {unmarked.length > 0 && (
          <p className="mt-1 text-[12px] text-gray-600">
            The {unmarked.map((t) => t.title).join(", ")} is taken and its answers are saved. It is not marked and not counted in the result.
          </p>
        )}

        <h2 className="mt-6 text-[13px] font-bold uppercase tracking-wide text-gray-500">Step 2 · When it runs, and the rules</h2>
        <div className="mt-3 grid gap-4 sm:grid-cols-3">
          <label className="block">
            <span className={label}>Name</span>
            <input name="name" required defaultValue={mock.name} className={field} />
          </label>
          <label className="block">
            <span className={label}>Opens (India time)</span>
            <input name="opens_at" type="datetime-local" defaultValue={indianLocalInput(mock.opensAt)} className={field} />
            <span className="mt-1 block text-[11px] text-gray-500">Blank: open as soon as published.</span>
          </label>
          <label className="block">
            <span className={label}>Closes (India time)</span>
            <input name="closes_at" type="datetime-local" defaultValue={indianLocalInput(mock.closesAt)} className={field} />
            <span className="mt-1 block text-[11px] text-gray-500">Blank: stays open.</span>
          </label>
          <label className="block">
            <span className={label}>Break between the tests (minutes)</span>
            <input name="gap_min" type="number" min={0} max={30} defaultValue={mock.gapMin} className={field} />
            <span className="mt-1 block text-[11px] text-gray-500">The hall gives 1 minute.</span>
          </label>
          <label className="block">
            <span className={label}>Attempts per student</span>
            <input name="max_attempts" type="number" min={1} max={100} defaultValue={mock.maxAttempts ?? ""} placeholder="no limit" className={field} />
          </label>
          <label className="block">
            <span className={label}>Qualify: T-score needed in every marked test</span>
            <input name="cut_off_tscore" type="number" step="0.1" min={0} max={100} defaultValue={mock.cutOffT} className={field} />
            <span className="mt-1 block text-[11px] text-gray-500">Asked of each of the {marked} marked tests.</span>
          </label>
          <label className="block">
            <span className={label}>Order in the list</span>
            <input name="sort_order" type="number" defaultValue={mock.sortOrder} className={field} />
          </label>
        </div>

        <h2 className="mt-6 text-[13px] font-bold uppercase tracking-wide text-gray-500">Step 3 · Publish</h2>
        <label className="mt-2 flex items-center gap-2 text-[13px] text-gray-800">
          <input type="checkbox" name="is_published" defaultChecked={mock.isPublished} className="h-4 w-4" />
          Published: students of the {exam.short} test series see it under Full Mocks (within the window above)
        </label>
        <label className="mt-2 flex items-center gap-2 text-[13px] text-gray-800">
          <input type="checkbox" name="is_free" defaultChecked={mock.isFree} className="h-4 w-4" />
          Free mock: open to every signed-in student of the series without a package
        </label>
      </SaveForm>

      {admin && (
        <form action={deleteMock} className="mt-6">
          <input type="hidden" name="slug" value={slug} />
          <PendingButton
            pendingLabel="Deleting…"
            confirm={`Delete "${mock.name}"?\n\nEvery student's scorecard for it goes with it. The papers themselves stay. This cannot be undone.`}
            className="rounded border border-red-300 bg-white px-4 py-1.5 text-[12px] font-semibold text-red-700 hover:bg-red-50 disabled:opacity-60"
          >
            Delete this mock
          </PendingButton>
        </form>
      )}
    </>
  );
}
