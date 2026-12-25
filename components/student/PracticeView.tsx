import Link from "@/components/Link";
import { StudentHeader } from "@/components/StudentHeader";
import { BTN_GO, BTN_NAVY, CARD, PAGE, PageBand, Stat, WRAP } from "@/components/student/ui";
import { BATTERIES } from "@/lib/wt/categories";
import type { BatteryProgress } from "@/lib/wt/progress";
import { MOCK_LINK_CODES, NEXT_EXAM_LABEL, studentSectionsOfBattery, type Section } from "@/lib/wt/sections";
import type { Series } from "@/lib/wt/series";
import { formatDate, formatDayMonth, indianDay } from "@/lib/format-time";
import { daysUntil } from "@/lib/settings";

/**
 * Practice, arranged as the hall is: the five batteries, and in each
 * every kind of test the hall's index lists, in the hall's order, with
 * its question count and clock. A kind with papers opens on its own
 * page; a kind the portal has not published papers for yet still shows,
 * marked so, so a candidate sees the whole battery they will face.
 * A series the index does not know (a name the admin made up) follows
 * the index in its battery.
 *
 * The five kinds to practise first for the coming exam (MOCK_LINK_CODES)
 * are named at the top and framed in gold below; the kind the student is
 * weakest at is named and marked.
 */
export interface PracticeInput {
  profile: { full_name: string; photoUrl: string | null };
  groups: Map<number, Series[]>;
  hidden: readonly number[];
  progress: BatteryProgress[];
  /** Paper ids the student has sat at least once. */
  sat: Set<string>;
  /** The best T-score per paper sat, by paper id; a paper not yet measured is absent. */
  bestT: Map<string, number>;
  /** When each paper was last sat, by paper id; a paper never sat is absent. */
  lastAt: Map<string, string>;
  now: number;
  /** The exam's date, when the institute has set one. */
  examDate: string | null;
  stages: { pass: number; average: number; target: number };
  /** True without the Sectional package: every test is shown, none opens. */
  locked?: boolean;
  /**
   * Where the pages read the test series: the package that opens the papers
   * still locked for this student (null: none is on sale). Left out, the
   * page speaks of the Sectional package as it always has.
   */
  pack?: { name: string; price: string; href: string } | null;
  /** Papers placed in the series that open on a day still to come. */
  soon?: { name: string; opensAt: string }[];
}

/** "15 Mar, 10:00 am", Indian time. */
function formatOpens(iso: string): string {
  return new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }).format(new Date(iso));
}

/** Where a test's card leads: its papers, or (while locked) the page given, which is the packages page. */
function paperHref(locked: string | false, battery: number, slug: string): string {
  return locked ? locked : `/practice/${battery}/${slug}`;
}

const ICON: Record<number, string> = { 1: "🧠", 2: "🧭", 3: "🧊", 4: "👁️", 5: "🔍" };

/** One colour per battery, so the five read apart at a glance. */
const TONE: Record<number, { bar: string; tint: string; soft: string; text: string; ring: string }> = {
  1: { bar: "from-[#6d28d9] to-[#a78bfa]", tint: "from-[#f3eefe]", soft: "bg-[#f3eefe]", text: "text-[#6d28d9]", ring: "hover:border-[#a78bfa]" },
  2: { bar: "from-[#1d4ed8] to-[#60a5fa]", tint: "from-[#e9effd]", soft: "bg-[#e9effd]", text: "text-[#1d4ed8]", ring: "hover:border-[#60a5fa]" },
  3: { bar: "from-[#0f766e] to-[#5eead4]", tint: "from-[#e6f6f4]", soft: "bg-[#e6f6f4]", text: "text-[#0f766e]", ring: "hover:border-[#5eead4]" },
  4: { bar: "from-[#b45309] to-[#fbbf24]", tint: "from-[#fdf3e3]", soft: "bg-[#fdf3e3]", text: "text-[#b45309]", ring: "hover:border-[#fbbf24]" },
  5: { bar: "from-[#be123c] to-[#fb7185]", tint: "from-[#fdebef]", soft: "bg-[#fdebef]", text: "text-[#be123c]", ring: "hover:border-[#fb7185]" },
};

