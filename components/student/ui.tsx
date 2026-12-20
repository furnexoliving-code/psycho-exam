import type { ReactNode } from "react";
import { brand } from "@/lib/fonts/brand";

/**
 * The look every signed-in student page shares: the brand's own typeface,
 * a deep navy band at the top of each page with the numbers that matter,
 * white cards on a pale page, one warm button for the one thing to do
 * next. Kept here once so the pages cannot drift apart.
 *
 * Nothing here is used by the exam screen: that one stays the plain hall
 * screen it copies.
 */

/**
 * The frame of a page: full height, the pale background, the brand typeface.
 * The typeface's own class is part of it: font-brand names a variable that
 * only this class defines, so without it the page would fall back to the
 * device's face.
 */
export const PAGE = `${brand.variable} flex min-h-screen flex-col bg-brand-mist font-brand text-brand-ink`;

/** The column the content sits in. */
export const WRAP = "mx-auto w-full max-w-6xl px-4 sm:px-5";

/** A white card. */
export const CARD = "rounded-2xl border border-brand-line bg-white shadow-soft";

/** The one thing to do next: warm, and big enough for a thumb. */
export const BTN_GO =
  "inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-brand-gold to-brand-flame px-5 py-2.5 text-[14.5px] font-extrabold text-brand-ink shadow-glow transition hover:brightness-105 active:translate-y-px";

/** A solid second choice. */
export const BTN_NAVY =
  "inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-brand-navy px-5 py-2.5 text-[14px] font-bold text-white transition hover:bg-brand-deep active:translate-y-px";

/** A quiet choice beside a solid one. */
export const BTN_LINE =
  "inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-brand-line bg-white px-5 py-2.5 text-[14px] font-bold text-brand-navy transition hover:bg-brand-mist active:translate-y-px";

/** A small button inside a row or a card. */
export const BTN_SMALL =
  "inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded-lg bg-brand-navy px-3.5 py-1.5 text-[13px] font-bold text-white transition hover:bg-brand-deep";

/** A text link that leads on: "Scorecard →". */
export const LINK_GO = "inline-flex items-center gap-1 text-[13px] font-bold text-brand-royal hover:text-brand-navy hover:underline";

/** A filter chip, and the one that is chosen. */
export const CHIP = "inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-brand-line bg-white px-3.5 py-1.5 text-[12.5px] font-bold text-brand-navy transition hover:bg-brand-mist";
export const CHIP_ON = "inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-brand-navy bg-brand-navy px-3.5 py-1.5 text-[12.5px] font-bold text-white shadow-soft";

export type Tone = "navy" | "green" | "amber" | "red" | "violet" | "teal" | "gray";

const PILL: Record<Tone, string> = {
  navy: "bg-[#e9effd] text-brand-navy",
  green: "bg-emerald-50 text-emerald-700",
  amber: "bg-amber-50 text-amber-800",
  red: "bg-rose-50 text-rose-700",
  violet: "bg-violet-50 text-violet-700",
  teal: "bg-teal-50 text-teal-700",
  gray: "bg-gray-100 text-gray-600",
};

