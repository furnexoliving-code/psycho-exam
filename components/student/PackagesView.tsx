import Link from "@/components/Link";
import { BuyButton } from "@/components/BuyButton";
import { Icon } from "@/components/landing/icons";
import { CONTACT } from "@/lib/contact";
import { formatDate } from "@/lib/format-time";
import { KIND_LABEL, rupees, validityText, type Enrollment, type Package } from "@/lib/packages";
import { LAUNCH } from "@/lib/launch";

const KIND_POINTS: Record<Package["kind"], string[]> = {
  sectional: ["All practice papers of the 5 tests", "Up to 3 attempts per paper", "Best T-Score per paper, weakest first", "Today's plan on the dashboard"],
  full: ["Every Full Mock Test", "All 5 tests in one sitting, hall order", "Scorecard out of 30, shareable", "Batch leaderboard"],
  combo: ["Everything in Sectional", "Everything in Full Mock", "The complete CBAT preparation", "Best value"],
  custom: ["Every test in the sections this package opens"],
};

/** The page's opening words: the same for the visitor's dark band and the student's plain heading. */
export const PACKAGES_HEAD = {
  eyebrow: "RRB ALP Psycho Test · Packages",
  title: "Pick what you need. Start today.",
  lead: `Sectional tests for daily practice, Full Mock Tests for exam-day rehearsal, or both together.${LAUNCH.freeMock ? " Every account gets one free Full Mock to try first." : " Admission and payment are through the Kautilya Classes team."}`,
  leadHi: `रोज़ के अभ्यास के लिए सेक्शनल, परीक्षा जैसी रिहर्सल के लिए फुल मॉक, या दोनों।${LAUNCH.freeMock ? " हर अकाउंट को एक फ्री फुल मॉक।" : " दाखिला कौटिल्य क्लासेज़ की टीम से।"}`,
};

export interface PackagesInput {
  /** Null for a visitor who is not signed in. */
  profile: { full_name: string } | null;
  packages: Package[];
  freeMock: { name: string; slug: string } | null;
  /** True when Razorpay is set up; false offers WhatsApp instead. */
  online: boolean;
  /** The student's active enrollments, by package id. */
  held: Map<string, Enrollment>;
  paid: boolean;
  /** The code typed on the page, checked: the price it gives per package, or why it does not. */
  coupon?: { code: string; message: string | null; prices: Map<string, { price: number; discount: number }> } | null;
  /** False when the page has already said the opening words on its own band (the visitor's page). */
  heading?: boolean;
  /**
   * Where the pages read the test series: the packages by series (the
   * student's own first), and what each package opens, by package id.
   * Left out, the page lists `packages` as it always has.
   */
  shelves?: { id: string; slug: string; title: string; titleHi: string; packages: Package[] }[];
  opens?: Map<string, string[]>;
  /** The opening words, when they are not the ALP ones. */
  head?: { eyebrow: string; title: string; lead: string; leadHi: string };
}

const SOLID = "block w-full rounded-xl bg-brand-navy px-4 py-3 text-center text-[14.5px] font-bold text-white transition hover:bg-brand-deep disabled:opacity-60";
const LINE = "block w-full rounded-xl border border-brand-line bg-white px-4 py-3 text-center text-[14.5px] font-bold text-brand-navy transition hover:bg-brand-mist disabled:opacity-60";
const GREEN = "inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 text-[14.5px] font-bold text-white transition hover:bg-emerald-700";

