import { notFound } from "next/navigation";
import Link from "@/components/Link";
import { RemarkBox } from "@/components/admin/RemarkBox";
import { btn, card, Chip, Crumbs } from "@/components/admin/series/ui";
import { mayOpen, requirePanel } from "@/lib/auth";
import { reviewReady } from "@/lib/cbt/admin-store";
import { REVIEW_SETUP } from "@/lib/wt/counters";
import { loadPaperReview, SHEETS_CAP } from "@/lib/wt/paper-review";
import type { QuestionStat } from "@/lib/wt/question-stats";
import { remarkPaperStepAction } from "./actions";

/** As the rest of the panel: reading up to two thousand answer sheets, or one stretch of marking again, takes a moment on a busy database. */
export const maxDuration = 40;

function n(value: number): string {
  return value.toLocaleString("en-IN");
}

const h2 = "text-[15px] font-extrabold text-gray-900";

/**
 * Question by question, how the batch did on a practice paper.
 *
 * The page answers two questions. What should be gone over again: the
 * weakest question is first, with the wrong option chosen most beside it,
 * because which wrong answer they picked usually says what they
 * misunderstood. And is the key right: a question where a wrong option
 * clearly beats the right one is shown at the top, to be read again. Once
 * a wrong answer is put right, the attempts already handed in are marked
 * again from here.
 */
