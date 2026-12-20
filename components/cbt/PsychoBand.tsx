import Link from "@/components/Link";
import { BTN_GO } from "@/components/student/ui";

/**
 * The way on from the CBT-2 practice to the psycho test, and the reason a
 * psycho-test portal carries CBT-2 practice at all: a candidate shortlisted
 * in CBT-2 sits the CBAT next, and this portal is where it is practised.
 * Shown under the list of tests and on every result, in the same words.
 */

/** A see-through button for a dark band: the quiet choice beside the warm one. */
const BTN_GLASS =
  "inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-white/30 bg-white/10 px-5 py-2.5 text-[14px] font-bold text-white transition hover:bg-white/20 active:translate-y-px";

export function PsychoBand({ className = "" }: { className?: string }) {
  return (
    <section className={`relative overflow-hidden rounded-2xl text-white shadow-lift kc-hero ${className}`} aria-labelledby="cbt-psycho-band">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 kc-grid" />
      <div className="relative flex flex-col gap-5 p-5 sm:p-7 lg:flex-row lg:items-center lg:justify-between lg:gap-8">
        <div className="min-w-0">
          <p className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-brand-gold">
            What comes next{" "}
            <span className="font-bold normal-case tracking-normal" lang="hi">
              · आगे क्या
            </span>
          </p>
          <h2 id="cbt-psycho-band" className="mt-1 text-[19px] font-extrabold leading-snug tracking-tight sm:text-[23px]">
            <span className="mr-2" aria-hidden="true">
              🧠
            </span>
            After CBT-2 comes the CBAT (psycho test)
          </h2>
          <p className="mt-0.5 text-[14px] font-medium leading-relaxed text-blue-200" lang="hi">
            CBT-2 के बाद CBAT (साइको टेस्ट) होता है
          </p>
          <p className="mt-2.5 max-w-2xl text-[13.5px] leading-relaxed text-blue-100">Shortlisted candidates sit the Computer Based Aptitude Test. Practise all five tests here, on the real exam screen.</p>
          <p className="mt-1 max-w-2xl text-[13px] leading-relaxed text-blue-200" lang="hi">
            शॉर्टलिस्ट हुए अभ्यर्थी कंप्यूटर आधारित एप्टीट्यूड टेस्ट (CBAT) देते हैं। पाँचों टेस्ट का अभ्यास यहीं करें, असली परीक्षा जैसी स्क्रीन पर।
          </p>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row lg:shrink-0">
          <Link href="/practice" className={BTN_GO}>
            Practise the psycho test <span aria-hidden="true">→</span>
          </Link>
          <Link href="/mocks" className={BTN_GLASS}>
            Full Mocks
          </Link>
        </div>
      </div>
    </section>
  );
}
