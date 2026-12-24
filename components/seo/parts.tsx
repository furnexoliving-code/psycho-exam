import type { ReactNode } from "react";
import Link from "@/components/Link";
import { CONTACT } from "@/lib/contact";
import { KIND_LABEL, rupees, validityText, type Package } from "@/lib/packages";
import { FreeMockCta } from "@/components/FreeMockCta";
import { Icon, type IconName } from "@/components/landing/icons";
import { KIND_PAGES, NEXT_EXAM_LABEL, hallOf, kindUrl, mockGives, type Faq, type KindPage, type PlanRow, type Step } from "@/lib/seo/content";

/**
 * The pieces the public reading pages are built from (the guide, the
 * tests, the kinds of question, the articles), so every one of them reads
 * the same way: one column of text a comfortable line wide, a column of
 * offers beside it, and the same heading, list, table and answer on each.
 * Their links do not prefetch: a page of twenty links would otherwise
 * fetch twenty pages nobody asked for.
 */

/** The two buttons of a card: the one to press, and the quieter one. */
export const BTN_SOLID = "block rounded-xl bg-brand-navy px-4 py-2.5 text-center text-[14px] font-bold text-white transition hover:bg-brand-deep";
export const BTN_LINE = "block rounded-xl border border-brand-line bg-white px-4 py-2.5 text-center text-[14px] font-bold text-brand-navy transition hover:bg-brand-mist";
export const BTN_GREEN = "block rounded-xl bg-emerald-600 px-4 py-2.5 text-center text-[14px] font-bold text-white transition hover:bg-emerald-700";

const BATTERY_ICONS: Record<number, IconName> = { 1: "memory", 2: "compass", 3: "cube", 4: "eye", 5: "bolt" };
export function batteryIcon(battery: number): IconName {
  return BATTERY_ICONS[battery] ?? "book";
}

/** "a, b and c": a short list inside a sentence. */
export function andList(items: string[]): string {
  return items.length > 1 ? `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}` : items.join("");
}

/** The kinds whose count and clock are this portal's own setting, not the guideline's, by code: "1f, 1g and 2d". */
export function ownSettingKinds(): string {
  return andList(KIND_PAGES.filter((k) => k.hallNote).map((k) => k.code));
}

/** The text column and the offers beside it; on a phone the offers follow the text. */
export function ArticleLayout({ children, aside }: { children: ReactNode; aside: ReactNode }) {
  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-5 pb-16 pt-8 md:pb-20 md:pt-10">
      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-12">
        <article className="min-w-0">{children}</article>
        {aside}
      </div>
    </main>
  );
}

export function Eyebrow({ children }: { children: ReactNode }) {
  return <p className="text-[12px] font-bold uppercase tracking-[0.2em] text-[#c8102e]">{children}</p>;
}

/** A section's heading: a short saffron rule, the heading, and the same in Hindi on its own line. */
export function H2({ id, children, sub }: { id?: string; children: ReactNode; sub?: string }) {
  return (
    <h2 id={id} className="mt-14 scroll-mt-24 text-[24px] font-extrabold leading-tight tracking-tight text-slate-900 sm:text-[28px]">
      <span className="mb-3 block h-1 w-10 rounded-full bg-gradient-to-r from-brand-saffron to-brand-flame" aria-hidden="true" />
      {children}
      {sub && (
        <span className="mt-1 block text-[15px] font-semibold tracking-normal text-slate-500" lang="hi">
          {sub}
        </span>
      )}
    </h2>
  );
}

/** The opening paragraphs, and the same in Hindi set apart in its own panel. */
export function Intro({ paragraphs, hi }: { paragraphs: string[]; hi?: string }) {
  return (
    <>
      {paragraphs.map((p, i) => (
        <p key={p.slice(0, 40)} className={i === 0 ? "text-[16.5px] leading-[1.75] text-slate-800 sm:text-[17.5px]" : "mt-4 text-[16px] leading-[1.75] text-slate-700 sm:text-[17px]"}>
          {p}
        </p>
      ))}
      {hi && (
        <p className="mt-5 rounded-2xl bg-brand-mist px-4 py-3.5 text-[15.5px] leading-[1.85] text-slate-700 ring-1 ring-brand-line sm:px-5" lang="hi">
          {hi}
        </p>
      )}
    </>
  );
}

