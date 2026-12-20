import Link from "@/components/Link";
import { formatDateTime } from "@/lib/format-time";
import { StudentHeader } from "@/components/StudentHeader";
import { BlockTitle, BTN_GO, CARD, CHIP, CHIP_ON, EmptyState, Meter, PAGE, PageBand, Pill, Stat, StatRow, WRAP } from "@/components/student/ui";
import { BATTERIES, CATEGORIES, HALL_ORDER } from "@/lib/wt/categories";
import type { PastAttemptRow } from "@/lib/wt/history";
import { scoreOutOf30, type MockResult } from "@/lib/wt/mock";

/**
 * Every result in one place: the Full Mocks on top (the ones that count
 * the way the real exam does), then every sectional paper, with a battery
 * filter. Each row opens its own result page.
 */
export interface ResultsInput {
  profile: { full_name: string; photoUrl: string | null };
  mockResults: (MockResult & { mockName: string; mockSlug: string })[];
  attempts: PastAttemptRow[];
  /** The battery filter in force; 0 for all. */
  battery: number;
  passT: number;
}

/*
 * One list, two shapes. Six columns do not fit a phone: there the table ran
 * off the side of its card and hid the one link of each row. So on a phone
 * every row is a card of its own and each figure carries its column's
 * name; from a tablet up the same rows are the table they always were.
 * The classes below are that switch, shared by both lists.
 */
const SHEET = "mt-3 md:overflow-x-auto md:rounded-2xl md:border md:border-brand-line md:bg-white md:shadow-soft";
const TABLE = "block w-full border-collapse text-[13px] md:table";
const HEAD = "hidden md:table-header-group";
const TH = "bg-brand-mist px-4 py-2.5 text-left text-[11px] font-bold uppercase tracking-wide text-gray-600";
const BODY = "block space-y-3 md:table-row-group md:space-y-0";
const ROW = `flex flex-wrap items-start gap-x-3 gap-y-2 p-4 ${CARD} md:table-row md:rounded-none md:border-0 md:border-t md:bg-transparent md:p-0 md:shadow-none md:hover:bg-brand-mist/70`;
const CELL = "block md:table-cell md:px-4 md:py-3.5 md:align-middle";
/** The column's name, written in the card because a phone shows no table head. */
const LABEL = "mb-0.5 block text-[10.5px] font-bold uppercase tracking-wide text-gray-500 md:hidden";
/**
 * A row's way on: a full-width button for a thumb on a phone, a text link
 * in the table. In the table it stays 44 px tall to the touch but is pulled
 * into the cell's padding, so the rows are not made taller by it.
 */
const ROW_GO =
  "flex min-h-[44px] w-full items-center justify-center gap-1 rounded-xl bg-[#e9effd] px-4 text-[14px] font-bold text-brand-navy transition hover:bg-[#dbe5fb] active:translate-y-px md:-my-3.5 md:inline-flex md:w-auto md:justify-end md:rounded-none md:bg-transparent md:px-0 md:text-[13px] md:text-brand-royal md:hover:bg-transparent md:hover:text-brand-navy md:hover:underline";

/** The three verdicts of a Full Mock: never colour alone, each carries a mark and a word. */
const VERDICT = {
  yes: { tone: "green", mark: "✅", word: "Qualified" },
  no: { tone: "red", mark: "❌", word: "Not qualified" },
  wait: { tone: "amber", mark: "⏳", word: "Pending" },
} as const;

