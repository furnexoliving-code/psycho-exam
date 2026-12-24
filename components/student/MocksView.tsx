import Link from "@/components/Link";
import { HALL_ORDER, hallPosition } from "@/lib/wt/categories";
import { formatDateTime, formatDayMonth } from "@/lib/format-time";
import { StudentHeader } from "@/components/StudentHeader";
import { BTN_GO, BTN_LINE, BTN_NAVY, BlockTitle, CARD, CHIP, CHIP_ON, EmptyState, LINK_GO, PAGE, PageBand, Pill, Stat, StatRow, WRAP } from "@/components/student/ui";
import { scoreOutOf30, type MockResult, type MockSize, type MockStatus, type MockTest } from "@/lib/wt/mock";

/**
 * Every Full Mock, sorted into what matters now: the one in progress, the
 * ones open, the ones coming, the ones done, the ones over. Built for
 * fifty and more: each group is a compact list, and a filter row narrows
 * it to one group.
 */
export interface MockCard {
  mock: MockTest;
  status: MockStatus;
  /** How many times this student has finished it. */
  used: number;
  /** The student's best result, if any. */
  best: (MockResult & { mockName: string; mockSlug: string }) | null;
  /** The newest result, if any. */
  latest: (MockResult & { mockName: string; mockSlug: string }) | null;
  inProgress: boolean;
  /** False when the student's packages do not cover this mock (and it is not the free one). */
  inPackage: boolean;
  /** Where the pages read the test series: the package that opens this mock while it is locked (null: none on sale), and whether it was placed lately. */
  offer?: { name: string; price: string; href: string } | null;
  fresh?: boolean;
  /** The mock's questions together and the whole sitting's minutes; null when not known. */
  size?: MockSize | null;
}

export interface MocksInput {
  profile: { full_name: string; photoUrl: string | null };
  cards: MockCard[];
  passT: number;
  /** The filter in force: all | open | upcoming | done | closed. */
  filter: string;
  /** True when a package covers the Full Mocks; false shows the way to buy one. */
  hasPackage?: boolean;
  /**
   * Where the pages read the test series: the package that opens the Full
   * Mocks still locked (null: none on sale). Left out, the page speaks of
   * the Full Mock package as it always has.
   */
  pack?: { name: string; price: string; href: string } | null;
  /** Full Mocks placed in the series that open on a day still to come. */
  soon?: { name: string; opensAt: string }[];
}

const GROUPS: { id: string; emoji: string; label: string; hindi: string; pick: (c: MockCard) => boolean }[] = [
  // Every mock sits in exactly one group.
  { id: "open", emoji: "🟢", label: "Open now", hindi: "अभी खुले", pick: (c) => c.status === "live" && c.latest === null },
  { id: "upcoming", emoji: "⏳", label: "Upcoming", hindi: "आने वाले", pick: (c) => c.status === "scheduled" },
  { id: "done", emoji: "✅", label: "Completed by you", hindi: "आपने पूरे किए", pick: (c) => c.latest !== null },
  { id: "closed", emoji: "🔒", label: "Closed", hindi: "बंद", pick: (c) => c.status === "closed" && c.latest === null },
];

/*
 * Only the look of a row on a phone or a narrow tablet. Below lg a row is
 * a small card: the button or the state sits beside the name, and
 * everything else takes a line of its own under the name, so the score
 * shows on a phone too and the name is never squeezed by what stands
 * beside it. From lg up the row is one line with four columns that line
 * up from row to row.
 */
const BESIDE = "max-lg:col-start-3 max-lg:row-start-1 max-lg:self-center";
const UNDER = "max-lg:col-span-2 max-lg:col-start-2";