export default async function PaperAnalysisPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  // A paper's figures question by question, with no student's name in them: open to
  // whoever reads the results and to whoever corrects the papers. Each sees the way on that is theirs.
  const profile = await requirePanel();
  const mayEdit = mayOpen(profile.role, "papers");
  const maySeeResults = mayOpen(profile.role, "results");
  if (!mayEdit && !maySeeResults) notFound();
  const review = await loadPaperReview(slug);
  if (!review) notFound();
  const { paper, stats } = review;

  const ready = mayEdit ? await reviewReady() : false;
  const doubts = stats.filter((q) => q.doubt);
  const weak = stats.filter((q) => q.attempted > 0 && q.accuracy < 50).length;
  const capped = review.attempts > review.read;
  const older = review.read - review.counted;
  const paperHref = `/admin/papers/${paper.slug}`;
  const questionHref = (q: QuestionStat) => `${paperHref}?q=${q.id}#q-${q.id}`;

  return (
    <>
      <Crumbs
        items={
          mayEdit
            ? [{ href: "/admin/papers", label: "Practice papers" }, { href: paperHref, label: paper.name }, { label: "Question analysis" }]
            : [{ href: "/admin/results", label: "Results" }, { label: paper.name }, { label: "Question analysis" }]
        }
      />
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-xl font-bold text-gray-900">
          <span aria-hidden="true">📊 </span>Question analysis: {paper.name}
        </h1>
        <span className="ml-auto flex flex-wrap gap-2">
          {mayEdit && (
            <Link href={paperHref} className={btn}>
              <span aria-hidden="true">✏️ </span>Open the paper
            </Link>
          )}
          {maySeeResults && (
            <Link href={`${paperHref}/results`} className={btn}>
              <span aria-hidden="true">🧑‍🎓 </span>Student results
            </Link>
          )}
        </span>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Tile emoji="📝" label="Attempts in all" value={n(review.attempts)} note="Every attempt of this paper" />
        <Tile emoji="🔎" label="Counted here" value={n(review.counted)} note={capped ? `Of the newest ${n(review.read)} attempts` : "Attempts with their answers kept"} />
        <Tile emoji="❓" label="Questions" value={n(stats.length)} note={weak > 0 ? `${n(weak)} with under half right` : "None with under half right"} />
        <Tile emoji="⚠️" label="Answers to check" value={n(doubts.length)} note="A wrong option beats the right one" />
      </div>

      {capped && (
        <p className={`${card} mt-4 px-4 py-3 text-[13px] leading-relaxed text-gray-700`}>
          The figures below are of the <b>newest {n(review.read)} attempts</b>, of {n(review.attempts)} in all. That many settle how each question goes, and the page stays quick however many students sit
          the paper. (At most {n(SHEETS_CAP)} are read.)
        </p>
      )}
      {older > 0 && (
        <p className="mt-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-[12.5px] leading-relaxed text-amber-900">
          {n(older)} of the attempts read {older === 1 ? "is" : "are"} not counted here: recorded before each question&apos;s answer was kept, or on an earlier set of questions. New attempts all appear.
        </p>
      )}

      {review.counted === 0 ? (
        <p className={`${card} mt-4 px-4 py-6 text-center text-[13.5px] text-gray-600`}>No attempts to analyse yet. As students sit the paper, this page shows how each question went.</p>
      ) : (
        <>
          <section aria-labelledby="doubts" className="mt-7">
            <h2 id="doubts" className={h2}>
              <span aria-hidden="true">⚠️ </span>Answers worth a second look ({doubts.length})
            </h2>
            {doubts.length === 0 ? (
              <p className="mt-2 rounded-xl border border-green-300 bg-green-50 px-4 py-2.5 text-[13px] font-semibold text-green-800">
                ✓ No answer looks doubtful: on no question did a wrong option clearly beat the right one.
              </p>
            ) : (
              <>
                <p className="mt-1 text-[12.5px] leading-relaxed text-gray-600">
                  On these questions more students chose one wrong option than the right one. Read each one. If the answer on record is wrong, correct it on the paper, then mark the attempts again at
                  the foot of this page. If it is right, the question is simply a hard or a misleading one.
                </p>
                <ul className="mt-2 space-y-2">
                  {doubts.map((q) => (
                    <li key={q.id} className="rounded-xl border border-amber-300 bg-amber-50/60 px-4 py-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <Num value={q.position + 1} />
                        {q.topic && <Chip tone="navy">{q.topic}</Chip>}
                        <Chip tone="amber">A wrong option is chosen more than the right one</Chip>
                      </div>
                      {q.promptEn && <p className="mt-2 text-[13.5px] font-semibold leading-relaxed text-gray-900 [overflow-wrap:anywhere]">{q.promptEn}</p>}
                      <p className="mt-1.5 text-[13px] leading-relaxed text-gray-800">
                        The answer on record is <b>{String(q.answer)}</b>. Of the {n(q.attempted)} students who answered it, <b>{n(q.topWrong?.count ?? 0)}</b> chose <b>{String(q.topWrong?.option ?? "")}</b> and{" "}
                        {n(q.correct)} chose {String(q.answer)}.
                      </p>
                      {mayEdit && (
                        <p className="mt-2">
                          <Link href={questionHref(q)} className="text-[12.5px] font-bold text-[#0d2a6b] hover:underline">
                            <span aria-hidden="true">✏️ </span>Open question {q.position + 1} on the paper →
                          </Link>
                        </p>
                      )}
                    </li>
                  ))}
                </ul>
              </>
            )}
          </section>

          <section aria-labelledby="questions" className="mt-7">
            <h2 id="questions" className={h2}>
              <span aria-hidden="true">📉 </span>Every question ({stats.length}), the weakest first
            </h2>
            <p className="mt-1 text-[12.5px] text-gray-600">Right answers are a share of the students who answered the question; those who left it are counted beside it.</p>
            <div className={`${card} mt-2 overflow-x-auto`}>
              <table className="w-full min-w-[720px] border-collapse text-[13px]">
                <thead>
                  <tr className="border-b border-gray-200 bg-gray-50 text-left text-[11px] font-bold uppercase tracking-wide text-gray-500">
                    <th className="px-3 py-2">Q.</th>
                    <th className="px-3 py-2">Question</th>
                    <th className="px-3 py-2">Right</th>
                    <th className="px-3 py-2">Left it</th>
                    <th className="px-3 py-2">Answer</th>
                    <th className="px-3 py-2">Most common mistake</th>
                  </tr>
                </thead>
                <tbody>
                  {stats.map((q) => {
                    const low = q.attempted > 0 && q.accuracy < 50;
                    return (
                      <tr key={q.id} className={`border-b border-gray-100 align-top last:border-0 ${q.doubt ? "bg-amber-50/60" : low ? "bg-rose-50/50" : ""}`}>
                        <td className="px-3 py-2.5">
                          <Num value={q.position + 1} />
                        </td>
                        <td className="max-w-[440px] px-3 py-2.5 [overflow-wrap:anywhere]">
                          {q.promptEn || <span className="text-gray-400">(a picture question)</span>}
                          {q.topic && <span className="mt-1 block text-[11.5px] text-gray-500">{q.topic}</span>}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5">
                          <b className={`tabular-nums ${q.attempted === 0 ? "text-gray-400" : low ? "text-rose-700" : "text-green-700"}`}>{q.attempted === 0 ? "—" : `${q.accuracy.toFixed(0)}%`}</b>{" "}
                          <span className="ml-0.5 text-[12px] tabular-nums text-gray-500">
                            {n(q.correct)} of {n(q.attempted)}
                          </span>
                          {low && !q.doubt && (
                            <>
                              {" "}
                              <span className="ml-1 inline-block">
                                <Chip tone="red">Reteach</Chip>
                              </span>
                            </>
                          )}
                        </td>
                        <td className="px-3 py-2.5 tabular-nums text-gray-700">{n(q.skipped)}</td>
                        <td className="px-3 py-2.5 font-bold text-gray-900">{String(q.answer)}</td>
                        <td className="px-3 py-2.5 text-gray-700">
                          {q.topWrong ? (
                            <>
                              chose <b>{String(q.topWrong.option)}</b>: {n(q.topWrong.count)} time{q.topWrong.count === 1 ? "" : "s"}
                            </>
                          ) : (
                            "—"
                          )}
                          {q.doubt && (
                            <span className="mt-1 block">
                              <Chip tone="amber">⚠ Check the answer</Chip>
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}

      {mayEdit && (
        <section id="remark" aria-labelledby="remark-title" className={`${card} mt-7 scroll-mt-20 p-4 sm:p-5`}>
          <h2 id="remark-title" className={h2}>
            <span aria-hidden="true">🔁 </span>Mark the attempts again
          </h2>
          <p className="mt-1 max-w-3xl text-[12.5px] leading-relaxed text-gray-600">
            An attempt is marked when it is handed in. After you put a question&apos;s right answer right, attempts handed in before keep the marks they had. Marking again works each attempt out afresh
            from the answers the student gave, by the answers the paper has now. No student&apos;s answers change; only the marks, and with them the ranks and T-scores. A Full Mock scorecard already
            given keeps the marks it was given with.
          </p>
          {!ready ? (
            <p className="mt-3 rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-[13px] text-gray-700">
              <b>Not set up yet.</b> {REVIEW_SETUP}; marking again works from then on. Everything else on this page works without it.
            </p>
          ) : (
            <>
              {review.markable > 0 &&
                (review.stale > 0 ? (
                  <p className="mt-3 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-[13px] font-semibold text-amber-900" role="status">
                    ⚠ {n(review.stale)} of the newest {n(review.markable)} attempts have marks that no longer match the answers on the paper. Check what would change, then mark the attempts again.
                  </p>
                ) : (
                  <p className="mt-3 rounded-lg border border-green-300 bg-green-50 px-3 py-2 text-[13px] font-semibold text-green-800" role="status">
                    ✓ The marks of the newest {n(review.markable)} attempt{review.markable === 1 ? "" : "s"} all match the answers on the paper. Nothing looks out of date.
                  </p>
                ))}
              <div className="mt-3">
                <RemarkBox
                  step={remarkPaperStepAction.bind(null, paper.id)}
                  finished={review.attempts}
                  byWhat="the answers the paper has now"
                  skippedNote="recorded before each question's answer was kept, or on an earlier set of questions, so there is nothing to mark them by."
                />
              </div>
            </>
          )}
        </section>
      )}
    </>
  );
}

function Tile({ emoji, label, value, note }: { emoji: string; label: string; value: string; note: string }) {
  return (
    <div className={`${card} px-4 py-3`}>
      <p className="text-[11px] font-bold uppercase tracking-wide text-gray-500">
        <span aria-hidden="true">{emoji} </span>
        {label}
      </p>
      <p className="mt-1 text-[24px] font-extrabold leading-none tabular-nums text-[#0d2a6b]">{value}</p>
      <p className="mt-1.5 text-[11.5px] leading-snug text-gray-500">{note}</p>
    </div>
  );
}

/** A question's number, in the navy square the review pages use. */
function Num({ value }: { value: number }) {
  return (
    <span className="inline-flex h-7 min-w-[30px] items-center justify-center rounded-lg bg-[#0d2a6b] px-1.5 text-[12px] font-extrabold tabular-nums text-white">
      <span className="sr-only">Question </span>
      {value}
    </span>
  );
}