/** One card: a section of the index (with or without papers), or a series outside it. */
interface Card {
  code: string | null;
  name: string;
  hindi: string | null;
  questions: string | null;
  time: string | null;
  series: Series | null;
}

function cardsOf(battery: number, series: Series[]): Card[] {
  const ofSection = (s: Section, found: Series | undefined): Card => ({
    code: s.code,
    name: s.name,
    hindi: s.hindi,
    questions: s.questionsNote ? `${s.questions} Q (${s.questionsNote})` : `${s.questions} Q`,
    time: s.timeNote ? `${s.timeMin} min (${s.timeNote})` : `${s.timeMin} min`,
    series: found ?? null,
  });
  const indexed = studentSectionsOfBattery(battery).map((s) =>
    ofSection(
      s,
      series.find((x) => x.section === s),
    ),
  );
  const extra = series.filter((x) => !x.section).map((x): Card => ({ code: null, name: x.name, hindi: null, questions: null, time: null, series: x }));
  return [...indexed, ...extra];
}

/** "today", "yesterday", "3 days ago", else the date. */
function ago(iso: string, now: number): string {
  const then = indianDay(iso);
  const today = indianDay(now);
  if (then === today) return "today";
  const days = Math.round((Date.parse(`${today}T00:00:00+05:30`) - Date.parse(`${then}T00:00:00+05:30`)) / 86400000);
  if (days === 1) return "yesterday";
  if (days < 7) return `${days} days ago`;
  return formatDate(iso);
}

/** The best T among a kind's papers, when any is measured. */
function bestOf(series: Series, bestT: Map<string, number>): number | null {
  const ts = series.papers.map((p) => bestT.get(p.id)).filter((t): t is number => t !== undefined);
  return ts.length ? Math.max(...ts) : null;
}

/** When a kind was last practised: the newest of its papers' last sittings. */
function lastOf(series: Series, lastAt: Map<string, string>): string | null {
  let latest: string | null = null;
  for (const p of series.papers) {
    const at = lastAt.get(p.id);
    if (at && (!latest || at > latest)) latest = at;
  }
  return latest;
}

const isMockKind = (code: string | null) => code !== null && MOCK_LINK_CODES.includes(code);