export function MocksView({ profile, cards, passT, filter, hasPackage = true, pack, soon = [] }: MocksInput) {
  const inProgress = cards.find((c) => c.inProgress) ?? null;
  // The free mock has a card of its own at the top; the lists hold the rest.
  const free = cards.find((c) => c.mock.isFree && c.status === "live") ?? null;
  const listed = free ? cards.filter((c) => c !== free) : cards;
  const groups = GROUPS.map((g) => ({ ...g, cards: listed.filter(g.pick) })).filter((g) => (filter === "all" ? g.cards.length > 0 : g.id === filter));
  const done = cards.filter((c) => c.latest).length;
  const bestOut30 = cards.map((c) => (c.best ? scoreOutOf30(c.best.tests) : null)).filter((x): x is number => x !== null);
  const topScore = bestOut30.length ? Math.max(...bestOut30) : null;

  return (
    <div className={PAGE}>
      <StudentHeader name={profile.full_name || "Candidate"} photoUrl={profile.photoUrl} active="mocks" />
      <PageBand emoji="🏁" title="Full Mock Tests" hindi="पूर्ण मॉक टेस्ट" text="All five tests in the hall's order, one sitting, one scorecard out of 30. Every Full Mock in your package is open to sit.">
        <StatRow count={3}>
          <Stat emoji="🗂️" value={String(cards.length)} label="mocks" />
          <Stat emoji="✅" tone="green" value={String(done)} label="completed" />
          <Stat emoji="🏆" tone="amber" value={topScore === null ? "—" : topScore.toFixed(1)} label="best / 30" />
        </StatRow>
      </PageBand>
      <main className={`${WRAP} flex flex-1 flex-col gap-5 py-5 sm:py-6`}>
        {inProgress && (
          <section className="flex flex-col gap-3 rounded-2xl border border-[#c9d8fb] bg-gradient-to-r from-[#e9effd] to-white px-4 py-4 shadow-soft sm:flex-row sm:items-center sm:px-5">
            <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1.5">
              <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-brand-royal px-2.5 py-0.5 text-[11.5px] font-bold text-white">
                <span aria-hidden="true">⏱️</span> In progress
              </span>
              <span className="text-[15px] font-extrabold text-brand-ink">{inProgress.mock.name}</span>
              <span className="text-[13px] text-gray-600 max-sm:basis-full">The clock is running. Pick up where you were.</span>
            </div>
            <Link href={`/mock/${inProgress.mock.slug}`} className={BTN_GO}>
              Continue →
            </Link>
          </section>
        )}

        {free && !free.inProgress && <FreeMockCard card={free} passT={passT} quiet={inProgress !== null} />}

        <nav className="flex flex-wrap gap-2" aria-label="Show">
          <Chip href="/mocks" active={filter === "all"} label="All" count={listed.length} />
          {GROUPS.map((g) => (
            <Chip key={g.id} href={`/mocks?show=${g.id}`} active={filter === g.id} label={g.label} count={listed.filter(g.pick).length} />
          ))}
        </nav>

        {!hasPackage && (
          <div className="flex flex-col gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-4 shadow-soft sm:flex-row sm:items-center sm:px-5">
            <div className="flex min-w-0 flex-1 items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-[20px] ring-1 ring-amber-200" aria-hidden="true">
                🔒
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[14.5px] font-bold leading-snug text-amber-900">
                  {pack === undefined
                    ? free
                      ? "The other Full Mocks are in the Full Mock package."
                      : "Full Mocks are in the Full Mock package. Ask at the institute to add it."
                    : pack
                      ? `${free ? "The other Full Mocks open" : "Full Mocks open"} with ${pack.name} (${pack.price}).`
                      : `${free ? "The other Full Mocks open" : "Full Mocks open"} with a package. Ask at the institute to add it.`}
                </p>
                <p className="mt-0.5 text-[13px] text-amber-800" lang="hi">
                  {pack === undefined
                    ? free
                      ? "बाकी फुल मॉक टेस्ट फुल मॉक पैकेज में हैं।"
                      : "फुल मॉक टेस्ट फुल मॉक पैकेज में हैं। संस्थान से पूछें।"
                    : free
                      ? "बाकी फुल मॉक टेस्ट पैकेज के साथ खुलते हैं।"
                      : "फुल मॉक टेस्ट पैकेज के साथ खुलते हैं। संस्थान से पूछें।"}
                </p>
              </div>
            </div>
            <Link href={pack === undefined ? "/packages#full" : pack?.href ?? "/packages"} className={BTN_NAVY}>
              See packages →
            </Link>
          </div>
        )}
        {soon.length > 0 && (
          <p className="mt-3 rounded-2xl border border-brand-line bg-brand-mist px-4 py-3 text-[13px] text-gray-700">
            <span aria-hidden="true">🗓️</span> <b className="text-brand-ink">Opening soon:</b>{" "}
            {soon.slice(0, 4).map((x, i) => (
              <span key={`${x.name}:${x.opensAt}`}>
                {i > 0 && " · "}
                {x.name} <span className="text-gray-500">({new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }).format(new Date(x.opensAt))})</span>
              </span>
            ))}
            {soon.length > 4 && ` · and ${soon.length - 4} more`}
          </p>
        )}

        {cards.length === 0 && <EmptyState emoji="🗓️" title="Full Mocks will appear here when the institute opens them." />}

        {groups.map((g) => (
          <section key={g.id}>
            <BlockTitle emoji={g.emoji} title={g.label} hindi={g.hindi} count={g.cards.length} />
            {g.cards.length === 0 ? (
              <div className="mt-3">
                <EmptyState emoji="📭" title="Nothing here." />
              </div>
            ) : (
              <ul className={`${CARD} mt-3 divide-y divide-brand-line`}>
                {g.cards.map((c) => (
                  <MockRow key={c.mock.id} card={c} passT={passT} />
                ))}
              </ul>
            )}
          </section>
        ))}
      </main>
    </div>
  );
}