/** A small line of fine print under a block. */
export function Note({ children }: { children: ReactNode }) {
  return <p className="mt-3 text-[13px] leading-relaxed text-slate-500">{children}</p>;
}

/** The page's sections as a row of links, so a reader on a phone reaches the part they came for. */
export function JumpNav({ items }: { items: { id: string; label: string }[] }) {
  return (
    <nav aria-label="On this page" className="mt-7">
      <p className="text-[11.5px] font-bold uppercase tracking-[0.18em] text-slate-500">On this page</p>
      <ul className="mt-2.5 flex flex-wrap gap-2">
        {items.map((it) => (
          <li key={it.id}>
            <a href={`#${it.id}`} className="inline-block rounded-full bg-white px-3.5 py-1.5 text-[13px] font-semibold text-brand-navy ring-1 ring-brand-line transition hover:bg-brand-mist hover:ring-brand-navy/30">
              {it.label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** Numbered steps with a heading each: how the screen runs, or the method. */
export function Steps({ steps, tone = "saffron" }: { steps: Step[]; tone?: "saffron" | "navy" }) {
  return (
    <ol className="mt-5 space-y-3">
      {steps.map((s, i) => (
        <li key={s.h} className="flex gap-4 rounded-2xl bg-white p-4 ring-1 ring-brand-line sm:p-5">
          <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[14px] font-extrabold ${tone === "navy" ? "bg-brand-navy text-white" : "bg-gradient-to-b from-brand-gold to-brand-flame text-brand-ink"}`}>{i + 1}</span>
          <div className="min-w-0">
            <h3 className="text-[16.5px] font-bold leading-snug text-slate-900">{s.h}</h3>
            <p className="mt-1 text-[15.5px] leading-relaxed text-slate-700">{s.p}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}

export function Tips({ tips }: { tips: Step[] }) {
  return (
    <div className="mt-5 divide-y divide-brand-line overflow-hidden rounded-2xl bg-white ring-1 ring-brand-line">
      {tips.map((t, i) => (
        <div key={t.h} className="flex gap-4 px-4 py-4 sm:px-5">
          <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-mist text-[12.5px] font-extrabold text-brand-navy ring-1 ring-brand-line">{i + 1}</span>
          <div className="min-w-0">
            <h3 className="text-[16.5px] font-bold leading-snug text-slate-900">{t.h}</h3>
            <p className="mt-1 text-[15.5px] leading-relaxed text-slate-700">{t.p}</p>
          </div>
        </div>
      ))}
    </div>
  );
}

export function Mistakes({ items }: { items: string[] }) {
  return (
    <ul className="mt-5 space-y-2.5">
      {items.map((m) => (
        <li key={m} className="flex gap-3 rounded-xl bg-rose-50/70 px-4 py-3 text-[15.5px] leading-relaxed text-slate-800 ring-1 ring-rose-200/80">
          <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-rose-100 text-rose-700" aria-hidden="true">
            <Icon name="x" className="h-3 w-3" strokeWidth={3} />
          </span>
          {m}
        </li>
      ))}
    </ul>
  );
}

export function PlanTable({ rows, first = "Day" }: { rows: { day?: string; days?: string; task: string }[]; first?: string }) {
  return (
    <div className="mt-5 overflow-hidden rounded-2xl ring-1 ring-brand-line">
      <table className="w-full border-collapse text-[15px]">
        <thead>
          <tr className="bg-brand-navy text-left text-[12.5px] font-bold uppercase tracking-wider text-white">
            <th className="w-px whitespace-nowrap py-3 pl-4 pr-3 sm:pr-6">{first}</th>
            <th className="py-3 pl-1 pr-4">What to do</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.day ?? r.days} className="border-t border-brand-line bg-white align-top even:bg-brand-mist">
              <td className="whitespace-nowrap py-3 pl-4 pr-3 font-bold text-brand-navy sm:pr-6">{r.day ?? r.days}</td>
              <td className="py-3 pl-1 pr-4 leading-relaxed text-slate-800">{r.task}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function PlanRows({ rows }: { rows: PlanRow[] }) {
  return <PlanTable rows={rows} />;
}

/** Questions and answers that open in place: a native <details>, so it costs no script. */
export function FaqList({ items }: { items: Faq[] }) {
  return (
    <div className="mt-5 space-y-3">
      {items.map((f) => (
        <details key={f.q} className="kc-plain group rounded-2xl bg-white shadow-soft ring-1 ring-brand-line open:ring-brand-navy/25">
          <summary className="flex cursor-pointer items-center justify-between gap-4 px-4 py-4 text-[16px] font-bold leading-snug text-slate-900 sm:px-5">
            {f.q}
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-mist text-brand-navy transition group-open:rotate-90 group-open:bg-brand-navy group-open:text-white">
              <Icon name="chevron" className="h-4 w-4" strokeWidth={2.4} />
            </span>
          </summary>
          <p className="px-4 pb-5 text-[15.5px] leading-relaxed text-slate-700 sm:px-5">{f.a}</p>
        </details>
      ))}
    </div>
  );
}

export function HindiSummary({ text }: { text: string }) {
  return (
    <section className="mt-14 rounded-3xl bg-gradient-to-br from-[#fff4e3] to-white p-6 ring-1 ring-brand-saffron/40 sm:p-7" lang="hi">
      <h2 className="flex flex-wrap items-baseline gap-x-2 text-[21px] font-extrabold text-slate-900">
        सारांश <span className="text-[14px] font-semibold text-slate-500">(हिंदी में)</span>
      </h2>
      <p className="mt-2.5 text-[16px] leading-[1.9] text-slate-800">{text}</p>
    </section>
  );
}

/** A package at its live price, for the column of offers; the button is the caller's. */
export function PriceCard({ p, pushed = false, validity = false, saving = null, text, children }: { p: Package; pushed?: boolean; validity?: boolean; saving?: number | null; text?: string; children: ReactNode }) {
  return (
    <section className={`rounded-3xl bg-white p-5 ${pushed ? "shadow-lift ring-2 ring-brand-navy" : "shadow-soft ring-1 ring-brand-line"}`}>
      {pushed && <span className="inline-block rounded-full bg-gradient-to-b from-brand-gold to-brand-flame px-2.5 py-0.5 text-[10.5px] font-extrabold uppercase tracking-wider text-brand-ink">Recommended</span>}
      <p className={`${pushed ? "mt-2.5" : ""} text-[11px] font-bold uppercase tracking-[0.16em] text-brand-royal`}>{KIND_LABEL[p.kind]}</p>
      <h3 className="mt-0.5 text-[18px] font-extrabold leading-tight text-slate-900">{p.name}</h3>
      <div className="mt-2.5 flex flex-wrap items-baseline gap-x-2">
        <span className="text-[30px] font-extrabold leading-none tracking-tight text-brand-navy">{rupees(p.priceInr)}</span>
        {p.mrpInr && p.mrpInr > p.priceInr && <span className="text-[14px] text-slate-400 line-through">{rupees(p.mrpInr)}</span>}
        {validity && <span className="text-[12px] text-slate-500">· {p.validTill ? validityText(p) : p.validityDays ? `${p.validityDays} days` : "no expiry"}</span>}
      </div>
      {saving !== null && saving > 0 && <p className="mt-1.5 text-[12.5px] font-semibold text-emerald-700">Save {rupees(saving)} against buying both separately</p>}
      {text && <p className="mt-2 text-[13.5px] leading-relaxed text-slate-600">{text}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

/** The team on WhatsApp: the way in for a student who would rather ask than read. */
export function WhatsAppCard({ label = "New student?", title = "Join on WhatsApp", text = "Send your name and mobile number; our team sets up your login the same day.", button = "Message our team" }: { label?: string; title?: string; text?: string; button?: string }) {
  return (
    <section className="rounded-3xl bg-white p-5 shadow-soft ring-1 ring-brand-line">
      <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-emerald-700">{label}</p>
      <h3 className="mt-0.5 text-[18px] font-extrabold text-slate-900">{title}</h3>
      <p className="mt-1.5 text-[13.5px] leading-relaxed text-slate-700">{text}</p>
      <a href={CONTACT.whatsapp} className={`mt-4 ${BTN_GREEN}`}>
        {button}
      </a>
    </section>
  );
}

/** The right column: the free mock, the packages with live prices, the way in, the laptop line. */
export function Sidebar({ packages, test, laptop = true }: { packages: Package[]; test?: string; laptop?: boolean }) {
  const combo = packages.find((p) => p.kind === "combo") ?? null;
  const sectional = packages.find((p) => p.kind === "sectional") ?? null;
  const side = [combo, sectional].filter((p): p is Package => Boolean(p));
  return (
    <aside className="lg:sticky lg:top-24 lg:self-start">
      <div className="space-y-4">
        <FreeMockCta variant="card" test={test} />
        {side.length > 0 && (
          <div className="pt-2">
            <Eyebrow>Prepare with Kautilya</Eyebrow>
          </div>
        )}
        {side.map((p, i) => (
          <PriceCard key={p.id} p={p} pushed={i === 0} text={p.kind === "combo" ? `Every practice paper of all ${KIND_PAGES.length} kinds of test, and every Full Mock.` : `Every practice paper of all ${KIND_PAGES.length} kinds of test.`}>
            <Link href="/packages" className={i === 0 ? BTN_SOLID : BTN_LINE}>
              See package
            </Link>
          </PriceCard>
        ))}
        <WhatsAppCard />
        {laptop && (
          <section className="flex gap-3.5 rounded-3xl bg-brand-mist p-5 ring-1 ring-brand-line">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-brand-navy shadow-soft">
              <Icon name="devices" />
            </span>
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-slate-500">Laptop or desktop</p>
              <p className="mt-1 text-[13.5px] leading-relaxed text-slate-700">The portal runs on a phone, but the hall is a desktop with a mouse. Sit every paper on a laptop or desktop for the real feel.</p>
              <p className="mt-1 text-[12.5px] text-slate-600" lang="hi">
                असली परीक्षा जैसा अनुभव लैपटॉप या डेस्कटॉप पर ही मिलता है।
              </p>
            </div>
          </section>
        )}
      </div>
    </aside>
  );
}

/** The mark on the kind the railway's mock link for the coming exam gives. */
export function MockBadge() {
  return <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-amber-50 px-2 py-0.5 text-[10.5px] font-bold text-amber-800 ring-1 ring-amber-500/30">★ {NEXT_EXAM_LABEL} mock</span>;
}

/** One kind of question as a card: its code, name, what it asks, and the hall's count and clock. The whole card opens its page. */
export function KindCard({ k }: { k: KindPage }) {
  const h = hallOf(k);
  return (
    <li className="group relative flex gap-3.5 rounded-2xl bg-white p-4 shadow-soft ring-1 ring-brand-line transition duration-200 hover:-translate-y-0.5 hover:shadow-lift hover:ring-brand-navy/25">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-mist text-[13px] font-extrabold text-brand-navy transition group-hover:bg-brand-navy group-hover:text-white">{k.code}</span>
      <div className="min-w-0">
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <Link href={kindUrl(k)} className="text-[15.5px] font-bold leading-snug text-slate-900 after:absolute after:inset-0 after:rounded-2xl group-hover:text-brand-navy">
            {k.name}
          </Link>
          {mockGives(k.code) && <MockBadge />}
        </p>
        <p className="text-[12.5px] text-slate-500" lang="hi">
          {k.hindi}
        </p>
        <p className="mt-1.5 text-[13.5px] leading-relaxed text-slate-700">{h.blurb}</p>
        <p className="mt-2.5 flex flex-wrap gap-1.5 text-[12px] font-semibold text-slate-600">
          <span className="rounded-full bg-brand-mist px-2.5 py-0.5 ring-1 ring-brand-line">
            {h.questions} questions{h.questionsNote ? ` (${h.questionsNote})` : ""}
          </span>
          <span className="rounded-full bg-brand-mist px-2.5 py-0.5 ring-1 ring-brand-line">
            {h.timeMin} min{h.timeNote ? ` (${h.timeNote})` : ""}
          </span>
          {k.hallNote && <span className="rounded-full bg-brand-mist px-2.5 py-0.5 ring-1 ring-brand-line">portal&apos;s own setting</span>}
        </p>
      </div>
    </li>
  );
}

/** A grid of linked cards: sibling kinds, the other tests, the guide. The whole card is the link. */
export function LinkCards({ items }: { items: { href: string; title: string; hindi?: string; note?: string; icon?: IconName; badge?: string }[] }) {
  return (
    <ul className="mt-5 grid gap-3 sm:grid-cols-2">
      {items.map((c) => (
        <li key={c.href} className="group relative flex items-center gap-3.5 rounded-2xl bg-white p-4 shadow-soft ring-1 ring-brand-line transition duration-200 hover:-translate-y-0.5 hover:shadow-lift hover:ring-brand-navy/25">
          {(c.icon || c.badge) && (
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-mist text-[13px] font-extrabold text-brand-navy transition group-hover:bg-brand-navy group-hover:text-white">{c.icon ? <Icon name={c.icon} /> : c.badge}</span>
          )}
          <div className="min-w-0 flex-1">
            <Link href={c.href} className="text-[15px] font-bold leading-snug text-slate-900 after:absolute after:inset-0 after:rounded-2xl group-hover:text-brand-navy">
              {c.title}
            </Link>
            {c.hindi && (
              <p className="text-[12.5px] text-slate-500" lang="hi">
                {c.hindi}
              </p>
            )}
            {c.note && <p className="mt-0.5 text-[13px] text-slate-600">{c.note}</p>}
          </div>
          <Icon name="arrow" className="h-4 w-4 shrink-0 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-brand-navy" strokeWidth={2.2} />
        </li>
      ))}
    </ul>
  );
}

/** The closing line of a reading page: where else to go. */
export function SeeAlso({ children }: { children: ReactNode }) {
  return <p className="mt-8 rounded-2xl bg-brand-mist px-4 py-3.5 text-[14.5px] leading-relaxed text-slate-700 ring-1 ring-brand-line sm:px-5 [&_a]:font-bold [&_a]:text-brand-navy [&_a]:underline [&_a]:underline-offset-2">{children}</p>;
}

/** The dark band inside a page: one offer, one or two buttons. */
export function DarkBand({ eyebrow, title, text, children }: { eyebrow: string; title: string; text: ReactNode; children: ReactNode }) {
  return (
    <aside className="kc-hero relative isolate mt-14 overflow-hidden rounded-[28px] px-6 py-8 text-white shadow-lift sm:px-8">
      <div className="kc-grid pointer-events-none absolute inset-0 -z-10" aria-hidden="true" />
      <p className="text-[12px] font-bold uppercase tracking-[0.2em] text-brand-gold">{eyebrow}</p>
      <h2 className="mt-2 text-[22px] font-extrabold leading-tight tracking-tight sm:text-[26px]">{title}</h2>
      <p className="mt-2 max-w-2xl text-[15px] leading-relaxed text-slate-200">{text}</p>
      <div className="mt-5 flex flex-wrap gap-3">{children}</div>
    </aside>
  );
}
export const BAND_GOLD = "inline-flex items-center gap-2 rounded-xl bg-gradient-to-b from-brand-gold to-brand-flame px-5 py-3 text-[14.5px] font-extrabold text-brand-ink shadow-glow transition hover:brightness-105";
export const BAND_LINE = "inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/[0.06] px-5 py-3 text-[14.5px] font-bold text-white transition hover:bg-white/15";

/** The dark band of a test page: the way in. */
export function JoinBand({ test }: { test: string }) {
  return (
    <DarkBand
      eyebrow="Practise it on the real screen"
      title={`${test} papers with the hall's count and clock, and your T-Score at once`}
      text="Up to 3 attempts per paper, the best T-Score per paper, review with the correct answers, and Full Mocks with all 5 tests. Sit them on a laptop or desktop, as in the hall."
    >
      <Link href="/packages" className={BAND_GOLD}>
        Packages &amp; prices <Icon name="arrow" className="h-4 w-4" strokeWidth={2.4} />
      </Link>
      <a href={CONTACT.whatsapp} className={BAND_LINE}>
        Join on WhatsApp
      </a>
    </DarkBand>
  );
}