export function ResultsView({ profile, mockResults, attempts, battery, passT }: ResultsInput) {
  const batteryOf = (category: string) => CATEGORIES.find((c) => c.id === category)?.battery ?? 2;
  const shown = battery ? attempts.filter((a) => batteryOf(a.category) === battery) : attempts;
  const counts = new Map<number, number>();
  for (const a of attempts) counts.set(batteryOf(a.category), (counts.get(batteryOf(a.category)) ?? 0) + 1);
  // The best mark out of 30 among the Full Mocks listed below; a sitting
  // with a test not measured yet has no mark, so it cannot be the best.
  const best = mockResults.reduce<number | null>((top, r) => {
    const out30 = scoreOutOf30(r.tests);
    return out30 !== null && (top === null || out30 > top) ? out30 : top;
  }, null);

  return (
    <div className={PAGE}>
      <StudentHeader name={profile.full_name || "Candidate"} photoUrl={profile.photoUrl} active="results" />
      {/* The band is dark with white words: on paper it must keep its ground, or the words vanish. */}
      <main className="flex-1 [print-color-adjust:exact]">
        <PageBand
          emoji="📊"
          title="My results"
          hindi="मेरे परिणाम"
          text="Full Mocks first, as the real exam counts them; then every practice paper you have attempted. Open any row to see the full result and the review."
        >
          {/* Three small figures: held to a narrow column, or a wide screen stretches them across the band. */}
          <div className="max-w-xl">
            <StatRow count={3}>
              <Stat emoji="🏁" value={mockResults.length} label="Full Mock results" tone="navy" />
              <Stat emoji="🎯" value={attempts.length} label="Sectional results" tone="teal" />
              <Stat emoji="⭐" value={best === null ? "—" : best.toFixed(1)} label="Best Full Mock score / 30" tone="amber" />
            </StatRow>
          </div>
        </PageBand>

        <div className={`${WRAP} py-6 sm:py-8`}>
          {/* ------------------------------ Full Mocks ------------------------------ */}
          <section id="mocks">
            <BlockTitle emoji="🏁" title="Full Mock results" hindi="पूर्ण मॉक परिणाम" count={mockResults.length} />
            {mockResults.length === 0 ? (
              <div className="mt-3">
                <EmptyState
                  emoji="🚦"
                  title="No Full Mock finished yet."
                  hindi="अभी तक कोई पूर्ण मॉक पूरा नहीं हुआ।"
                  text={
                    <>
                      A mock opens once every battery is at T-Score: {passT} or above in sectional practice.
                      <Kind text="Keep at it, step by step." hindi="लगे रहिए, कदम-दर-कदम।" />
                    </>
                  }
                />
              </div>
            ) : (
              <div className={SHEET}>
                <table className={TABLE}>
                  <thead className={HEAD}>
                    <tr>
                      <th className={TH}>Full Mock</th>
                      <th className={TH}>Date</th>
                      <th className={TH}>Score / 30</th>
                      <th className={TH}>T-scores · Test 1 → 5</th>
                      <th className={TH}>Result</th>
                      <th className={TH} />
                    </tr>
                  </thead>
                  <tbody className={BODY}>
                    {mockResults.map((r) => {
                      const out30 = scoreOutOf30(r.tests);
                      // In the hall's order, as the scorecard lists them.
                      const ts = HALL_ORDER.map((b) => r.tests.find((t) => t.battery === b)?.tScore ?? null);
                      const verdict = r.qualified === true ? VERDICT.yes : r.qualified === false ? VERDICT.no : VERDICT.wait;
                      return (
                        // On a phone the card reads: name and verdict, the date, the mark beside the five T-scores, the way on.
                        <tr key={r.id} className={ROW}>
                          <td className={`${CELL} order-1 min-w-0 flex-1 text-[16px] font-extrabold leading-snug text-brand-ink md:text-[13.5px] md:font-bold`}>{r.mockName}</td>
                          <td className={`${CELL} order-3 basis-full text-[12.5px] text-gray-600 md:whitespace-nowrap md:text-[13px]`}>{formatDateTime(r.submittedAt)}</td>
                          <td className={`${CELL} order-4 md:whitespace-nowrap`}>
                            <span className={LABEL}>Score / 30</span>
                            <span className="text-[20px] font-extrabold leading-tight tabular-nums text-brand-ink md:text-[16px]">{out30 === null ? "—" : out30.toFixed(1)}</span>
                            <span className="text-[11px] font-semibold text-gray-500"> / 30</span>
                          </td>
                          <td className={`${CELL} order-5 ml-auto`}>
                            <span className={LABEL}>T-scores · Test 1 → 5</span>
                            <span className="flex flex-wrap gap-1">
                              {ts.map((t, i) => (
                                <span
                                  key={i}
                                  className={`inline-flex min-w-[30px] justify-center rounded-md px-1.5 py-1 text-[12px] font-bold leading-none tabular-nums ${
                                    t === null ? "bg-gray-100 text-gray-500" : t >= passT ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"
                                  }`}
                                  title={`Test ${i + 1} · ${BATTERIES.find((x) => x.id === HALL_ORDER[i])?.title ?? ""}`}
                                >
                                  {t === null ? "—" : t.toFixed(0)}
                                </span>
                              ))}
                            </span>
                          </td>
                          <td className={`${CELL} order-2 shrink-0`}>
                            <Pill tone={verdict.tone}>
                              <span aria-hidden="true">{verdict.mark}</span>
                              {verdict.word}
                            </Pill>
                          </td>
                          <td className={`${CELL} order-6 basis-full md:whitespace-nowrap md:text-right`}>
                            <Link href={`/mock/${r.mockSlug}/result`} className={ROW_GO}>Scorecard →</Link>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* ------------------------------ Sectional ------------------------------ */}
          <section className="mt-8" id="sectional">
            <BlockTitle
              emoji="🎯"
              title="Sectional results"
              hindi="सेक्शनल परिणाम"
              count={attempts.length}
              right={
                <nav className="flex flex-wrap gap-2" aria-label="Filter by test">
                  <FilterChip href="/results" active={battery === 0} label="All" count={attempts.length} />
                  {BATTERIES.map((b) => (
                    <FilterChip key={b.id} href={`/results?battery=${b.id}`} active={battery === b.id} label={`Test ${b.id}`} count={counts.get(b.id) ?? 0} title={b.title} />
                  ))}
                </nav>
              }
            />
            {shown.length === 0 ? (
              <div className="mt-3">
                {attempts.length === 0 ? (
                  <EmptyState
                    emoji="📝"
                    title="No paper attempted yet."
                    hindi="अभी तक कोई पेपर नहीं दिया गया।"
                    text={
                      <>
                        Start from the dashboard&apos;s Today&apos;s plan.
                        <Kind text="A small start today is enough." hindi="आज की एक छोटी शुरुआत ही काफ़ी है।" />
                      </>
                    }
                  >
                    <Link href="/dashboard" className={BTN_GO}>
                      <span aria-hidden="true">🏠</span>
                      Go to the dashboard
                    </Link>
                  </EmptyState>
                ) : (
                  <EmptyState
                    emoji="🔍"
                    title="No paper of this test attempted yet."
                    hindi="इस टेस्ट का कोई पेपर अभी तक नहीं दिया गया।"
                    text={<Kind text="Whenever you are ready." hindi="जब भी आप तैयार हों।" />}
                  />
                )}
              </div>
            ) : (
              <div className={SHEET}>
                <table className={TABLE}>
                  <thead className={HEAD}>
                    <tr>
                      <th className={TH}>Test</th>
                      <th className={TH}>Paper</th>
                      <th className={TH}>Date</th>
                      <th className={TH}>Marks</th>
                      <th className={TH}>Attempted</th>
                      <th className={TH} />
                    </tr>
                  </thead>
                  <tbody className={BODY}>
                    {shown.map((a) => {
                      const b = batteryOf(a.category);
                      const pct = a.total ? Math.round((a.marks / a.total) * 100) : 0;
                      return (
                        // On a phone the card reads: which test, the paper, the date, marks beside attempted, the way on.
                        <tr key={a.id} className={ROW}>
                          <td className={`${CELL} basis-full md:whitespace-nowrap`}>
                            <Pill tone="navy">Test {b}</Pill>
                            <span className="ml-1.5 text-[12px] text-gray-500">{BATTERIES.find((x) => x.id === b)?.title.replace(" Test", "")}</span>
                          </td>
                          <td className={`${CELL} basis-full text-[15.5px] font-extrabold leading-snug text-brand-ink md:text-[13.5px] md:font-bold`}>{a.paperName}</td>
                          <td className={`${CELL} basis-full text-[12.5px] text-gray-600 md:whitespace-nowrap md:text-[13px]`}>{formatDateTime(a.submittedAt)}</td>
                          <td className={`${CELL} min-w-0 flex-1 md:whitespace-nowrap`}>
                            <span className={LABEL}>Marks</span>
                            <span className="text-[15px] font-extrabold tabular-nums text-brand-ink md:text-[13px] md:font-bold">{a.marks} / {a.total}</span>
                            <span className="ml-1.5 text-[11.5px] font-semibold text-gray-500">{pct}%</span>
                            <Meter percent={pct} className="mt-1.5 max-w-[9rem] md:ml-2.5 md:mt-0 md:inline-block md:w-14 md:align-middle" />
                          </td>
                          <td className={`${CELL} min-w-0 flex-1 text-[15px] font-bold tabular-nums text-gray-700 md:whitespace-nowrap md:text-[13px] md:font-normal md:text-gray-600`}>
                            <span className={LABEL}>Attempted</span>
                            {a.attempted} / {a.total}
                          </td>
                          <td className={`${CELL} basis-full md:whitespace-nowrap md:text-right`}>
                            <Link href={`/test/${a.paperSlug}/result`} className={ROW_GO}>View →</Link>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}

/** A warm line under an empty list: it states nothing and promises nothing. */
function Kind({ text, hindi }: { text: string; hindi: string }) {
  return (
    <span className="mt-1.5 block font-semibold text-brand-navy">
      {text}{" "}
      <span className="font-medium text-gray-500" lang="hi">
        {hindi}
      </span>
    </span>
  );
}

function FilterChip({ href, active, label, count, title }: { href: string; active: boolean; label: string; count: number; title?: string }) {
  return (
    // The shared chip is 36 px tall; on a phone it is the thing a thumb aims at, so there it is 44.
    <Link href={href} title={title} className={`${active ? CHIP_ON : CHIP} max-md:min-h-[44px]`}>
      {label} <span className={active ? "text-white/80" : "text-gray-500"}>{count}</span>
    </Link>
  );
}
