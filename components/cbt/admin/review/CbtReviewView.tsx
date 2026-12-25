import Link from "@/components/Link";
import { RemarkBox } from "@/components/admin/RemarkBox";
import { ActForm, AskButton } from "@/components/admin/series/RowsForm";
import { btn, card, Chip, Crumbs } from "@/components/admin/series/ui";
import { RichText } from "@/components/cbt/RichText";
import type { CbtReviewData, ReviewQuestion } from "@/lib/cbt/review";
import { groupFigures, type GroupFigures } from "@/lib/cbt/review-math";
import { OPTION_LETTERS, RANK_MIN } from "@/lib/cbt/rules";
import { pick, sectionName } from "@/lib/cbt/score";
import type { CbtTest } from "@/lib/cbt/types";
import { REVIEW_SETUP } from "@/lib/wt/counters";
import { remarkStepAction, reviewAction } from "@/app/admin/(panel)/cbt/[id]/review/actions";
import { Bar, ReviewQuestions, Shares } from "./ReviewQuestions";

/**
 * The review of one CBT test in the panel: how many sat it and how they
 * scored, the answers that look doubtful, every question from the
 * toughest down, how each topic and section went, and the marking of
 * attempts again after an answer was put right. It draws what it is
 * given and reads nothing itself.
 */

function n(value: number): string {
  return value.toLocaleString("en-IN");
}

/** A score as it is written: a true minus sign, and no trailing zeros. */
function score(value: number | null): string {
  if (value === null) return "—";
  return String(Math.round(value * 100) / 100).replace("-", "−");
}

const h2 = "text-[15px] font-extrabold text-gray-900";

function Head({ test, here }: { test?: CbtTest; here: string }) {
  return (
    <>
      <Crumbs items={[{ href: "/admin/cbt", label: "CBT tests" }, ...(test ? [{ href: `/admin/cbt/${test.id}`, label: test.titleEn }] : []), { label: here }]} />
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-xl font-bold text-gray-900">
          <span aria-hidden="true">📊 </span>
          {test ? `Review: ${test.titleEn}` : "Review a CBT test"}
        </h1>
        {test && (
          <>
            <Chip tone={test.isPublished ? "green" : "gray"}>{test.isPublished ? `Published v${test.version}` : test.version > 0 ? `Taken down (was v${test.version})` : "Draft"}</Chip>
            <span className="ml-auto flex flex-wrap gap-2">
              <Link href={`/admin/cbt/${test.id}`} className={btn}>
                ✏️ Open the editor
              </Link>
              {test.isPublished && (
                <Link href={`/cbt/${test.slug}`} target="_blank" className={btn}>
                  See the students&apos; page ↗
                </Link>
              )}
            </span>
          </>
        )}
      </div>
    </>
  );
}

/** The page before it has anything to show: the SQL file is not run, or the test was never published. */
export function CbtReviewSetup({ id, test }: { id: string; test?: CbtTest }) {
  return (
    <>
      <Head test={test} here="Review" />
      {test ? (
        <p className={`${card} mt-4 max-w-2xl px-4 py-4 text-[13.5px] leading-relaxed text-gray-700`}>
          <b>This test has not been published yet,</b> so no student has sat it and there is nothing to review. Publish it from{" "}
          <Link href={`/admin/cbt/${id}#publish`} className="font-semibold text-[#0d2a6b] underline">
            the editor
          </Link>
          ; this page then fills in as students hand the test in.
        </p>
      ) : (
        <div className="mt-4 max-w-2xl rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-[13px] leading-relaxed text-amber-900" role="alert">
          <p>
            <b>Not set up yet.</b> {REVIEW_SETUP}, then open this page again.
          </p>
          <p className="mt-1">
            It gives each test this page: the toughest questions, the answers worth a second look, how each topic went, and marking the attempts again after an answer is put right. Until then the portal
            works exactly as before.
          </p>
          <p className="mt-2">
            <Link href={`/admin/cbt/${id}`} className="font-semibold underline">
              ← Back to the editor
            </Link>
          </p>
        </div>
      )}
    </>
  );
}

