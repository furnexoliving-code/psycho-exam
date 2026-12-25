import Link from "@/components/Link";
import { AskButton, RowsForm } from "@/components/admin/series/RowsForm";
import { btn, btnDanger, card, Chip, fieldInline, needsTicks, Pager } from "@/components/admin/series/ui";
import { requireEditor } from "@/lib/auth";
import { formatDateTime } from "@/lib/format-time";
import { loadReports, REPORTS_PER_PAGE } from "@/lib/reports";
import { reportsAction } from "./actions";

function n(value: number): string {
  return value.toLocaleString("en-IN");
}

/**
 * The questions students flagged as wrong from their result review, the
 * most flagged first. The surest way to catch a wrong key with ten
 * thousand students is to let them say so.
 *
 * Built to be worked through fast: narrow the list to one paper, read
 * each question where it stands (its words and the answer on record are
 * shown here), open it on the paper with one press, and clear one flag,
 * the ticked ones or a whole paper's at once.
 */
export default async function ReportsPage({ searchParams }: { searchParams: Promise<{ paper?: string; page?: string }> }) {
  await requireEditor("/admin/reports");
  const ask = await searchParams;
  const view = await loadReports({ paper: typeof ask.paper === "string" ? ask.paper : undefined, page: Number(ask.page) });
  const { paper, rows, totals } = view;
  const hrefOf = (page: number) => {
    const q = new URLSearchParams();
    if (paper) q.set("paper", paper.slug);
    if (page > 1) q.set("page", String(page));
    const s = q.toString();
    return s ? `/admin/reports?${s}` : "/admin/reports";
  };
  const first = (view.page - 1) * REPORTS_PER_PAGE + 1;

  return (
    <>
      <h1 className="text-xl font-bold text-gray-900">
        <span aria-hidden="true">🚩 </span>Question reports
      </h1>
      <p className="mt-1 max-w-3xl text-[13px] leading-relaxed text-gray-600">
        Questions students flagged as wrong from their result review, the most flagged first. Read the question, correct it on its paper if it is wrong, then clear its flags. A question flagged by
        many students is the one to read first.
      </p>

      {totals.flags === 0 ? (
        <p className={`${card} mt-4 px-4 py-8 text-center text-[13.5px] text-gray-600`}>
          <span aria-hidden="true">✅ </span>No open reports. Every flag students raised has been looked at.
        </p>
      ) : (
        <>
          <div className="mt-4 grid grid-cols-3 gap-3">
            <Tile emoji="❓" label="Questions flagged" value={n(totals.questions)} />
            <Tile emoji="🚩" label="Flags in all" value={n(totals.flags)} />
            <Tile emoji="📄" label="Papers" value={n(totals.papers)} />
          </div>

          <form method="get" action="/admin/reports" className={`${card} mt-4 flex flex-wrap items-center gap-2 px-4 py-3`}>
            <label htmlFor="reports-paper" className="text-[12.5px] font-bold text-gray-700">
              Show
            </label>
            {/* A fresh list for each choice, and when the chosen paper's last flags go: a list keeps showing what it was first drawn with. */}
            <select id="reports-paper" key={`${paper?.slug ?? ""}:${paper ? paper.questions > 0 : ""}`} name="paper" defaultValue={paper?.slug ?? ""} className={`${fieldInline} min-w-0 max-w-full flex-1 sm:max-w-md`}>
              <option value="">
                All papers ({n(totals.questions)} question{totals.questions === 1 ? "" : "s"})
              </option>
              {paper && paper.questions === 0 && <option value={paper.slug}>{paper.name}: no open flags</option>}
              {view.papers.map((p) => (
                <option key={p.id} value={p.slug} disabled={!p.slug}>
                  {p.name}: {n(p.questions)} question{p.questions === 1 ? "" : "s"}, {n(p.flags)} flag{p.flags === 1 ? "" : "s"}
                </option>
              ))}
            </select>
            <button type="submit" className={btn}>
              Show
            </button>
            {paper && (
              <>
                <Link href="/admin/reports" className="text-[12.5px] font-semibold text-[#0d2a6b] hover:underline">
                  All papers
                </Link>
                <span className="ml-auto flex flex-wrap gap-2">
                  <Link href={`/admin/papers/${paper.slug}`} className={btn}>
                    <span aria-hidden="true">✏️ </span>Open the paper
                  </Link>
                  <Link href={`/admin/papers/${paper.slug}/analysis`} className={btn}>
                    <span aria-hidden="true">📊 </span>Question analysis
                  </Link>
                </span>
              </>
            )}
          </form>

          {paper && paper.questions === 0 ? (
            <p className={`${card} mt-3 px-4 py-6 text-center text-[13.5px] text-gray-700`} role="status">
              <span aria-hidden="true">✅ </span>
              <b>No open reports on {paper.name}.</b> Every flag on this paper has been looked at.{" "}
              <Link href="/admin/reports" className="font-semibold text-[#0d2a6b] underline">
                See all papers
              </Link>
            </p>
          ) : (
            <section className={`${card} mt-3`} aria-label="Flagged questions">
              <div className="px-4 pb-1 pt-3">
                <RowsForm
                  key={`${paper?.id ?? "all"}:${view.page}`}
                  action={reportsAction}
                  hidden={{ paper_id: paper?.id ?? "", paper_name: paper?.name ?? "" }}
                  primary={
                    paper ? (
                      <AskButton
                        value="paper"
                        ask={`Clear every open flag of "${paper.name}"?\n\n${n(paper.flags)} flag${paper.flags === 1 ? "" : "s"} on ${n(paper.questions)} question${paper.questions === 1 ? "" : "s"}. Do this once the paper's flagged questions have been read.`}
                        className={btnDanger}
                      >
                        Clear all {n(paper.questions)} of this paper
                      </AskButton>
                    ) : undefined
                  }
                  bar={
                    <button type="submit" name="do" value="ticked" className={`${btn} ${needsTicks}`}>
                      Clear the ticked
                    </button>
                  }
                >
                  <div className="flex flex-wrap items-center gap-3 border-b border-gray-200 pb-2 text-[12px] text-gray-600">
                    <label className="flex items-center gap-2 font-semibold text-gray-700">
                      <input type="checkbox" data-pick-all="" className="h-4 w-4" aria-label="Tick every question on this page" />
                      Tick all on this page
                    </label>
                    <span className="ml-auto tabular-nums">
                      {n(first)}–{n(first + rows.length - 1)} of {n(view.found)} flagged question{view.found === 1 ? "" : "s"}
                      {paper ? ` of ${paper.name}` : ""}
                    </span>
                  </div>
                  <ul className="divide-y divide-gray-100">
                    {rows.map((r) => (
                      <li key={r.questionId} className="flex gap-3 py-3">
                        <input type="checkbox" name="ids" value={r.questionId} className="mt-1 h-4 w-4 shrink-0" aria-label={`Tick question ${r.number ?? "?"} of ${r.paperName}`} />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="inline-flex h-7 min-w-[30px] items-center justify-center rounded-lg bg-[#0d2a6b] px-1.5 text-[12px] font-extrabold tabular-nums text-white">
                              <span className="sr-only">Question </span>
                              {r.number ?? "?"}
                            </span>
                            {r.paperSlug ? (
                              <Link href={`/admin/reports?paper=${r.paperSlug}`} className="text-[13px] font-bold text-[#0d2a6b] hover:underline" title="Show only this paper's flagged questions">
                                {r.paperName}
                              </Link>
                            ) : (
                              <span className="text-[13px] font-bold text-gray-700">{r.paperName}</span>
                            )}
                            <Chip tone={r.count >= 5 ? "red" : "amber"}>
                              {n(r.count)} flag{r.count === 1 ? "" : "s"}
                            </Chip>
                            {r.answer !== "" && <Chip tone="green">Answer on record: {r.answer}</Chip>}
                            {r.number === null && <Chip tone="gray">The question is no longer on the paper</Chip>}
                            <span className="ml-auto text-[11.5px] text-gray-500">Latest {formatDateTime(r.latestAt)}</span>
                          </div>
                          {r.prompt && <p className="mt-1.5 text-[13.5px] leading-relaxed text-gray-900 [overflow-wrap:anywhere]">{r.prompt}</p>}
                          {r.notes.length > 0 ? (
                            <ul className="mt-1.5 space-y-0.5 text-[12.5px] text-gray-700">
                              {r.notes.map((note, i) => (
                                <li key={i} className="[overflow-wrap:anywhere]">
                                  <span aria-hidden="true">💬 </span>&ldquo;{note}&rdquo;
                                </li>
                              ))}
                              {r.moreNotes > 0 && <li className="text-gray-500">and {n(r.moreNotes)} more note{r.moreNotes === 1 ? "" : "s"}</li>}
                            </ul>
                          ) : (
                            <p className="mt-1.5 text-[12px] text-gray-400">No student wrote a note.</p>
                          )}
                          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[12.5px] font-bold">
                            {r.paperSlug && r.number !== null && (
                              <Link href={`/admin/papers/${r.paperSlug}?q=${r.questionId}#q-${r.questionId}`} className="text-[#0d2a6b] hover:underline">
                                <span aria-hidden="true">✏️ </span>Open question {r.number} on the paper →
                              </Link>
                            )}
                            {r.paperSlug && (
                              <Link href={`/admin/papers/${r.paperSlug}/analysis`} className="text-[#0d2a6b] hover:underline">
                                <span aria-hidden="true">📊 </span>How students answered it
                              </Link>
                            )}
                            <button type="submit" name="do" value={`one:${r.questionId}`} className={`${btn} ml-auto`}>
                              Clear {r.count === 1 ? "this flag" : `these ${n(r.count)} flags`}
                            </button>
                          </div>
                        </div>
                      </li>
                    ))}
                  </ul>
                </RowsForm>
              </div>
              {view.pages > 1 && (
                <footer className="px-4 py-3">
                  <Pager page={view.page} pages={view.pages} hrefOf={hrefOf} />
                </footer>
              )}
            </section>
          )}
        </>
      )}
    </>
  );
}

function Tile({ emoji, label, value }: { emoji: string; label: string; value: string }) {
  return (
    <div className={`${card} px-4 py-3`}>
      <p className="text-[11px] font-bold uppercase tracking-wide text-gray-500">
        <span aria-hidden="true">{emoji} </span>
        {label}
      </p>
      <p className="mt-1 text-[24px] font-extrabold leading-none tabular-nums text-[#0d2a6b]">{value}</p>
    </div>
  );
}
