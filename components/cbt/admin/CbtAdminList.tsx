import Link from "@/components/Link";
import { AdminNotice } from "@/components/admin/AdminNotice";
import { SaveForm } from "@/components/admin/SaveForm";
import { formatDateTime } from "@/lib/format-time";
import { negativeLabel } from "@/lib/cbt/score";
import type { CbtAdminListItem } from "@/lib/cbt/admin-store";
import { createTest } from "@/app/admin/(panel)/cbt/actions";

const field = "w-full rounded border border-gray-400 px-3 py-2 text-[13px]";
const cell = "border border-gray-300 px-3 py-2";

/**
 * The CBT tests page of the panel: every test with where it stands, and
 * the short form that starts a new one. It draws what it is given and
 * reads nothing itself, so the local preview can show it with sample tests.
 */
export function CbtAdminList({ items, error }: { items: CbtAdminListItem[]; error?: string }) {
  const published = items.filter((item) => item.test.isPublished).length;
  return (
    <>
      <h1 className="text-xl font-bold text-gray-900">CBT practice tests</h1>
      <p className="mt-1 text-[13px] text-gray-600">
        Ordinary question papers in English and Hindi: four options, a mark for a right answer and a part of a mark off for a wrong one.
        A test stays a draft, hidden from students, until you publish it. {items.length} test{items.length === 1 ? "" : "s"} · {published} published · {items.length - published} draft.
      </p>

      <AdminNotice error={error} />

      <SaveForm action={createTest} submitLabel="Create the test" className="mt-4 rounded border border-indigo-200 bg-indigo-50 p-4">
        <h2 className="text-[13px] font-bold uppercase tracking-wide text-gray-500">New test</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-[minmax(0,2fr)_120px_minmax(0,1fr)]">
          <label className="block">
            <span className="mb-1 block text-[12px] font-semibold text-gray-700">Title (in English)</span>
            <input name="title_en" required maxLength={150} placeholder="ALP CBT-2 Part A: Practice Set 1" className={`${field} bg-white`} />
          </label>
          <label className="block">
            <span className="mb-1 block text-[12px] font-semibold text-gray-700">Time (minutes)</span>
            <input name="duration_min" type="number" min={1} max={300} defaultValue={90} required className={`${field} bg-white`} />
          </label>
          <label className="block">
            <span className="mb-1 block text-[12px] font-semibold text-gray-700">Web address (blank: from the title)</span>
            <input name="slug" maxLength={80} placeholder="alp-cbt-2-part-a-practice-1" className={`${field} bg-white`} />
          </label>
        </div>
        <p className="mt-2 text-[11px] text-gray-600">
          A new test starts as a draft with no questions. Its Hindi title, sections, marking and questions are filled in on the next page.
        </p>
      </SaveForm>

      <div className="mt-5 overflow-x-auto">
        <table className="w-full border-collapse text-[13px]">
          <thead>
            <tr className="bg-gray-100 text-left text-gray-700">
              <th className={cell}>Test</th>
              <th className={cell}>Questions</th>
              <th className={cell}>Time</th>
              <th className={cell}>Marking</th>
              <th className={cell}>For</th>
              <th className={cell}>Status</th>
              <th className={cell}>Attempts</th>
              <th className={cell} />
            </tr>
          </thead>
          <tbody>
            {items.length === 0 && (
              <tr>
                <td colSpan={8} className={`${cell} py-6 text-center text-gray-500`}>
                  No tests yet. Create the first one above.
                </td>
              </tr>
            )}
            {items.map(({ test, draftCount, finished }) => {
              const minus = negativeLabel(test);
              return (
                <tr key={test.id} className="bg-white even:bg-gray-50">
                  <td className={cell}>
                    <Link href={`/admin/cbt/${test.id}`} className="font-semibold text-rrb-banner hover:underline">
                      {test.titleEn}
                    </Link>
                    {test.titleHi && (
                      <span className="block text-[12px] text-gray-600" lang="hi">
                        {test.titleHi}
                      </span>
                    )}
                    <span className="block text-[11px] text-gray-500">
                      {test.group ? `${test.group} · ` : ""}
                      {test.slug}
                    </span>
                  </td>
                  <td className={`${cell} tabular-nums`}>
                    {draftCount}
                    {test.isPublished && test.questionCount !== draftCount && <span className="block text-[11px] text-amber-800">students see {test.questionCount}</span>}
                  </td>
                  <td className={`${cell} whitespace-nowrap`}>{test.durationMin} min</td>
                  <td className={`${cell} whitespace-nowrap`}>
                    +{test.marksRight}
                    {minus ? ` / −${minus}` : " / no minus"}
                  </td>
                  <td className={cell}>{test.access === "paid" ? "Package holders" : "Every student"}</td>
                  <td className={cell}>
                    <span className={`whitespace-nowrap rounded px-2 py-0.5 text-[11px] font-semibold ${test.isPublished ? "bg-green-100 text-green-800" : "bg-gray-200 text-gray-700"}`}>
                      {test.isPublished ? `Published v${test.version}` : "Draft"}
                    </span>
                    {test.isPublished && test.publishedAt && <span className="mt-1 block text-[11px] text-gray-500">{formatDateTime(test.publishedAt)}</span>}
                  </td>
                  <td className={`${cell} tabular-nums`}>{finished}</td>
                  <td className={cell}>
                    <Link href={`/admin/cbt/${test.id}`} className="font-semibold text-rrb-banner hover:underline">
                      Open
                    </Link>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}