/** How a finished sitting ended, as a pill: qualified, not qualified, or not judged yet. */
function Verdict({ qualified, className = "" }: { qualified: MockResult["qualified"]; className?: string }) {
  return (
    <Pill tone={qualified === true ? "green" : qualified === false ? "red" : "amber"} className={className}>
      <span aria-hidden="true">{qualified === true ? "✅" : qualified === false ? "❌" : "🟡"}</span>
      {qualified === true ? "Qualified" : qualified === false ? "Not qualified" : "Pending"}
    </Pill>
  );
}

/**
 * The free Full Mock, on a card of its own: the first thing a new account
 * does, so it is not one row among the others. Before the sitting a
 * Start button; after it the score and the scorecard. `quiet` is only
 * about the look: while another mock's clock is running, Continue is the
 * one warm button on the page, so Start here steps back to navy.
 */
function FreeMockCard({ card, passT, quiet }: { card: MockCard; passT: number; quiet: boolean }) {
  const { mock, latest, used } = card;
  const out30 = latest ? scoreOutOf30(latest.tests) : null;
  const left = mock.maxAttempts === null ? null : Math.max(0, mock.maxAttempts - used);
  const canSit = left === null || left > 0;
  return (
    <section className="relative overflow-hidden rounded-2xl border border-emerald-200 bg-gradient-to-br from-emerald-50 via-white to-amber-50 p-4 pt-5 shadow-lift sm:p-6">
      <div className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-emerald-500 via-brand-gold to-brand-flame" aria-hidden="true" />
      <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 gap-y-3 md:grid-cols-[auto_minmax(0,1fr)_auto] md:gap-x-5 md:gap-y-1.5">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500 to-emerald-400 text-[24px] shadow-md md:row-span-2 md:h-14 md:w-14 md:self-start md:text-[28px]" aria-hidden="true">
          🎁
        </span>
        <div className="min-w-0">
          <p className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-emerald-700">
            Free Full Mock · free for every account{" "}
            <span className="font-semibold normal-case tracking-normal" lang="hi">
              · हर अकाउंट के लिए मुफ्त
            </span>
          </p>
          <h2 className="mt-0.5 text-[20px] font-extrabold leading-tight tracking-tight text-brand-ink sm:text-[22px]">{mock.name}</h2>
        </div>
        <div className="col-span-2 min-w-0 md:col-span-1 md:col-start-2">
          <p className="text-[13.5px] leading-relaxed text-gray-700">
            All {mock.paperIds.length} tests in the hall&apos;s order{card.size && card.size.questions > 0 ? ` — ${card.size.questions} questions, about ${card.size.minutes} minutes` : ""}, one sitting, a scorecard with every test&apos;s T-Score and a score out of 30.
            {left !== null && (
              <>
                {" "}
                ·{" "}
                <b>
                  {left} of {mock.maxAttempts}
                </b>{" "}
                attempt{mock.maxAttempts === 1 ? "" : "s"} left
              </>
            )}
          </p>
          <p className="mt-0.5 text-[13px] leading-relaxed text-gray-500" lang="hi">
            पाँचों टेस्ट हॉल के क्रम में, एक बैठक में; अंत में हर टेस्ट का T-Score और 30 में से अंक।
          </p>
        </div>
        <div className="col-span-2 flex flex-col items-stretch gap-2 md:col-span-1 md:col-start-3 md:row-span-2 md:row-start-1 md:items-end md:self-center">
          {latest ? (
            <>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 md:justify-end">
                <span className="whitespace-nowrap">
                  <span className="text-[28px] font-extrabold leading-none tabular-nums text-brand-ink">{out30 === null ? "—" : out30.toFixed(1)}</span>
                  <span className="text-[12px] font-semibold text-gray-500"> / 30 · {formatDayMonth(latest.submittedAt)}</span>
                </span>
                <Verdict qualified={latest.qualified} />
              </div>
              <div className="flex gap-2">
                <Link href={`/mock/${mock.slug}/result`} className={`${BTN_NAVY} max-md:flex-1`}>
                  Scorecard →
                </Link>
                {canSit && (
                  <Link href={`/mock/${mock.slug}`} className={`${BTN_LINE} max-md:flex-1`}>
                    Reattempt
                  </Link>
                )}
              </div>
            </>
          ) : canSit ? (
            <>
              <Link href={`/mock/${mock.slug}`} className={`${quiet ? BTN_NAVY : BTN_GO} !min-h-[50px] !px-7 !text-[15.5px]`}>
                Start the free Full Mock ▶
              </Link>
              <span className="text-center text-[12.5px] text-gray-600 md:text-right" lang="hi">
                अभी शुरू करें, कोई पैकेज नहीं चाहिए
              </span>
            </>
          ) : (
            <span className="rounded-xl bg-gray-100 px-4 py-2.5 text-center text-[13px] font-bold text-gray-600">Attempt used</span>
          )}
        </div>
      </div>
      {latest && (
        <div className="mt-4 grid grid-cols-5 items-center gap-1.5 border-t border-emerald-100 pt-3 text-[12.5px] text-gray-600 md:flex md:flex-wrap">
          {HALL_ORDER.map((b) => {
            const t = latest.tests.find((x) => x.battery === b)?.tScore ?? null;
            return (
              <Pill key={b} tone={t === null ? "gray" : t >= passT ? "green" : "red"} className="justify-center max-md:!px-1">
                T{hallPosition(b)} · {t === null ? "—" : t.toFixed(0)}
              </Pill>
            );
          })}
          <span className="max-md:col-span-5 md:ml-1">pass mark {passT}</span>
        </div>
      )}
    </section>
  );
}

