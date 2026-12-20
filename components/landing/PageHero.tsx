import type { ReactNode } from "react";
import Link from "@/components/Link";
import { Icon } from "@/components/landing/icons";

export interface Crumb {
  href?: string;
  label: string;
  /** Left off a phone's screen: a long page name that the heading right under it already says. */
  wide?: boolean;
}

/**
 * The dark band that opens every public page under the front page: where
 * the reader is (the crumbs), what kind of page this is, its one <h1>
 * (the Hindi name inside it, as the search engines have always read it)
 * and a sentence under it. With `lift`, room is
 * left at the foot for the page's facts to ride on its lower edge
 * (<HeroStats>).
 *
 * It names no typeface: the page's shell does, so the login pages and
 * the student's own pages can use the band without the public font.
 */
export function PageHero({ crumbs, eyebrow, title, hi, lead, children, width = "wide", lift = false }: { crumbs?: Crumb[]; eyebrow?: ReactNode; title: ReactNode; hi?: string; lead?: ReactNode; children?: ReactNode; width?: "wide" | "narrow"; lift?: boolean }) {
  return (
    <section className="kc-hero relative isolate overflow-hidden text-white">
      <div className="kc-grid pointer-events-none absolute inset-0 -z-10" aria-hidden="true" />
      <div className={`mx-auto px-5 pt-5 md:pt-6 ${width === "narrow" ? "max-w-3xl" : "max-w-6xl"} ${lift ? "pb-[76px] md:pb-[88px]" : "pb-10 md:pb-12"}`}>
        {crumbs && <Crumbs items={crumbs} />}
        {eyebrow && (
          <p className={`${crumbs ? "mt-6" : "mt-3"} flex items-start gap-2.5 text-[12px] font-bold uppercase leading-relaxed tracking-[0.18em] text-brand-gold`}>
            <span className="mt-[9px] h-[2px] w-6 shrink-0 rounded-full bg-brand-saffron" aria-hidden="true" />
            <span>{eyebrow}</span>
          </p>
        )}
        <h1 className="mt-3 max-w-4xl text-balance text-[30px] font-extrabold leading-[1.12] tracking-tight sm:text-[40px] md:text-[44px]">
          {title}
          {hi && (
            <span className="mt-2.5 block text-[18px] font-semibold leading-snug tracking-normal text-slate-200 sm:text-[20px]" lang="hi">
              {hi}
            </span>
          )}
        </h1>
        {lead && <p className="mt-4 max-w-3xl text-[16.5px] leading-relaxed text-slate-200">{lead}</p>}
        {children}
      </div>
    </section>
  );
}

/** Where the page sits in the site, on the dark band. */
function Crumbs({ items }: { items: Crumb[] }) {
  return (
    <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[12.5px] text-slate-300">
      {items.map((c, i) => (
        <span key={c.label} className={`${c.wide ? "hidden sm:inline-flex" : "inline-flex"} min-w-0 max-w-full items-center gap-1.5`}>
          {i > 0 && <Icon name="chevron" className="h-3 w-3 shrink-0 text-slate-400" strokeWidth={2.4} />}
          {c.href ? (
            <Link href={c.href} className="rounded underline-offset-2 hover:text-white hover:underline">
              {c.label}
            </Link>
          ) : (
            <span className="truncate font-semibold text-white" aria-current="page">
              {c.label}
            </span>
          )}
        </span>
      ))}
    </nav>
  );
}

/** A page's two to four facts in a white strip, lifted over the lower edge of the dark band. */
export function HeroStats({ items }: { items: { big: string; label: string }[] }) {
  return (
    <div className="relative z-10 mx-auto -mt-11 w-full max-w-6xl px-5 md:-mt-12">
      <ul className={`grid gap-px overflow-hidden rounded-2xl bg-brand-line shadow-lift ring-1 ring-slate-900/5 ${items.length === 4 ? "grid-cols-2 sm:grid-cols-4" : "grid-cols-3"}`}>
        {items.map((s) => (
          <li key={s.label} className="bg-white px-2.5 py-4 text-center sm:px-4 sm:py-5">
            <span className="block text-[22px] font-extrabold leading-tight tracking-tight text-brand-navy tabular-nums sm:text-[28px]">{s.big}</span>
            <span className="mt-0.5 block text-[12px] leading-snug text-slate-600 sm:text-[13px]">{s.label}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