/** A small label: a state, a count, a tag. */
export function Pill({ tone = "navy", children, className = "" }: { tone?: Tone; children: ReactNode; className?: string }) {
  return <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11.5px] font-bold ${PILL[tone]} ${className}`}>{children}</span>;
}

/** The saffron, white and green line under a band. */
export function Tricolour() {
  return <div className="h-1 bg-gradient-to-r from-[#ff9933] via-white to-[#138808]" aria-hidden="true" />;
}

/**
 * The band at the top of a page: what the page is, in a line or two, and
 * under it whatever the page wants to lead with (its numbers, its next
 * step). One per page, and it carries the page's only <h1>.
 */
export function PageBand({
  emoji,
  eyebrow,
  title,
  hindi,
  text,
  children,
  action,
}: {
  /** One emoji beside the title; decoration, so hidden from screen readers. */
  emoji?: string;
  eyebrow?: ReactNode;
  title: ReactNode;
  /** The title in Hindi, set smaller beside it. */
  hindi?: string;
  text?: ReactNode;
  /** Sits under the text: stat tiles, a call to action, a notice. */
  children?: ReactNode;
  /** Sits to the right of the title on a wide screen, under it on a phone. */
  action?: ReactNode;
}) {
  return (
    <section className="relative overflow-hidden text-white kc-hero">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 kc-grid" />
      <div className={`relative ${WRAP} py-6 sm:py-8`}>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0 max-w-3xl">
            {eyebrow && <p className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-brand-gold">{eyebrow}</p>}
            <h1 className="mt-1 text-[24px] font-extrabold leading-tight tracking-tight sm:text-[30px]">
              {emoji && (
                <span className="mr-2" aria-hidden="true">
                  {emoji}
                </span>
              )}
              {title}
              {hindi && (
                <span className="ml-2 text-[15px] font-medium text-blue-200 sm:text-[17px]" lang="hi">
                  / {hindi}
                </span>
              )}
            </h1>
            {text && <div className="mt-2 text-[13.5px] leading-relaxed text-blue-100">{text}</div>}
          </div>
          {action && <div className="shrink-0">{action}</div>}
        </div>
        {children && <div className="mt-5">{children}</div>}
      </div>
      <Tricolour />
    </section>
  );
}

const STAT: Record<Tone, { ink: string; bar: string }> = {
  navy: { ink: "text-brand-royal", bar: "bg-brand-royal" },
  green: { ink: "text-emerald-700", bar: "bg-emerald-500" },
  amber: { ink: "text-amber-700", bar: "bg-amber-500" },
  red: { ink: "text-rose-700", bar: "bg-rose-500" },
  violet: { ink: "text-violet-700", bar: "bg-violet-500" },
  teal: { ink: "text-teal-700", bar: "bg-teal-500" },
  gray: { ink: "text-gray-700", bar: "bg-gray-400" },
};

/** The grid the stat tiles sit in: three across on a phone, all in one row from a tablet up. */
export function StatRow({ children, count }: { children: ReactNode; count: 3 | 4 | 5 | 6 }) {
  const wide = { 3: "sm:grid-cols-3", 4: "sm:grid-cols-4", 5: "sm:grid-cols-5", 6: "sm:grid-cols-6" }[count];
  const narrow = count === 4 ? "grid-cols-2" : "grid-cols-3";
  return <div className={`grid ${narrow} gap-2 sm:gap-3 ${wide}`}>{children}</div>;
}

/** One number on the band: white tile, a coloured line on top, the number, what it counts. */
export function Stat({ value, of, label, hindi, tone = "navy", emoji }: { value: ReactNode; of?: ReactNode; label: string; hindi?: string; tone?: Tone; emoji?: string }) {
  const t = STAT[tone];
  return (
    <div className="overflow-hidden rounded-xl bg-white text-center shadow-lg shadow-black/15">
      <div className={`h-1 ${t.bar}`} aria-hidden="true" />
      <div className="px-2 py-2.5 sm:py-3">
        <div className={`text-[22px] font-extrabold leading-none tabular-nums sm:text-[26px] ${t.ink}`}>
          {emoji && (
            <span className="mr-1 text-[16px] sm:text-[18px]" aria-hidden="true">
              {emoji}
            </span>
          )}
          {value}
          {of !== undefined && <span className="text-[12px] font-semibold text-gray-400"> / {of}</span>}
        </div>
        <div className="mt-1.5 text-[9.5px] font-bold uppercase leading-tight tracking-wide text-gray-700 sm:text-[10.5px]">{label}</div>
        {hindi && (
          <div className="mt-0.5 text-[10px] leading-tight text-gray-500" lang="hi">
            {hindi}
          </div>
        )}
      </div>
    </div>
  );
}

/** The heading of a block on the page: an emoji in a soft square, the title, its Hindi, a count. */
export function BlockTitle({ emoji, title, hindi, count, right, id }: { emoji?: string; title: ReactNode; hindi?: string; count?: number; right?: ReactNode; id?: string }) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
      {emoji && (
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-mist text-[18px] ring-1 ring-brand-line" aria-hidden="true">
          {emoji}
        </span>
      )}
      <h2 id={id} className="min-w-0 text-[17px] font-extrabold leading-snug tracking-tight text-brand-ink sm:text-[19px]">
        {title}
        {hindi && (
          <span className="ml-1.5 text-[13px] font-medium text-gray-500" lang="hi">
            / {hindi}
          </span>
        )}
      </h2>
      {count !== undefined && <Pill tone="navy">{count}</Pill>}
      {right && <div className="ml-auto flex flex-wrap items-center gap-2">{right}</div>}
    </div>
  );
}

const METER: Record<Tone, string> = {
  navy: "bg-brand-royal",
  green: "bg-emerald-500",
  amber: "bg-amber-500",
  red: "bg-rose-500",
  violet: "bg-violet-500",
  teal: "bg-teal-500",
  gray: "bg-gray-400",
};

/** A thin bar filled to a percentage. Decoration: the number it shows is always written beside it. */
export function Meter({ percent, tone = "navy", className = "" }: { percent: number; tone?: Tone; className?: string }) {
  const width = Math.max(0, Math.min(100, Math.round(percent)));
  return (
    <div className={`h-2 overflow-hidden rounded-full bg-[#e8edf7] ${className}`} aria-hidden="true">
      <div className={`h-full rounded-full ${METER[tone]}`} style={{ width: `${width}%` }} />
    </div>
  );
}

/** What a list shows when it has nothing yet: said kindly, with the way forward. */
export function EmptyState({ emoji, title, hindi, text, children }: { emoji: string; title: string; hindi?: string; text?: ReactNode; children?: ReactNode }) {
  return (
    <div className={`${CARD} px-5 py-10 text-center`}>
      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-mist text-[28px] ring-1 ring-brand-line" aria-hidden="true">
        {emoji}
      </div>
      <p className="mt-4 text-[17px] font-extrabold text-brand-ink">{title}</p>
      {hindi && (
        <p className="mt-0.5 text-[13px] text-gray-500" lang="hi">
          {hindi}
        </p>
      )}
      {text && <p className="mx-auto mt-2 max-w-md text-[13.5px] leading-relaxed text-gray-600">{text}</p>}
      {children && <div className="mt-5 flex flex-wrap items-center justify-center gap-2">{children}</div>}
    </div>
  );
}