export function PracticeView({ profile, groups, hidden, progress, sat, bestT, lastAt, now, examDate, stages, locked: isLocked = false, pack, soon = [] }: PracticeInput) {
  // While locked, every card leads to the package that opens the papers.
  const locked: string | false = isLocked ? (pack === undefined ? "/packages#sectional" : pack?.href ?? "/packages") : false;
  const lockLabel = pack === undefined ? "In the Sectional package" : pack ? `In ${pack.name}` : "In a package";
  const batteries = BATTERIES.filter((b) => !hidden.includes(b.id));
  const allPapers = [...groups.values()].flat().flatMap((s) => s.papers);
  const satCount = allPapers.filter((p) => sat.has(p.id)).length;
  const allCards = batteries.flatMap((b) => cardsOf(b.id, groups.get(b.id) ?? []).map((c) => ({ ...c, battery: b.id })));
  const openTypes = allCards.filter((c) => c.series).length;
  const measured = progress.filter((p) => batteries.some((b) => b.id === p.battery) && p.bestT !== null);
  const cleared = measured.filter((p) => (p.bestT ?? 0) >= stages.pass).length;
  // The kind the student is weakest at: the lowest best T among the kinds
  // measured. One card, so the next sitting has an obvious place to go.
  let weakest: { card: (typeof allCards)[number]; t: number } | null = null;
  for (const c of allCards) {
    if (!c.series) continue;
    const t = bestOf(c.series, bestT);
    if (t !== null && (weakest === null || t < weakest.t)) weakest = { card: c, t };
  }
  const mockKinds = MOCK_LINK_CODES.map((code) => allCards.find((c) => c.code === code)).filter((c): c is (typeof allCards)[number] => c !== undefined);
  // The kinds at the pass mark, today's sittings, and the days to the exam.
  const kindsPassed = allCards.filter((c) => c.series && (bestOf(c.series, bestT) ?? -1) >= stages.pass).length;
  const todayCount = progress.filter((p) => batteries.some((b) => b.id === p.battery)).reduce((n, p) => n + p.today, 0);
  // A date that has gone by is not one to count down to: the row then reads as it does with no date set.
  const examLeft = examDate ? daysUntil(examDate, indianDay(now)) : null;
  const examIn = examLeft !== null && examLeft >= 0 ? examLeft : null;

  return (
    <div className={PAGE}>
      <StudentHeader name={profile.full_name || "Candidate"} photoUrl={profile.photoUrl} active="practice" />

      <PageBand
        emoji="🎯"
        eyebrow="Sectional practice · सेक्शनल अभ्यास"
        title="Practice Tests"
        hindi="अभ्यास परीक्षण"
        text={
          <>
            <p>
              All {allCards.length} tests of the RRB ALP CBAT, numbered as the RDSO guideline numbers them, each with the hall&apos;s question count and time limit. T-Score {stages.pass} in every battery is the pass mark and opens the Full Mocks; then aim for{" "}
              {stages.average}, then {stages.target}.
            </p>
            <p className="mt-1 text-[12.5px] text-blue-200" lang="hi">
              RRB ALP CBAT के सभी {allCards.length} टेस्ट, हॉल के क्रम, प्रश्न-संख्या और समय के साथ। हर बैटरी में T-Score {stages.pass} पास है और इससे Full Mock खुलते हैं; फिर {stages.average}, फिर {stages.target} का लक्ष्य।
            </p>
            <div className="mt-3 flex flex-wrap gap-1.5 text-[11px] font-bold">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-2.5 py-0.5 text-white">
                <span className="h-2 w-2 rounded-full bg-[#f87171]" aria-hidden="true" />
                below {stages.pass} · सुधार चाहिए
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-2.5 py-0.5 text-white">
                <span className="h-2 w-2 rounded-full bg-[#fbbf24]" aria-hidden="true" />
                {stages.pass}–{stages.target - 1} · pass
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-2.5 py-0.5 text-white">
                <span className="h-2 w-2 rounded-full bg-[#4ade80]" aria-hidden="true" />
                {stages.target}+ · target
              </span>
            </div>
          </>
        }
      >
        {/* Three tiles to a row on a phone, and a last row of two shares the width, so five tiles leave no hole; one row from a tablet up. */}
        <div className={`flex flex-wrap gap-2 sm:grid sm:gap-3 [&>*]:min-w-[30%] [&>*]:flex-1 ${examIn !== null ? "sm:grid-cols-6" : "sm:grid-cols-5"}`}>
          <Stat emoji="📝" value={satCount} of={allPapers.length} label="papers attempted" hindi="पेपर दिए" tone="amber" />
          <Stat emoji="📂" value={openTypes} of={allCards.length} label="tests open" hindi="टेस्ट खुले" />
          <Stat emoji="✅" value={kindsPassed} of={openTypes} label={`tests at ${stages.pass}+`} hindi="टेस्ट पास" tone="green" />
          <Stat emoji="🔋" value={cleared} of={batteries.length} label={`batteries at ${stages.pass}+`} hindi="बैटरी पास" tone="teal" />
          <Stat emoji="📅" value={todayCount} label="attempts today" hindi="आज दिए" tone="violet" />
          {examIn !== null && examDate && (
            <Stat emoji="⏰" value={examIn} label={examIn > 0 ? `days to exam · ${formatDayMonth(examDate)}` : "exam is today"} hindi="परीक्षा में दिन" tone="amber" />
          )}
        </div>

        <div className="mt-3 grid gap-3 sm:mt-4 lg:grid-cols-[1fr_340px]">
          {mockKinds.length > 0 && (
            // The five the railway's mock link for the coming exam gives,
            // one per battery: the first thing to practise, and framed in
            // gold on their cards below.
            <div className="rounded-2xl border-l-4 border-[#f59e0b] bg-[#fffaeb] p-3 text-gray-900 shadow-lg shadow-black/15 sm:p-4">
              <div className="flex items-start gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#fef3c7] text-[18px]" aria-hidden="true">
                  🌟
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[14px] font-extrabold leading-snug text-brand-navy" lang="hi">
                    {NEXT_EXAM_LABEL} में ये टेस्ट आएँगे: इनका अभ्यास सबसे पहले करें।
                  </p>
                  <p className="text-[12px] text-gray-600">Coming in {NEXT_EXAM_LABEL}: practise these first.</p>
                </div>
              </div>
              {/* 44 px tall on a phone, so a thumb lands on the one it means. */}
              <div className="mt-2.5 flex flex-wrap gap-1.5 sm:gap-2 sm:pl-12">
                {mockKinds.map((c) =>
                  c.series ? (
                    <Link key={c.code} href={paperHref(locked, c.battery, c.series.slug)} className="inline-flex min-h-[44px] items-center gap-1 rounded-full border border-[#f59e0b]/60 bg-white px-3 text-[12px] font-bold text-brand-navy shadow-sm transition hover:bg-[#fef3c7] md:min-h-[34px] md:px-3.5 md:text-[12.5px]">
                      <span className="text-[#b45309]">{c.code}</span> {c.name}
                    </Link>
                  ) : (
                    <span key={c.code} className="inline-flex min-h-[44px] items-center gap-1 rounded-full border border-gray-200 bg-white/70 px-3 text-[12px] font-bold text-gray-500 md:min-h-[34px] md:px-3.5 md:text-[12.5px]">
                      <span className="text-[#b45309]">{c.code}</span> {c.name}
                    </span>
                  ),
                )}
              </div>
            </div>
          )}

          {weakest && weakest.card.series ? (
            // Where to start today: the kind with the lowest best T.
            <div className="flex flex-col rounded-2xl border-l-4 border-[#e11d48] bg-[#fff1f2] p-3 text-gray-900 shadow-lg shadow-black/15 sm:p-4">
              <p className="text-[11px] font-bold uppercase tracking-[0.15em] text-[#be123c]">▼ Your weakest · सबसे कमज़ोर</p>
              <p className="mt-1 text-[17px] font-extrabold leading-tight text-brand-navy">{weakest.card.name}</p>
              <p className="mt-0.5 text-[12.5px] text-gray-700">
                best T <span className="font-extrabold text-[#be123c]">{weakest.t.toFixed(0)}</span> · {weakest.t >= stages.pass ? `above the pass mark ${stages.pass}, lowest of yours` : `below the pass mark ${stages.pass}`}
              </p>
              {/* The Hindi line and the button share a row, which keeps the band shorter on a phone. */}
              <div className="mt-1.5 flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
                <p className="text-[12px] text-gray-600" lang="hi">
                  आज यहीं से शुरू करें।
                </p>
                {/* The page's one warm button. Without the package the warm one is the packages button below, so this one turns navy. */}
                <Link href={paperHref(locked, weakest.card.battery, weakest.card.series.slug)} className={locked ? BTN_NAVY : BTN_GO}>
                  Practise now →
                </Link>
              </div>
            </div>
          ) : (
            <div className="flex flex-col rounded-2xl border-l-4 border-gray-400 bg-white p-3 text-gray-900 shadow-lg shadow-black/15 sm:p-4">
              <p className="text-[11px] font-bold uppercase tracking-[0.15em] text-gray-500">Your weakest · सबसे कमज़ोर</p>
              <p className="mt-1 text-[15px] font-extrabold leading-tight text-brand-navy">
                <span aria-hidden="true">⏳</span> Not measured yet
              </p>
              <p className="mt-0.5 text-[12.5px] text-gray-700">Sit any paper and your weakest kind shows here, with a button straight to it.</p>
              <p className="text-[12px] text-gray-600" lang="hi">
                कोई भी पेपर दें, सबसे कमज़ोर टेस्ट यहाँ दिखेगा।
              </p>
            </div>
          )}
        </div>
      </PageBand>

      <main className={`${WRAP} flex-1 py-5 sm:py-6`}>
        {!locked && pack && (
          <p className="mb-4 flex flex-wrap items-center gap-x-2 gap-y-1 rounded-2xl border border-brand-line bg-white px-4 py-3 text-[13.5px] text-gray-700 shadow-soft">
            <span aria-hidden="true">🎁</span>
            <span className="min-w-0 flex-1">
              The free papers are open for you. Every paper opens with <b className="text-brand-ink">{pack.name}</b> ({pack.price}).
            </span>
            <Link href={pack.href} className="font-bold text-brand-royal underline">
              See the package →
            </Link>
          </p>
        )}
        {soon.length > 0 && (
          <p className="mb-4 rounded-2xl border border-brand-line bg-brand-mist px-4 py-3 text-[13px] text-gray-700">
            <span aria-hidden="true">🗓️</span> <b className="text-brand-ink">Opening soon:</b>{" "}
            {soon.slice(0, 4).map((x, i) => (
              <span key={`${x.name}:${x.opensAt}`}>
                {i > 0 && " · "}
                {x.name} <span className="text-gray-500">({formatOpens(x.opensAt)})</span>
              </span>
            ))}
            {soon.length > 4 && ` · and ${soon.length - 4} more`}
          </p>
        )}
        {locked && (
          // On a phone the words sit above the button, each the full width; beside each other they squeezed the words into a thin column.
          <section className="flex flex-col gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 sm:flex-row sm:items-center sm:px-5">
            <div className="flex min-w-0 flex-1 items-start gap-3 sm:items-center">
              <span className="text-[24px] leading-none" aria-hidden="true">
                🔒
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[14px] font-bold text-amber-900">
                  {pack === undefined
                    ? "Practice papers are in the Sectional package. Every test below is what the hall gives; each opens with the package."
                    : pack
                      ? `Practice papers open with ${pack.name} (${pack.price}). Every test below is what the hall gives; each opens with the package.`
                      : "Practice papers open with a package. Every test below is what the hall gives; ask the institute for yours."}
                </p>
                <p className="mt-0.5 text-[12.5px] text-amber-800" lang="hi">
                  {pack === undefined ? "प्रैक्टिस पेपर सेक्शनल पैकेज में हैं। नीचे सभी टेस्ट देख सकते हैं; पैकेज के साथ हर टेस्ट खुल जाएगा।" : "प्रैक्टिस पेपर पैकेज के साथ खुलते हैं। नीचे सभी टेस्ट देख सकते हैं; पैकेज के साथ हर टेस्ट खुल जाएगा।"}
                </p>
              </div>
            </div>
            <Link href={locked || "/packages"} className={`${BTN_GO} w-full shrink-0 sm:w-auto`}>
              See packages and prices →
            </Link>
          </section>
        )}
        {batteries.map((b) => {
          const tone = TONE[b.id] ?? TONE[2];
          const series = groups.get(b.id) ?? [];
          const cards = cardsOf(b.id, series);
          const open = cards.filter((c) => c.series).length;
          const prog = progress.find((p) => p.battery === b.id);
          const t = prog?.bestT ?? null;
          const papers = series.flatMap((s) => s.papers);
          const done = papers.filter((p) => sat.has(p.id)).length;
          const pct = papers.length ? Math.round((done / papers.length) * 100) : 0;
          return (
            <section key={b.id} id={`battery-${b.id}`} className={`mt-5 scroll-mt-4 overflow-hidden first:mt-0 ${CARD}`}>
              <div className={`h-1.5 bg-gradient-to-r ${tone.bar}`} />
              <div className={`bg-gradient-to-r ${tone.tint} to-white px-4 py-4 sm:px-5`}>
                <div className="flex flex-wrap items-center gap-3 sm:gap-4">
                  <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${tone.bar} text-[24px] shadow-md`} aria-hidden="true">
                    {ICON[b.id]}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className={`text-[11px] font-bold uppercase tracking-[0.15em] ${tone.text}`}>Test {b.id} of 5</p>
                    <h2 className="text-[17px] font-extrabold leading-tight text-brand-ink sm:text-[18px]">
                      {b.title}{" "}
                      {/* Kept in one piece, so the slash never ends a line with the Hindi name on the next. */}
                      <span className="inline-block text-[14px] font-normal text-gray-500" lang="hi">
                        / {b.hindi}
                      </span>
                    </h2>
                    <p className="mt-0.5 text-[12.5px] text-gray-500">
                      {cards.length} test types · {open} open · {papers.length} paper{papers.length === 1 ? "" : "s"}
                    </p>
                  </div>
                  {/* On a phone these two take a row of their own under the title, so the title keeps the full width and the bar shows there too. */}
                  <div className="flex w-full items-center gap-3 sm:w-auto sm:gap-5">
                    <div className="min-w-0 flex-1 sm:w-36 sm:flex-none">
                      <div className="flex justify-between text-[11px] font-bold uppercase tracking-wide text-gray-500">
                        <span>Attempted</span>
                        <span className="tabular-nums">
                          {done}/{papers.length}
                        </span>
                      </div>
                      <div className="mt-1 h-2 overflow-hidden rounded-full bg-white/80 ring-1 ring-black/5">
                        <div className={`h-full rounded-full bg-gradient-to-r ${pct === 100 ? "from-green-600 to-green-400" : tone.bar}`} style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                    <TChip t={t} stages={stages} />
                  </div>
                </div>
              </div>

              <div className="grid gap-3 p-3.5 sm:grid-cols-2 sm:p-5 lg:grid-cols-3 xl:grid-cols-4">
                {cards.map((c) =>
                  c.series ? (
                    <OpenCard
                      key={c.code ?? c.series.slug}
                      card={c}
                      series={c.series}
                      battery={b.id}
                      sat={sat}
                      bestT={bestT}
                      stages={stages}
                      marks={{ mockKind: isMockKind(c.code), weakest: weakest !== null && weakest.card.series === c.series, last: lastOf(c.series, lastAt), now }}
                      locked={locked}
                      lockLabel={lockLabel}
                    />
                  ) : (
                    <SoonCard key={c.code ?? c.name} card={c} mockKind={isMockKind(c.code)} />
                  ),
                )}
              </div>
            </section>
          );
        })}

        <p className="mt-6 text-[12px] leading-relaxed text-gray-500">
          <span className="rounded-full border border-dashed border-gray-300 bg-white px-1.5 py-0.5 font-bold text-gray-500">Coming soon</span> tests are in the hall&apos;s battery; their practice papers open here as they are published.
          <span lang="hi"> ये टेस्ट हॉल की परीक्षा में हैं; इनके प्रैक्टिस पेपर जैसे-जैसे बनेंगे, यहीं खुलेंगे।</span> A gold frame marks a test to practise first for {NEXT_EXAM_LABEL}.
          <span lang="hi"> सुनहरा फ्रेम = {NEXT_EXAM_LABEL} के लिए सबसे पहले अभ्यास करें।</span>
        </p>
      </main>
    </div>
  );
}

function TChip({ t, stages }: { t: number | null; stages: { pass: number; target: number } }) {
  const style = t === null ? "border-gray-200 bg-white text-gray-500" : t >= stages.target ? "border-green-200 bg-green-50 text-green-700" : t >= stages.pass ? "border-amber-200 bg-amber-50 text-amber-700" : "border-red-200 bg-red-50 text-red-700";
  const word = t === null ? "not yet" : t >= stages.target ? "target" : t >= stages.pass ? "passed" : "below pass";
  return (
    <div className={`min-w-[92px] shrink-0 rounded-xl border px-3 py-1.5 text-center shadow-sm ${style}`}>
      <div className="text-[20px] font-extrabold tabular-nums leading-tight">{t === null ? "—" : t.toFixed(0)}</div>
      <div className="text-[10px] font-bold uppercase tracking-wide">best T · {word}</div>
    </div>
  );
}

/** The test type's own best T-score, on its card: the best of its papers. */
function BestT({ t, done, stages }: { t: number | null; done: boolean; stages: { pass: number; target: number } }) {
  if (t === null) {
    return (
      <span className="shrink-0 rounded-lg border border-gray-200 bg-gray-50 px-2 py-1 text-center leading-tight text-gray-500" title={done ? "Too few students on these papers yet to measure a T-score" : "Not attempted yet"}>
        <span className="block text-[14px] font-extrabold">—</span>
        <span className="block text-[10px] font-bold uppercase">best T</span>
      </span>
    );
  }
  const style = t >= stages.target ? "border-green-200 bg-green-50 text-green-700" : t >= stages.pass ? "border-amber-200 bg-amber-50 text-amber-700" : "border-red-200 bg-red-50 text-red-700";
  return (
    <span className={`shrink-0 rounded-lg border px-2 py-1 text-center leading-tight ${style}`}>
      <span className="block text-[14px] font-extrabold tabular-nums">{t.toFixed(0)}</span>
      <span className="block text-[10px] font-bold uppercase">best T</span>
    </span>
  );
}

function Chip({ children, muted }: { children: React.ReactNode; muted?: boolean }) {
  return <span className={`rounded-md px-1.5 py-0.5 text-[11.5px] font-bold tabular-nums ${muted ? "bg-gray-100 text-gray-500" : "bg-[#eef2fb] text-brand-navy"}`}>{children}</span>;
}

/** The code in its battery's colour; a gold star on it for a test the railway's mock link gives for the coming exam. */
function CodeBadge({ code, battery, star, muted = false }: { code: string; battery: number; star: boolean; muted?: boolean }) {
  const tone = TONE[battery] ?? TONE[2];
  return (
    <span className="relative shrink-0">
      <span className={`flex h-8 w-8 items-center justify-center rounded-full text-[12px] font-extrabold ${muted ? "bg-gray-200 text-gray-600" : `bg-gradient-to-br ${tone.bar} text-white shadow`}`}>{code}</span>
      {star && (
        <span className="absolute -right-1.5 -top-1.5 text-[12px] drop-shadow" aria-label={`Coming in ${NEXT_EXAM_LABEL}: practise this first`} title={`Coming in ${NEXT_EXAM_LABEL}: practise this first`}>
          🌟
        </span>
      )}
    </span>
  );
}

/** What a card is marked with besides its figures. */
interface Marks {
  /** One of the five the railway's mock link gives for the coming exam. */
  mockKind: boolean;
  /** The kind the student is weakest at. */
  weakest: boolean;
  /** When the kind was last practised. */
  last: string | null;
  now: number;
}

function OpenCard({ card, series, battery, sat, bestT, stages, marks, locked = false, lockLabel = "In the Sectional package" }: { card: Card; series: Series; battery: number; sat: Set<string>; bestT: Map<string, number>; stages: { pass: number; target: number }; marks: Marks; locked?: string | false; lockLabel?: string }) {
  const tone = TONE[battery] ?? TONE[2];
  const done = series.papers.filter((p) => sat.has(p.id)).length;
  const pct = series.papers.length ? Math.round((done / series.papers.length) * 100) : 0;
  const t = bestOf(series, bestT);
  const frame = marks.mockKind ? "border-[#f59e0b] bg-gradient-to-b from-[#fffbeb] to-white shadow-[0_0_0_3px_rgba(251,191,36,0.22)]" : `border-brand-line bg-white shadow-soft ${tone.ring}`;
  return (
    <Link href={paperHref(locked, battery, series.slug)} className={`flex flex-col overflow-hidden rounded-xl border transition hover:-translate-y-0.5 hover:shadow-lift ${frame}`}>
      <div className={`h-1 bg-gradient-to-r ${marks.mockKind ? "from-[#f59e0b] to-[#fde68a]" : tone.bar}`} />
      <div className="flex flex-1 flex-col p-3.5">
        <div className="flex items-start gap-2.5">
          {card.code && <CodeBadge code={card.code} battery={battery} star={marks.mockKind} />}
          <div className="min-w-0 flex-1">
            <div className="text-[14.5px] font-extrabold leading-tight text-brand-ink">{card.name}</div>
            {card.hindi && (
              <div className="mt-0.5 text-[12px] leading-tight text-gray-500" lang="hi">
                {card.hindi}
              </div>
            )}
          </div>
          <BestT t={t} done={done > 0} stages={stages} />
        </div>
        {marks.weakest && (
          <div className="mt-2.5">
            <span className="rounded-full border border-red-200 bg-gradient-to-r from-red-50 to-rose-100 px-2 py-0.5 text-[11px] font-bold text-red-700" title="Your lowest best T-score">
              ▼ Weakest · सबसे कमज़ोर
            </span>
          </div>
        )}
        {card.questions && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            <Chip>{card.questions}</Chip>
            <Chip>{card.time}</Chip>
          </div>
        )}
        <div className="mt-auto pt-3">
          {locked ? (
            <div className="flex items-center justify-between gap-2 text-[12px]">
              <span className="text-gray-600">
                {series.papers.length} paper{series.papers.length === 1 ? "" : "s"}
              </span>
              <span className="shrink-0 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800">🔒 {lockLabel}</span>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between gap-2 text-[12px]">
                <span className="text-gray-600">
                  {series.papers.length} paper{series.papers.length === 1 ? "" : "s"} · {done} attempted
                </span>
                {/* The whole card is the link; this is its word for what a tap does, set as a small button in the battery's colour. */}
                <span className={`shrink-0 rounded-full px-2.5 py-1 text-[11.5px] font-bold ${tone.soft} ${tone.text}`}>{done === 0 ? "Start" : pct === 100 ? "Reattempt" : "Continue"} ›</span>
              </div>
              <div className="mt-1 text-[11.5px] text-gray-500">
                {marks.last ? `Last practised ${ago(marks.last, marks.now)}` : "Not started yet"}
                <span className="ml-1" lang="hi">
                  {marks.last ? "· पिछली बार" : "· अभी शुरू नहीं"}
                </span>
              </div>
              <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-[#eef1f6]">
                <div className={`h-full rounded-full bg-gradient-to-r ${pct === 100 ? "from-green-600 to-green-400" : tone.bar}`} style={{ width: `${pct}%` }} />
              </div>
            </>
          )}
        </div>
      </div>
    </Link>
  );
}

function SoonCard({ card, mockKind = false }: { card: Card; mockKind?: boolean }) {
  return (
    <div className={`flex flex-col rounded-xl border border-dashed p-3.5 ${mockKind ? "border-[#f59e0b] bg-gradient-to-b from-[#fffbeb] to-[#fafbfd]" : "border-gray-300 bg-[#fafbfd]"}`} aria-label={`${card.name}: coming soon`}>
      <div className="flex items-start gap-2.5">
        {card.code && <CodeBadge code={card.code} battery={0} star={mockKind} muted />}
        <div className="min-w-0 flex-1">
          <div className="text-[14.5px] font-extrabold leading-tight text-gray-700">{card.name}</div>
          {card.hindi && (
            <div className="mt-0.5 text-[12px] leading-tight text-gray-500" lang="hi">
              {card.hindi}
            </div>
          )}
        </div>
      </div>
      {card.questions && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          <Chip muted>{card.questions}</Chip>
          <Chip muted>{card.time}</Chip>
        </div>
      )}
      <div className="mt-auto pt-3">
        <span className="inline-flex items-center gap-1 rounded-full border border-dashed border-gray-300 bg-white px-2 py-0.5 text-[11px] font-bold text-gray-500">
          <span aria-hidden="true">⏳</span> Coming soon · जल्द
        </span>
      </div>
    </div>
  );
}
