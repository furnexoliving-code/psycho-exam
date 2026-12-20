import type { ReactNode } from "react";
import Link from "@/components/Link";
import { Icon } from "@/components/landing/icons";
import { brand } from "@/lib/fonts/brand";

/**
 * The frame of the two doors into the portal, login and sign-up: the
 * institute's dark panel on the left (above, on a phone) saying what is
 * inside, and the form on the right. The forms themselves are the pages'.
 */
export function AuthFrame({ title, hi, points, foot, children }: { title: ReactNode; hi: string; points: string[]; foot: ReactNode; children: ReactNode }) {
  return (
    <div className={`${brand.variable} flex min-h-screen flex-col bg-brand-mist font-brand text-slate-900 md:flex-row`}>
      <aside className="kc-hero relative isolate flex flex-col justify-between overflow-hidden px-6 py-6 text-white md:w-[46%] md:px-12 md:py-10">
        <div className="kc-grid pointer-events-none absolute inset-0 -z-10" aria-hidden="true" />
        <div>
          <Link href="/" className="inline-flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/kautilya-logo.png" alt="Kautilya Classes" width={53} height={48} className="h-12 w-auto rounded-xl bg-white p-1" draggable={false} />
            <span className="leading-none">
              <span className="block text-[16px] font-extrabold tracking-tight">KAUTILYA CLASSES</span>
              <span className="mt-1.5 block text-[9px] font-bold tracking-[0.2em] text-brand-gold">RAILWAY PSYCHO TEST PORTAL</span>
            </span>
          </Link>
          <h1 className="mt-8 max-w-xl text-balance text-[26px] font-extrabold leading-[1.12] tracking-tight md:mt-16 md:text-[38px]">{title}</h1>
          <p className="mt-3 text-[15.5px] text-slate-200 md:text-[17px]" lang="hi">
            {hi}
          </p>
          <ul className="mt-8 hidden space-y-3 text-[15px] text-slate-100 md:block">
            {points.map((p) => (
              <li key={p} className="flex gap-3">
                <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand-saffron text-brand-ink" aria-hidden="true">
                  <Icon name="check" className="h-3.5 w-3.5" strokeWidth={3} />
                </span>
                {p}
              </li>
            ))}
          </ul>
        </div>
        <p className="mt-6 hidden text-[13px] text-slate-300 md:block">{foot}</p>
      </aside>

      <main className="flex flex-1 items-start justify-center px-5 py-8 md:items-center md:py-10">
        <div className="w-full max-w-md">{children}</div>
      </main>
    </div>
  );
}

/** The white card a form sits in. */
export function AuthCard({ title, sub, hi, children }: { title: string; sub: string; hi: string; children: ReactNode }) {
  return (
    <div className="rounded-3xl bg-white p-6 shadow-lift ring-1 ring-brand-line sm:p-8">
      <h2 className="text-[24px] font-extrabold tracking-tight text-slate-900">{title}</h2>
      <p className="mt-1.5 text-[14px] leading-relaxed text-slate-600">
        {sub}
        <span className="block" lang="hi">
          {hi}
        </span>
      </p>
      {children}
    </div>
  );
}
