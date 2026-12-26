import type { ExamSpec } from "@/lib/exam/types";
import type { MockResultRow } from "./MockResultsTable";

/**
 * Every scorecard of a Full Mock of an exam other than ALP (Station
 * Master): the tests under their own names, a test that is not marked as
 * "Taken · not marked", and no mark out of 30. ALP's table is the file
 * beside this one and is not touched.
 */
export function HallMockResultsTable({ rows, exam }: { rows: MockResultRow[]; exam: ExamSpec }) {
  const tests = exam.tests.slice().sort((a, b) => a.order - b.order);
  const cell = "border border-gray-300 px-2 py-1.5";
  return (
    <div className="mt-4 overflow-x-auto">
      <table className="w-full border-collapse text-[12px]">
        <thead>
          <tr className="bg-gray-100 text-left text-gray-700">
            <th className={cell}>Rank</th>
            <th className={cell}>Name</th>
            <th className={cell}>Mobile</th>
            <th className={cell}>Date</th>
            {tests.map((t) => (
              <th key={t.key} className={cell}>
                Test {t.order} · {t.title.replace(" Test", "")}
              </th>
            ))}
            <th className={cell}>Composite T</th>
            <th className={cell}>Qualified</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className={r.latest ? "bg-white" : "bg-gray-50 text-gray-500"}>
              <td className={`${cell} tabular-nums`}>{r.latest && r.rank ? r.rank : ""}</td>
              <td className={`${cell} font-semibold`}>{r.name}</td>
              <td className={`${cell} tabular-nums`}>{r.phone}</td>
              <td className={`${cell} whitespace-nowrap`}>{r.when}</td>
              {tests.map((t) => {
                const own = r.tests.find((x) => x.battery === t.key);
                return (
                  <td key={t.key} className={`${cell} tabular-nums`}>
                    {!own ? "—" : !t.scored ? "Taken · not marked" : `${own.marks}/${own.total} · T ${own.tScore === null ? "pending" : own.tScore.toFixed(1)}`}
                  </td>
                );
              })}
              <td className={`${cell} font-semibold tabular-nums`}>{r.composite === null ? "—" : r.composite.toFixed(1)}</td>
              <td className={`${cell} font-semibold ${r.qualified === null ? "text-gray-500" : r.qualified ? "text-green-700" : "text-red-700"}`}>{r.qualified === null ? "Pending" : r.qualified ? "Yes" : "No"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