export function CbtReviewView({ data }: { data: CbtReviewData }) {
  const { test, summary, students, waiting, questions, topStudents, sample } = data;
  const doubts = questions.filter((q) => q.doubt);
  const byTopic = groupFigures(questions.map((q) => ({ group: q.topic, figures: q.figures })));
  const bySection = groupFigures(questions.map((q) => ({ group: q.section ? sectionName(test.sections, q.section, "en") : "", figures: q.figures })));
  const withTopic = questions.filter((q) => q.topic).length;

  return (
    <>
      <Head test={test} here="Review" />

      {data.unpublishedChanges && (
        <p className="mt-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-[13px] text-amber-900">
          <b>The draft in the editor has changes students do not have yet.</b> This page shows the paper students have (version {test.version}). Publish from the editor to send the changes.
        </p>
      )}

      <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Tile emoji="🧑‍🎓" label="Students ranked" value={n(summary.ranked)} note="First attempt, handed in on time" />
        <Tile emoji="📝" label="Attempts handed in" value={n(summary.finished)} note="Every attempt, later and late ones too" />
        <Tile emoji="📈" label="Average score" value={score(summary.average)} note={summary.maxScore > 0 ? `out of ${summary.maxScore}` : "of the ranked students"} />
        <Tile emoji="🏅" label="Best score" value={score(summary.best)} note={summary.maxScore > 0 ? `out of ${summary.maxScore}` : "of the ranked students"} />
      </div>

      {students === 0 && waiting === 0 ? (
        <p className={`${card} mt-4 px-4 py-6 text-center text-[13.5px] text-gray-600`}>
          No student has been ranked on this test yet. As students hand it in, this page shows how each question went.
        </p>
      ) : (
        <>
          <div className={`${card} mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 text-[13px] text-gray-700`}>
            <p className="min-w-0 flex-1 basis-[280px]">
              The figures below are of <b>{n(students)} students</b>: each one&apos;s first attempt, handed in on time. Later attempts are practice and are left out, so no student counts twice.
              {waiting > 0 && (
                <>
                  {" "}
                  <b className="text-amber-800">{n(waiting)} more are still to be counted.</b>
                </>
              )}
            </p>
            {/* Always here, so what a press said stays on the page after the button has gone. */}
            <ActForm action={reviewAction} hidden={{ test_id: test.id }} className="flex flex-wrap items-center gap-2">
              {waiting > 0 && (
                <button type="submit" name="do" value="count" className={btn}>
                  Count them now
                </button>
              )}
            </ActForm>
          </div>

          <section aria-labelledby="doubts" className="mt-6">
            <h2 id="doubts" className={h2}>
              <span aria-hidden="true">⚠️ </span>Answers worth a second look{doubts.length > 0 ? ` (${doubts.length})` : ""}
            </h2>
            {doubts.length === 0 ? (
              <p className={`mt-2 rounded-xl border px-4 py-2.5 text-[13px] ${topStudents > 0 ? "border-green-300 bg-green-50 font-semibold text-green-800" : "border-gray-200 bg-white text-gray-600"}`}>
                {topStudents > 0
                  ? "✓ No answer looks doubtful: on no question did the best students, or most students, choose another option than the key's."
                  : `Answers are checked against the test's best students once ${RANK_MIN} students are ranked.`}
              </p>
            ) : (
              <>
                <p className="mt-1 text-[12.5px] text-gray-600">
                  On these questions the students chose another option than the one the key calls right. Read each one. If the key is wrong, correct the answer in the editor, publish, and then mark the
                  attempts again at the foot of this page. If the key is right, the question is simply a hard or a misleading one.
                </p>
                <ul className="mt-2 space-y-2">
                  {doubts.map((q) => (
                    <DoubtRow key={q.id} q={q} testId={test.id} />
                  ))}
                </ul>
              </>
            )}
          </section>

          <section aria-labelledby="questions" className="mt-7">
            <h2 id="questions" className={h2}>
              <span aria-hidden="true">📉 </span>Every question ({questions.length})
            </h2>
            <p className="mt-1 text-[12.5px] text-gray-600">
              <span className="font-bold text-green-700">✓ right</span> · <span className="font-semibold text-rose-700">✗ wrong</span> · <span className="text-gray-500">– left unanswered</span>, as shares of
              the students counted. Open a question to see how many chose each option.
            </p>
            <div className="mt-3">
              <ReviewQuestions testId={test.id} questions={questions} sections={test.sections} students={students} topStudents={topStudents} />
            </div>
          </section>

          <div className="mt-7 grid gap-5 lg:grid-cols-2">
            <section aria-labelledby="by-topic">
              <h2 id="by-topic" className={h2}>
                <span aria-hidden="true">🧩 </span>Topic by topic
              </h2>
              {byTopic.length === 0 ? (
                <p className={`${card} mt-2 px-4 py-3 text-[13px] leading-relaxed text-gray-600`}>
                  No question of this paper has a topic. Give each question a topic in the editor (Percentage, Blood Relations, Ohm&apos;s Law) and publish: this card then shows which topics went
                  badly, weakest first, and students see their own topic-wise result.
                </p>
              ) : (
                <>
                  <Groups rows={byTopic} what="Topic" />
                  {withTopic < questions.length && (
                    <p className="mt-1.5 text-[12px] text-gray-500">
                      {questions.length - withTopic} question{questions.length - withTopic === 1 ? " has" : "s have"} no topic and {questions.length - withTopic === 1 ? "is" : "are"} left out here.
                    </p>
                  )}
                </>
              )}
            </section>
            {bySection.length > 1 && (
              <section aria-labelledby="by-section">
                <h2 id="by-section" className={h2}>
                  <span aria-hidden="true">📚 </span>Section by section
                </h2>
                <Groups rows={bySection} what="Section" />
              </section>
            )}
          </div>
        </>
      )}

      <section id="remark" aria-labelledby="remark-title" className={`${card} mt-7 scroll-mt-20 p-4 sm:p-5`}>
        <h2 id="remark-title" className={h2}>
          <span aria-hidden="true">🔁 </span>Mark the attempts again
        </h2>
        <p className="mt-1 max-w-3xl text-[12.5px] leading-relaxed text-gray-600">
          An attempt is marked when it is handed in. After you put a right answer right and publish, attempts handed in before keep the marks they had. Marking again works every attempt out afresh from
          the answers the student gave, by the paper and the key students have now. No student&apos;s answers change; only the marks, and with them the ranks.
        </p>
        {sample.checked > 0 &&
          (sample.differ > 0 ? (
            <p className="mt-3 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-[13px] font-semibold text-amber-900" role="status">
              ⚠ {sample.differ} of {sample.checked} attempts picked by chance have marks that no longer match the key. Check what would change, then mark the attempts again.
            </p>
          ) : (
            <p className="mt-3 rounded-lg border border-green-300 bg-green-50 px-3 py-2 text-[13px] font-semibold text-green-800" role="status">
              ✓ The marks of {sample.checked} attempt{sample.checked === 1 ? "" : "s"} picked by chance all match the key students have now. Nothing looks out of date.
            </p>
          ))}
        {data.unpublishedChanges && (
          <p className="mt-2 text-[12.5px] font-semibold text-amber-900">
            Marking again goes by the published key (version {test.version}), not by the draft. If you have just corrected an answer, publish first.
          </p>
        )}
        <div className="mt-3">
          {/* A fresh box for each published version: what an older check found says nothing of the new key. */}
          <RemarkBox key={test.version} step={remarkStepAction.bind(null, test.id, test.version)} finished={summary.finished} byWhat={`the key students have now (version ${test.version})`} />
        </div>
      </section>

      <details className="mt-5 text-[12.5px] text-gray-600">
        <summary className="cursor-pointer font-semibold text-gray-700">More: start the counts again</summary>
        <div className="mt-2 max-w-3xl">
          <p className="leading-relaxed">
            The page counts, for each question, how many students chose A, B, C and D. Correcting which option is right needs nothing here: the counts stay true. Start them again only if you
            rewrote a question&apos;s options or put them in another order, so that &ldquo;B&rdquo; no longer means what it meant to the students who answered before.
          </p>
          <ActForm action={reviewAction} hidden={{ test_id: test.id }} className="mt-2">
            <AskButton value="reset" ask={`Start the answer counts of "${test.titleEn}" again?\n\nNo attempt and no mark changes. The counts on this page are made afresh from every ranked attempt.`} className={btn}>
              Start the counts again
            </AskButton>
          </ActForm>
        </div>
      </details>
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

/** One doubtful answer: the question, what the key says, and what the students chose instead. */
function DoubtRow({ q, testId }: { q: ReviewQuestion; testId: string }) {
  const doubt = q.doubt;
  if (!doubt) return null;
  const key = OPTION_LETTERS[q.answer] ?? "?";
  const other = OPTION_LETTERS[doubt.option] ?? "?";
  return (
    <li className="rounded-xl border border-amber-300 bg-amber-50/60 px-4 py-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex h-7 min-w-[30px] items-center justify-center rounded-lg bg-[#0d2a6b] px-1.5 text-[12px] font-extrabold tabular-nums text-white">
          <span className="sr-only">Question </span>
          {q.n}
        </span>
        {q.topic && <Chip tone="navy">{q.topic}</Chip>}
        <Chip tone={doubt.kind === "best" ? "red" : "amber"}>{doubt.kind === "best" ? "The best students disagree with the key" : "A wrong option is chosen more than the right one"}</Chip>
      </div>
      <p className="mt-2 text-[13.5px] font-semibold leading-relaxed text-gray-900 [overflow-wrap:anywhere]">
        <RichText text={pick("en", q.qEn, q.qHi)} />
      </p>
      <p className="mt-1.5 text-[13px] leading-relaxed text-gray-800">
        The key says <b>{key}</b> (<RichText text={pick("en", q.optionsEn[q.answer] ?? "", q.optionsHi[q.answer] ?? "")} />
        ).{" "}
        {doubt.kind === "best" ? (
          <>
            Of the test&apos;s best students who answered it, <b>{n(doubt.chose)} of {n(doubt.of)}</b> chose <b>{other}</b> (
            <RichText text={pick("en", q.optionsEn[doubt.option] ?? "", q.optionsHi[doubt.option] ?? "")} />) and {n(doubt.keyed)} chose {key}.
          </>
        ) : (
          <>
            Of the {n(doubt.of)} students who answered it, <b>{n(doubt.chose)}</b> chose <b>{other}</b> (
            <RichText text={pick("en", q.optionsEn[doubt.option] ?? "", q.optionsHi[doubt.option] ?? "")} />) and {n(doubt.keyed)} chose {key}.
          </>
        )}
      </p>
      <p className="mt-2">
        <Link href={`/admin/cbt/${testId}?edit=${q.id}#question-form`} className="text-[12.5px] font-semibold text-[#0d2a6b] hover:underline">
          ✏️ Open question {q.n} in the editor →
        </Link>
      </p>
    </li>
  );
}

/** Topics, or sections, weakest first. */
function Groups({ rows, what }: { rows: GroupFigures[]; what: string }) {
  return (
    <div className={`${card} mt-2 overflow-hidden`}>
      <table className="w-full text-left text-[13px]">
        <thead className="bg-gray-50 text-[11px] font-bold uppercase tracking-wide text-gray-500">
          <tr>
            <th scope="col" className="px-3 py-2">
              {what}
            </th>
            <th scope="col" className="px-2 py-2 text-right">
              Questions
            </th>
            <th scope="col" className="px-3 py-2">
              How it went
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100">
          {rows.map((row) => (
            <tr key={row.name}>
              <th scope="row" className="max-w-[220px] px-3 py-2 font-semibold text-gray-900 [overflow-wrap:anywhere]">
                {row.name}
              </th>
              <td className="px-2 py-2 text-right tabular-nums text-gray-700">{row.questions}</td>
              <td className="px-3 py-2">
                <Shares rightPct={row.rightPct} wrongPct={row.wrongPct} skippedPct={row.skippedPct} />
                <span className="mt-1 block">
                  <Bar right={row.rightPct} wrong={row.wrongPct} skipped={row.skippedPct} wide />
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
