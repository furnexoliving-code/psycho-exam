import Link from "@/components/Link";
import { ShareResult } from "@/components/ShareResult";
import { BlockTitle, BTN_LINE, CARD, Meter, PageBand, Pill, Stat, StatRow } from "@/components/student/ui";
import { scoreOutOf30, type LeaderRow, type MockResult } from "@/lib/wt/mock";
import { hallPosition } from "@/lib/wt/categories";

/** What a test's tile takes from its status: the line on top and the colour of its T-score. */
const TEST_LOOK: Record<"green" | "red" | "amber", { bar: string; ink: string }> = {
  green: { bar: "bg-emerald-500", ink: "text-emerald-700" },
  red: { bar: "bg-rose-500", ink: "text-rose-700" },
  amber: { bar: "bg-amber-500", ink: "text-amber-700" },
};

/**
 * The Full Mock scorecard, in the student pages' shared look: a navy band
 * with the verdict and the headline figures, a tile for each test, then
 * the standing.
 * Status is never colour alone: each verdict carries a mark and a word.
 */
export function MockScorecard({
  mockName,
  mockSlug,
  candidate,
  rollNo,
  when,
  cutOffT,
  allowedMin,
  result,
  standing,
  leaders,
  batteries,
  myId,
}: {
  mockName: string;
  mockSlug: string;
  candidate: string;
  rollNo: string;
  when: string;
  cutOffT: number;
  allowedMin: number;
  result: MockResult;
  standing: { rank: number; outOf: number; percentile: number } | null;
  leaders: LeaderRow[];
  batteries: { id: number; title: string }[];
  myId: string;
}) {
  const marks = result.tests.reduce((s, t) => s + t.marks, 0);
  const out30 = scoreOutOf30(result.tests);
  const total = result.tests.reduce((s, t) => s + t.total, 0);
  const verdict =
    result.qualified === true ? "QUALIFIED" : result.qualified === false ? "NOT QUALIFIED" : "PENDING";
  const verdictColor = result.qualified === true ? "text-emerald-700" : result.qualified === false ? "text-rose-700" : "text-amber-700";
  // The mark beside the verdict, and the line under the title: a cheer for
  // a pass, a steadying word for a miss. Neither states a figure or
  // promises a result; a verdict still pending gets no line at all.
  const mood =
    result.qualified === true
      ? { mark: "✅", bar: "bg-emerald-500", emoji: "🎉", line: "Congratulations! Well done.", hindi: "बधाई हो! बहुत बढ़िया।" }
      : result.qualified === false
        ? { mark: "❌", bar: "bg-rose-500", emoji: "💪", line: "Don't lose heart. Keep practising.", hindi: "हिम्मत मत हारिए, अभ्यास जारी रखिए।" }
        : { mark: "⏳", bar: "bg-amber-500", emoji: null, line: null, hindi: null };

  return (
    <>
      {/* The saved picture is drawn from the block inside. This wrapper only
          lets it reach a little past the column on both sides, so the
          picture keeps a margin while the page stays in line; the margin
          cannot sit on the block itself, because the picture copies it and
          would be drawn off-centre. On paper the band must keep its dark
          ground, or its white words vanish. */}
      <div className="-mx-2 [print-color-adjust:exact]">
        <div id="scorecard-capture" className="bg-brand-mist p-2">
          <div className="relative">
            <div className="overflow-hidden rounded-2xl shadow-lift [-webkit-print-color-adjust:exact] [print-color-adjust:exact]">
              <PageBand
                emoji="🏁"
                eyebrow={
                  <>
                    Full Mock scorecard <span className="font-semibold normal-case tracking-normal" lang="hi">/ स्कोरकार्ड</span>
                  </>
                }
                title={mockName}
                text={
                  <>
                    <span className="mr-2">
                      {candidate} · {when}
                    </span>
                    {/* A small chip, with a taller area to the touch than it shows. */}
                    <Link
                      href={`/mock/${mockSlug}`}
                      className="no-print no-capture relative inline-flex items-center whitespace-nowrap rounded-full bg-white/10 px-2.5 py-0.5 text-[12px] font-bold text-white ring-1 ring-white/25 transition after:absolute after:inset-x-0 after:-inset-y-3 after:content-[''] hover:bg-white/20"
                    >
                      About this mock →
                    </Link>
                  </>
                }
                action={
                  <div className="overflow-hidden rounded-2xl bg-white text-center shadow-lg shadow-black/20 sm:min-w-[15rem]">
                    <div className={`h-1.5 ${mood.bar}`} aria-hidden="true" />
                    <div className="px-5 py-3">
                      <div className={`text-[24px] font-extrabold leading-tight tracking-tight sm:text-[28px] ${verdictColor}`}>
                        <span className="mr-1.5" aria-hidden="true">
                          {mood.mark}
                        </span>
                        {verdict}
                      </div>
                      <div className="mt-1 text-[11px] font-semibold uppercase tracking-wide text-gray-600">
                        every battery T ≥ {cutOffT} · <span lang="hi">हर बैटरी में</span>
                      </div>
                    </div>
                  </div>
                }
              >
                {mood.line && (
                  <p className="mb-4 text-[15px] font-bold leading-snug text-white sm:text-[16.5px]">
                    <span className="mr-1.5" aria-hidden="true">
                      {mood.emoji}
                    </span>
                    {mood.line}{" "}
                    <span className="font-medium text-blue-200" lang="hi">
                      {mood.hindi}
                    </span>
                  </p>
                )}
                {/* A little room under the figures for the share bar that sits on the band's lower edge. */}
                <div className="pb-3">
                  <StatRow count={6}>
                    <Stat value={out30 === null ? "—" : out30.toFixed(1)} of={out30 === null ? undefined : 30} label="Score out of 30" tone="navy" />
                    <Stat value={result.composite === null ? "—" : result.composite.toFixed(1)} label="Composite T-score" tone="violet" />
                    <Stat value={standing ? standing.percentile.toFixed(1) : "—"} label="Percentile · scored below you" tone="teal" />
                    <Stat value={standing ? standing.rank : "—"} of={standing ? standing.outOf : undefined} label="Rank in this mock" tone="amber" />
                    <Stat value={marks} of={total} label="Total marks" tone="gray" />
                    <Stat value={result.durationSec ? `${Math.round(result.durationSec / 60)} min` : "—"} label={`Time used of ${allowedMin}`} tone="gray" />
                  </StatRow>
                </div>
              </PageBand>
            </div>
            {/* The share bar rides on the band's lower edge, out of the flow:
                the saved picture leaves the buttons out, and anything that
                held a place for them would show there as an empty box. The
                buttons are drawn for a navy ground, so the bar is navy; here
                they are only made tall enough for a thumb. */}
            <div className="no-print no-capture pointer-events-none absolute inset-x-0 top-full -mt-7 flex justify-center px-3">
              <div className="pointer-events-auto rounded-2xl bg-brand-navy px-2.5 py-1.5 shadow-lift ring-2 ring-white/25 [&_a]:inline-flex [&_a]:min-h-[44px] [&_a]:items-center [&_button]:min-h-[44px]">
                <ShareResult
                  targetId="scorecard-capture"
                  fileName={`${mockName} - ${candidate}`.replace(/[^\w\- ]+/g, "").trim() || "scorecard"}
                  title={`${mockName} scorecard`}
                  text={[
                    `🎯 ${candidate} · ${mockName}`,
                    `${verdict}${out30 === null ? "" : ` · ${out30.toFixed(1)} / 30`}${result.composite === null ? "" : ` · Composite T ${result.composite.toFixed(1)}`}`,
                    "",
                    "RRB ALP Psycho Test की असली RDSO pattern में practice, T-Score तुरंत 👉 https://kautilyaonline.com",
                    "Kautilya Classes · Railway Psycho Test Portal",
                  ].join("\n")}
                />
              </div>
            </div>
          </div>

          <div className="mt-12">
            <BlockTitle emoji="📝" title="Test-wise result" hindi="टेस्ट-वार परिणाम" count={result.tests.length} />
          </div>
          <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {/* In the hall's order, whatever order the sitting was recorded in. */}
            {[...result.tests].sort((a, b) => hallPosition(a.battery) - hallPosition(b.battery)).map((t) => {
              const title = batteries.find((b) => b.id === t.battery)?.title ?? t.name;
              const width = t.tScore === null ? 0 : Math.max(4, Math.min(100, ((t.tScore - 20) / 60) * 100));
              // The tile wears its status: green cleared, red below the cut-off, amber not measured.
              const tone = t.cleared === true ? "green" : t.cleared === false ? "red" : "amber";
              const look = TEST_LOOK[tone];
              return (
                <div key={t.paperId} className={`${CARD} flex flex-col overflow-hidden`}>
                  <div className={`h-1 ${look.bar}`} aria-hidden="true" />
                  <div className="flex flex-1 flex-col p-4">
                    <div className="flex flex-wrap items-start justify-between gap-x-2 gap-y-1.5">
                      <div className="min-w-0 flex-1 basis-[9.5rem]">
                        <div className="text-[14.5px] font-extrabold leading-snug text-brand-ink">Test {hallPosition(t.battery)} · {title}</div>
                        <div className="mt-0.5 text-[12px] text-gray-500">{t.name}</div>
                      </div>
                      {t.cleared === true ? (
                        <Pill tone="green">
                          <span aria-hidden="true">✅</span>
                          {t.tScore !== null && t.tScore < cutOffT + 5 ? "Pass · weak" : "Pass"}
                        </Pill>
                      ) : t.cleared === false ? (
                        <Pill tone="red">
                          <span aria-hidden="true">❌</span>
                          Below {cutOffT}
                        </Pill>
                      ) : (
                        <span title="Too few candidates on this paper yet to measure a T-score">
                          <Pill tone="amber">
                            <span aria-hidden="true">⏳</span>
                            Not measured
                          </Pill>
                        </span>
                      )}
                    </div>
                    {/* Pushed to the foot of the tile, so the figures line up
                        across tiles whose names run to different lengths. Side
                        by side where the tile is wide (a phone), stacked where
                        five tiles share a row. */}
                    <div className="mt-auto flex flex-wrap items-end gap-x-5 gap-y-3 pt-3">
                      <div className="min-w-[8.5rem] flex-1">
                        <div className="flex items-end gap-2">
                          <span className={`text-[30px] font-extrabold leading-none tabular-nums ${look.ink}`}>{t.tScore === null ? "—" : t.tScore.toFixed(1)}</span>
                          <span className="pb-0.5 text-[10.5px] font-bold uppercase tracking-wide text-gray-500">T-score</span>
                        </div>
                        <Meter percent={width} tone={tone} className="mt-2" />
                      </div>
                      <dl className="grid flex-1 basis-[9rem] grid-cols-2 gap-2">
                        <div>
                          <dt className="text-[10.5px] font-bold uppercase tracking-wide text-gray-500">Marks</dt>
                          <dd className="text-[14px] font-bold tabular-nums text-brand-ink">{t.marks} / {t.total}</dd>
                        </div>
                        <div>
                          <dt className="text-[10.5px] font-bold uppercase tracking-wide text-gray-500">Cut-off</dt>
                          <dd className="text-[14px] font-bold tabular-nums text-brand-ink">{cutOffT}</dd>
                        </div>
                      </dl>
                    </div>
                    {t.slug && (
                      <div className="pt-3">
                        <Link href={`/test/${t.slug}/result`} className={`${BTN_LINE} w-full`}>
                          Solutions
                          <span aria-hidden="true">→</span>
                        </Link>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
          <p className="mt-4 text-center text-[11.5px] font-semibold text-gray-500">Kautilya Classes · Psycho Test Portal · as per RDSO pattern</p>
        </div>
      </div>

      {leaders.length > 0 && (
        <section className="mt-8">
          <BlockTitle emoji="🏆" title={<>Leaderboard · {mockName} · Top 10</>} />
          {/* The rows read better as two columns once the screen is wide enough. */}
          <ol className={`${CARD} mt-3 px-3 py-2 md:columns-2 md:gap-x-6`}>
            {leaders.map((row) => (
              <li
                key={row.userId}
                className={`flex min-h-[44px] break-inside-avoid items-center gap-3 px-2 text-[13.5px] ${row.userId === myId ? "rounded-xl bg-[#e9effd] font-extrabold ring-1 ring-inset ring-brand-royal/25" : "border-b border-brand-line/70 last:border-b-0"}`}
              >
                <span className="flex w-12 shrink-0 items-center gap-1 tabular-nums text-gray-500">
                  {row.rank}
                  {/* A medal beside the first three ranks; the number stays. */}
                  {row.rank <= 3 && <span aria-hidden="true">{row.rank === 1 ? "🥇" : row.rank === 2 ? "🥈" : "🥉"}</span>}
                </span>
                <span className="min-w-0 flex-1 text-brand-ink">{row.name}{row.userId === myId ? " (you)" : ""}</span>
                <span className="font-extrabold tabular-nums text-brand-ink">{row.composite.toFixed(1)}</span>
              </li>
            ))}
          </ol>
        </section>
      )}
    </>
  );
}
