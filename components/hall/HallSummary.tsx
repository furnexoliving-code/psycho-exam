import { groupLabel, otherTest } from "@/lib/exam/others";
import type { MockSummaryTest } from "@/lib/wt/mock";

/**
 * The Exam Summary of the hall of an exam other than ALP (Station Master),
 * in a break and after the last test: each test under its group label,
 * with one table of seven columns for a test that has been taken. Nothing
 * here is marked for review on this screen, so those two columns are 0.
 * ALP's summary (components/wt/ExamSummary.tsx) is another file.
 */

const HEADS = ["Section Name", "No. of Questions", "Answered", "Not Answered", "Marked for Review", "Answered & Marked for Review (will also be evaluated)", "Not Visited"];

/** The label of a test's group, as the hall prints it. */
function labelOf(test: MockSummaryTest): string {
  const own = otherTest(test.battery);
  return own ? groupLabel(own) : `${test.title} ${test.hindi}`.trim();
}

function Table({ rows }: { rows: MockSummaryTest["rows"] }) {
  const cell = "border border-[#999999] px-2 py-1.5";
  return (
    <div className="mt-2 overflow-x-auto">
      <table className="w-full min-w-[640px] border-collapse text-center text-[13px] text-[#222222]">
        <thead>
          <tr className="bg-[#cfe3f5]">
            {HEADS.map((h) => (
              <th key={h} className={`${cell} font-semibold`}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const notVisited = r.notVisited ?? 0;
            return (
              <tr key={r.name} className="bg-white">
                <td className={cell}>{r.name}</td>
                <td className={cell}>{r.total}</td>
                <td className={cell}>{r.answered}</td>
                <td className={cell}>{Math.max(0, r.total - r.answered - notVisited)}</td>
                <td className={cell}>0</td>
                <td className={cell}>0</td>
                <td className={cell}>{notVisited}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/**
 * In a break: the test just finished first ("Current Group"), then the
 * earlier ones ("Attempted Group"), then the ones still to come. `current`
 * is the number of the test just finished.
 */
export function HallBreakSummary({ tests, current }: { tests: MockSummaryTest[]; current: number }) {
  const now = tests.find((t) => t.battery === current && t.status === "done");
  const earlier = tests.filter((t) => t.status === "done" && t !== now);
  const later = tests.filter((t) => t.status === "pending");
  const label = "text-[14px] font-semibold text-[#222222]";
  return (
    <div className="space-y-4">
      {now && (
        <div>
          <p className={label}>
            <span lang="mul">{labelOf(now)}</span> : ( Current Group )
          </p>
          <Table rows={now.rows} />
        </div>
      )}
      {earlier.map((t) => (
        <div key={t.battery}>
          <p className={label}>
            <span lang="mul">{labelOf(t)}</span> : ( Attempted Group ; View not allowed; Edit not allowed)
          </p>
          <Table rows={t.rows} />
        </div>
      ))}
      {later.map((t) => (
        <p key={t.battery} className={label}>
          <span lang="mul">{labelOf(t)}</span> : ( Yet to attempt )
        </p>
      ))}
    </div>
  );
}

/** After the last test: every test in order, each with its table and no note. */
export function HallFinalSummary({ tests }: { tests: MockSummaryTest[] }) {
  return (
    <div className="space-y-4">
      {tests.map((t) => (
        <div key={t.battery}>
          <p className="text-[14px] font-semibold text-[#222222]">
            <span lang="mul">{labelOf(t)}</span> :
          </p>
          {t.status === "done" && <Table rows={t.rows} />}
        </div>
      ))}
    </div>
  );
}