function MockRow({ card, passT }: { card: MockCard; passT: number }) {
  const { mock, status, latest, best, used, inProgress, inPackage, size, offer, fresh } = card;
  const out30 = latest ? scoreOutOf30(latest.tests) : null;
  const bestOut = best ? scoreOutOf30(best.tests) : null;
  const left = mock.maxAttempts === null ? null : Math.max(0, mock.maxAttempts - used);
  const when = status === "scheduled" && mock.opensAt ? `Opens ${formatDateTime(mock.opensAt)}` : status === "live" && mock.closesAt ? `Till ${formatDateTime(mock.closesAt)}` : status === "closed" ? "Over" : "Open now";
  return (
    <li className="grid grid-cols-[44px_minmax(0,1fr)_auto] items-start gap-x-3 gap-y-1.5 px-4 py-3.5 lg:grid-cols-[44px_minmax(0,1fr)_210px_216px] lg:items-center lg:gap-x-4 lg:px-5">
      <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-[#eef2fb] to-[#dbe7ff] text-[12px] font-extrabold text-brand-navy">M{mock.sortOrder || ""}</span>
      <div className="min-w-0 max-lg:contents">
        <Link href={`/mock/${mock.slug}`} className="block text-[15px] font-bold leading-snug text-brand-ink [overflow-wrap:anywhere] hover:text-brand-royal hover:underline max-lg:flex max-lg:min-h-[44px] max-lg:flex-wrap max-lg:items-center max-lg:gap-x-2">
          {mock.name}
          {fresh && <span className="ml-2 rounded-full bg-amber-100 px-2 py-0.5 align-middle text-[10.5px] font-extrabold uppercase tracking-wide text-amber-800">New</span>}
          {mock.isFree && (
            <Pill tone="green" className="uppercase lg:ml-2 lg:align-middle">
              <span aria-hidden="true">🎁</span> Free
            </Pill>
          )}
        </Link>
        <div className={`text-[12.5px] leading-relaxed text-gray-600 max-lg:-mt-2 lg:mt-0.5 ${UNDER}`}>
          <span className="max-lg:whitespace-nowrap">{mock.paperIds.length} tests</span>
          {size && size.questions > 0 && (
            <>
              {" "}
              · <span className="font-semibold text-gray-800 max-lg:whitespace-nowrap">{size.questions} Q · {size.minutes} min</span>
            </>
          )}{" "}
          · <span className="max-lg:whitespace-nowrap">{when}</span>
          {left !== null && (
            <>
              {" "}
              ·{" "}
              <span className="max-lg:whitespace-nowrap">
                {left} of {mock.maxAttempts} attempt{mock.maxAttempts === 1 ? "" : "s"} left
              </span>
            </>
          )}
        </div>
      </div>
      {/* The score shows at every width; a row with no sitting yet says so from lg up only, where there is a column for it. */}
      <div className={`flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12.5px] ${latest ? UNDER : "max-lg:hidden"}`}>
        {latest ? (
          <>
            <span className="whitespace-nowrap">
              <span className="text-[18px] font-extrabold tabular-nums text-brand-ink">{out30 === null ? "—" : out30.toFixed(1)}</span>
              <span className="text-[11.5px] font-semibold text-gray-500"> / 30 · {formatDayMonth(latest.submittedAt)}</span>
            </span>
            {best && best.id !== latest.id && bestOut !== null && <span className="order-last basis-full text-[12px] text-gray-500">best {bestOut.toFixed(1)}</span>}
            <span className="inline-flex gap-1">
              {HALL_ORDER.map((b) => {
                const t = latest.tests.find((x) => x.battery === b)?.tScore ?? null;
                return <span key={b} className={`h-2.5 w-2.5 rounded-full ${t === null ? "bg-gray-300" : t >= passT ? "bg-emerald-500" : "bg-rose-500"}`} title={`Test ${hallPosition(b)}: ${t === null ? "—" : t.toFixed(0)}`} />;
              })}
            </span>
          </>
        ) : (
          <span className="text-gray-500">Not attempted yet</span>
        )}
      </div>
      <div className="max-lg:contents lg:flex lg:justify-end">
        {inProgress ? (
          <Link href={`/mock/${mock.slug}`} className={`${BTN_NAVY} ${BESIDE}`}>
            Continue
          </Link>
        ) : latest ? (
          <span className="flex flex-col items-end gap-1.5 max-lg:contents">
            <Verdict qualified={latest.qualified} className={BESIDE} />
            <span className={`flex items-center gap-4 ${UNDER}`}>
              {status === "live" && (left === null || left > 0) && (
                <Link href={`/mock/${mock.slug}`} className={`${LINK_GO} max-lg:min-h-[44px]`}>
                  Reattempt
                </Link>
              )}
              <Link href={`/mock/${mock.slug}/result`} className={`${LINK_GO} max-lg:min-h-[44px]`}>
                Scorecard →
              </Link>
            </span>
          </span>
        ) : status === "live" && !inPackage ? (
          <Link href={offer === undefined ? "/packages#full" : offer?.href ?? "/packages"} className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-amber-50 px-3 text-[12.5px] font-bold text-amber-800 ring-1 ring-inset ring-amber-200 transition hover:bg-amber-100 max-lg:justify-self-start ${UNDER}`}>
            <span aria-hidden="true">🔒</span> {offer === undefined ? "In the Full Mock package" : offer ? `In ${offer.name} · ${offer.price}` : "In a package"}
          </Link>
        ) : status === "live" ? (
          <Link href={`/mock/${mock.slug}`} className={`${BTN_NAVY} ${BESIDE}`}>
            Start
          </Link>
        ) : status === "scheduled" ? (
          <Pill tone="navy" className={BESIDE}>
            <span aria-hidden="true">⏳</span> Upcoming
          </Pill>
        ) : (
          <Pill tone="gray" className={BESIDE}>
            <span aria-hidden="true">🔒</span> Closed
          </Pill>
        )}
      </div>
    </li>
  );
}

function Chip({ href, active, label, count }: { href: string; active: boolean; label: string; count: number }) {
  return (
    <Link href={href} className={`${active ? CHIP_ON : CHIP} max-sm:min-h-[44px]`}>
      {label} <span className={`rounded-full px-1.5 text-[11.5px] tabular-nums ${active ? "bg-white/20 text-white" : "bg-brand-mist text-gray-600"}`}>{count}</span>
    </Link>
  );
}
