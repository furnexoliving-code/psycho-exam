"use client";

import Link from "@/components/Link";
import { PageHero } from "@/components/landing/PageHero";
import { BTN_GO, BTN_LINE } from "@/components/student/ui";
import { brand } from "@/lib/fonts/brand";

const TRICOLOUR = "linear-gradient(90deg,#ff9933 33.3%,#ffffff 33.3% 66.6%,#138808 66.6%)";

/**
 * The page when something on the server fails. It says so plainly and offers
 * a way back; it never shows the error itself, which may name tables or keys.
 *
 * It wears the public pages' look, but its frame is written out here: this
 * page has to run in the browser for its Try again button, and the public
 * header and footer bring the packages' server code with them.
 */
export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className={`${brand.variable} flex min-h-screen flex-col bg-brand-mist font-brand text-slate-900`}>
      <header className="border-b border-brand-line/80 bg-white">
        <div className="mx-auto flex max-w-6xl items-center px-4 py-2.5 sm:px-5">
          <Link href="/" className="flex min-w-0 items-center gap-2.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/kautilya-logo.png" alt="Kautilya Classes" width={44} height={40} className="h-10 w-auto shrink-0" draggable={false} />
            <span className="min-w-0 leading-none">
              <span className="block truncate text-[15px] font-extrabold tracking-tight text-brand-navy">KAUTILYA CLASSES</span>
              <span className="mt-1 block truncate text-[8.5px] font-bold tracking-[0.08em] text-[#c8102e] sm:tracking-[0.2em]">RAILWAY PSYCHO TEST PORTAL</span>
            </span>
          </Link>
        </div>
        <div className="h-[3px]" style={{ background: TRICOLOUR }} aria-hidden="true" />
      </header>

      <PageHero width="narrow" title="Something went wrong" hi="कुछ गड़बड़ हो गई" />

      <main className="mx-auto w-full max-w-3xl flex-1 px-5 pb-16 pt-8 md:pb-20 md:pt-10">
        <div className="rounded-3xl bg-white px-5 py-8 text-center shadow-soft ring-1 ring-brand-line sm:px-10 sm:py-10">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-brand-mist text-[32px] ring-1 ring-brand-line" aria-hidden="true">
            🛠️
          </div>
          <p className="mx-auto mt-5 max-w-xl text-[17px] font-semibold leading-relaxed text-slate-900">
            The page could not be loaded. Try again, and if it keeps happening tell the
            institute.
          </p>
          <p className="mx-auto mt-2 max-w-xl text-[15.5px] leading-relaxed text-slate-600" lang="hi">
            पेज लोड नहीं हो सका। दोबारा कोशिश करें, और बार-बार ऐसा हो तो संस्थान को बताएँ।
          </p>
          <div className="mt-7 flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:items-center">
            <button
              type="button"
              onClick={reset}
              className={BTN_GO}
            >
              Try again
            </button>
            <Link
              href="/dashboard"
              className={BTN_LINE}
            >
              Home
            </Link>
          </div>
        </div>
      </main>

      <footer className="bg-brand-ink">
        <div className="h-[3px]" style={{ background: TRICOLOUR }} aria-hidden="true" />
        <p className="mx-auto max-w-6xl px-5 py-5 text-[12.5px] leading-relaxed text-slate-400">Kautilya Classes · Railway Psycho Test Portal</p>
      </footer>
    </div>
  );
}