/** The packages on sale and the free mock; the markup alone, drawn from what the page loaded. */
export function PackagesView({ profile, packages, freeMock, online, held, paid, coupon = null, heading = true, shelves, opens, head = PACKAGES_HEAD }: PackagesInput) {
  // One list as always, or one list per test series.
  const lists = shelves ?? [{ id: "all", slug: "alp", title: "", titleHi: "", packages }];
  const named = shelves !== undefined && shelves.length > 1;
  // By series a card is reached by its own address (#its-slug); the first
  // card of each kind keeps the old address too (#sectional, #full, #combo).
  const oldAddress = new Map<string, string>();
  if (shelves) for (const p of shelves[0]?.packages ?? []) if (!oldAddress.has(p.kind) && p.slug !== p.kind) oldAddress.set(p.kind, p.id);
  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-5 pb-16 pt-8 md:pb-20 md:pt-10">
      {paid && (
        <div className="mb-8 flex flex-wrap items-center gap-4 rounded-2xl bg-emerald-50 px-5 py-4 ring-1 ring-emerald-600/30">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white" aria-hidden="true">
            <Icon name="check" strokeWidth={3} />
          </span>
          <p className="min-w-0 grow basis-[240px] text-[14.5px] font-bold text-emerald-900">
            Payment received. Your package is active: open the dashboard and start.
            <span className="block font-normal" lang="hi">
              भुगतान मिल गया। आपका पैकेज चालू है, डैशबोर्ड खोलकर शुरू करें।
            </span>
          </p>
          <Link href="/dashboard" className="rounded-xl bg-brand-navy px-4 py-2.5 text-[13.5px] font-bold text-white transition hover:bg-brand-deep">
            Go to dashboard →
          </Link>
        </div>
      )}

      {heading && (
        <div className="mb-8">
          <p className="text-[12px] font-bold uppercase tracking-[0.2em] text-[#c8102e]">{head.eyebrow}</p>
          <h1 className="mt-2 text-[30px] font-extrabold leading-tight tracking-tight text-slate-900 sm:text-[38px]">{head.title}</h1>
          <p className="mt-2 max-w-2xl text-[15.5px] leading-relaxed text-slate-600">
            {head.lead}
            <span className="block text-[14px] text-slate-500" lang="hi">
              {head.leadHi}
            </span>
          </p>
        </div>
      )}

      {/* How to get a package, until online buying opens */}
      {!LAUNCH.onlineBuy && !profile && (
        <section className="flex flex-wrap items-center gap-5 rounded-3xl bg-white p-6 shadow-soft ring-1 ring-brand-line sm:p-7">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-emerald-600 text-white" aria-hidden="true">
            <Icon name="phone" className="h-6 w-6" />
          </span>
          <div className="min-w-0 grow basis-[260px]">
            <h2 className="text-[20px] font-extrabold leading-tight text-slate-900">New student? Message our team on WhatsApp</h2>
            <p className="mt-1.5 text-[14.5px] leading-relaxed text-slate-700">Send your name, mobile number and the package you want. Your login and package are set up the same day. Kautilya Classes students get theirs from the institute.</p>
            <p className="mt-0.5 text-[13px] text-slate-500" lang="hi">
              नाम, मोबाइल नंबर और पैकेज का नाम भेजें। उसी दिन लॉगिन और पैकेज चालू।
            </p>
          </div>
          <a href={CONTACT.whatsapp} className={GREEN}>
            Message our team <Icon name="arrow" className="h-4 w-4" strokeWidth={2.4} />
          </a>
        </section>
      )}

      {/* Free mock */}
      {LAUNCH.freeMock && (!shelves || freeMock !== null) && (
        <section id="free" className="relative mt-5 flex scroll-mt-24 flex-wrap items-center gap-5 overflow-hidden rounded-3xl bg-gradient-to-r from-emerald-800 to-emerald-700 p-6 text-white shadow-lift sm:p-7">
          <div className="pointer-events-none absolute -right-16 -top-24 h-64 w-64 rounded-full bg-emerald-400/25 blur-3xl" aria-hidden="true" />
          <span className="hidden h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white/15 ring-1 ring-white/25 sm:flex" aria-hidden="true">
            <Icon name="gift" className="h-7 w-7" />
          </span>
          <div className="relative min-w-0 grow basis-[260px]">
            <h2 className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[21px] font-extrabold leading-tight">
              Free Full Mock Test <span className="rounded-full bg-white px-2.5 py-0.5 text-[11.5px] font-extrabold uppercase tracking-wider text-emerald-800">₹0</span>
            </h2>
            <p className="mt-1.5 text-[14.5px] leading-relaxed text-emerald-50">
              {freeMock ? <>{freeMock.name}: </> : null}all 5 tests in one sitting with the real timing, and your T-Score at the end. No package needed, just a free account.
            </p>
            <p className="mt-0.5 text-[13px] text-emerald-100" lang="hi">
              पाँचों टेस्ट एक बार में, असली समय के साथ, अंत में T-Score। कोई पैकेज नहीं, सिर्फ़ फ्री अकाउंट।
            </p>
          </div>
          {profile ? (
            <Link href={freeMock ? `/mock/${freeMock.slug}` : "/mocks"} className="relative rounded-xl bg-white px-5 py-3 text-center text-[14.5px] font-extrabold text-emerald-800 shadow-soft transition hover:bg-emerald-50">
              {freeMock ? "Start the free mock →" : "See Full Mocks →"}
            </Link>
          ) : (
            <Link href="/signup?next=/packages" className="relative rounded-xl bg-white px-5 py-3 text-center text-[14.5px] font-extrabold text-emerald-800 shadow-soft transition hover:bg-emerald-50">
              Create free account →
            </Link>
          )}
        </section>
      )}

      {/* Coupon */}
      {online && (
        <form method="get" action="/packages" className="mt-8 flex flex-wrap items-end gap-2.5">
          <label className="block">
            <span className="mb-1.5 block text-[12.5px] font-bold text-slate-700">
              Have a coupon code? <span lang="hi">कूपन कोड?</span>
            </span>
            <input name="coupon" defaultValue={coupon?.code ?? ""} placeholder="KAUTILYA100" className="w-52 rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-[14.5px] uppercase focus:border-brand-royal focus:outline-none focus:ring-2 focus:ring-brand-royal/25" />
          </label>
          <button type="submit" className="rounded-xl border border-brand-navy bg-white px-4 py-2.5 text-[14.5px] font-bold text-brand-navy transition hover:bg-brand-mist">
            Apply
          </button>
          {coupon && <span className={`pb-2.5 text-[13.5px] font-bold ${coupon.message ? "text-rose-700" : "text-emerald-700"}`}>{coupon.message ?? `✓ Code ${coupon.code} applied`}</span>}
        </form>
      )}

      {/* Packages */}
      {lists.every((l) => l.packages.length === 0) && (
        <div className="mt-9 grid gap-5 md:grid-cols-3">
          <p className="rounded-3xl border border-dashed border-slate-300 bg-white p-8 text-center text-[14.5px] text-slate-500 md:col-span-3">Packages will be listed here soon. Ask at the office or on WhatsApp.</p>
        </div>
      )}
      {lists.filter((l) => l.packages.length > 0).map((list) => (
        <div key={list.id} id={named ? `series-${list.slug}` : undefined} className={named ? "scroll-mt-24" : undefined}>
          {named && (
            <h2 className="mt-10 flex flex-wrap items-baseline gap-x-3 gap-y-0.5 text-[22px] font-extrabold leading-tight tracking-tight text-slate-900">
              {list.title}
              {list.titleHi && (
                <span className="text-[14px] font-semibold text-slate-500" lang="hi">
                  {list.titleHi}
                </span>
              )}
            </h2>
          )}
          <div className={`${named ? "mt-5" : "mt-9"} grid gap-5 md:grid-cols-3`}>
        {list.packages.map((p) => {
          const mine = held.get(p.id) ?? null;
          const best = p.kind === "combo";
          const off = coupon?.prices.get(p.id) ?? null;
          const price = off ? off.price : p.priceInr;
          // By series: a package of the ALP series keeps its known points; any other says which sections it opens.
          const sections = opens?.get(p.id) ?? [];
          const points = sections.length > 0 && (p.kind === "custom" || list.slug !== "alp") ? sections.map((x) => `Every test in ${x}`) : KIND_POINTS[p.kind];
          return (
            <section key={p.id} id={shelves ? p.slug : p.kind} className={`relative flex scroll-mt-24 flex-col rounded-3xl bg-white p-6 sm:p-7 ${best ? "shadow-lift ring-2 ring-brand-navy" : "shadow-soft ring-1 ring-brand-line"}`}>
              {oldAddress.get(p.kind) === p.id && <span id={p.kind} className="pointer-events-none absolute -top-24 h-px w-px" aria-hidden="true" />}
              {best && <span className="absolute -top-3 left-6 rounded-full bg-gradient-to-b from-brand-gold to-brand-flame px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-brand-ink shadow-glow">Best value</span>}
              <p className="text-[11.5px] font-bold uppercase tracking-[0.18em] text-brand-royal">{KIND_LABEL[p.kind]}</p>
              <h2 className="mt-1 text-[22px] font-extrabold leading-tight tracking-tight text-slate-900">{p.name}</h2>
              {p.nameHi && (
                <p className="text-[13px] text-slate-500" lang="hi">
                  {p.nameHi}
                </p>
              )}
              <div className="mt-4 flex flex-wrap items-baseline gap-x-2 gap-y-1">
                <span className="text-[38px] font-extrabold leading-none tracking-tight text-brand-navy">{rupees(price)}</span>
                {off ? <span className="text-[15px] text-slate-400 line-through">{rupees(p.priceInr)}</span> : p.mrpInr && p.mrpInr > p.priceInr && <span className="text-[15px] text-slate-400 line-through">{rupees(p.mrpInr)}</span>}
                {off && (
                  <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11.5px] font-bold text-emerald-800">
                    −{rupees(off.discount)} with {coupon?.code}
                  </span>
                )}
              </div>
              <p className="mt-1.5 text-[12.5px] font-semibold text-slate-500">{p.validTill ? `Valid ${validityText(p)}` : p.validityDays ? `Valid ${p.validityDays} days from purchase` : "No expiry"} · incl. all taxes</p>
              <ul className="mt-5 flex-1 space-y-2.5 border-t border-brand-line pt-5 text-[14.5px] text-slate-700">
                {points.map((pt) => (
                  <li key={pt} className="flex gap-2.5">
                    <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-700" aria-hidden="true">
                      <Icon name="check" className="h-3.5 w-3.5" strokeWidth={3} />
                    </span>
                    {pt}
                  </li>
                ))}
              </ul>
              {p.description && <p className="mt-4 text-[13px] leading-relaxed text-slate-500">{p.description}</p>}
              <div className="mt-6">
                {mine ? (
                  <p className="rounded-xl bg-emerald-50 px-4 py-3 text-center text-[13.5px] font-bold text-emerald-800 ring-1 ring-emerald-600/20">✓ Active{mine.expiresAt ? ` till ${formatDate(mine.expiresAt.slice(0, 10))}` : ""}</p>
                ) : !online ? (
                  <p className="rounded-xl border border-dashed border-slate-300 px-4 py-3 text-center text-[12.5px] font-semibold text-slate-600">Admission through the Kautilya Classes team</p>
                ) : !profile && LAUNCH.signup ? (
                  <Link href={`/signup?next=/packages`} className={best ? SOLID : LINE}>
                    Create account to buy
                  </Link>
                ) : !profile ? (
                  <Link href="/login?next=/packages" className={best ? SOLID : LINE}>
                    Sign in to buy
                  </Link>
                ) : online ? (
                  <BuyButton slug={p.slug} coupon={off ? coupon?.code : ""} label={`Buy · ${rupees(price)}`} className={best ? SOLID : LINE} />
                ) : null}
              </div>
            </section>
          );
        })}
          </div>
        </div>
      ))}

      <p className="mt-8 text-[13.5px] leading-relaxed text-slate-600">
        {online ? (
          <>Pay securely by UPI, card or net banking through Razorpay. The package is added the moment the payment goes through.</>
        ) : (
          <>
            Admission and payment are handled by the Kautilya Classes team: message us on WhatsApp ({CONTACT.phone}) with your name and mobile number, and the package is added to your account the same day.
          </>
        )}
        <span className="mt-1 block text-[12.5px] text-slate-500">
          Kautilya Classes students get their package from the institute. See the{" "}
          <Link href="/refund-policy" className="font-semibold text-brand-navy underline underline-offset-2">
            refund policy
          </Link>
          .
        </span>
      </p>
    </main>
  );
}
