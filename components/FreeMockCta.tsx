import Link from "@/components/Link";
import { Icon } from "@/components/landing/icons";
import { CONTACT } from "@/lib/contact";
import { LAUNCH } from "@/lib/launch";

/**
 * The offer every public page makes: one free Full Mock with every
 * account, on a screen like the hall. A visitor is sent to make an
 * account when sign-up is open, else to log in or to ask the team for a
 * login on WhatsApp.
 */
export function FreeMockCta({ test, variant = "band" }: { test?: string; variant?: "band" | "card" }) {
  const primary = LAUNCH.signup
    ? { href: "/signup?next=/mocks", label: "Create a free account →" }
    : { href: "/login?next=/mocks", label: "Student Login →" };
  if (variant === "card") {
    return (
      <section className="rounded-2xl bg-gradient-to-b from-emerald-50 to-white p-5 ring-1 ring-emerald-600/25">
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-600 text-white">
          <Icon name="gift" />
        </span>
        <p className="mt-3 text-[11px] font-bold uppercase tracking-wider text-emerald-700">Free Full Mock Test</p>
        <h3 className="mt-0.5 text-[18px] font-extrabold leading-tight text-gray-900">All 5 tests, the hall&apos;s timing, your T-Score in each</h3>
        <p className="mt-1 text-[13px] text-gray-700">One free Full Mock with every account{test ? `, with the ${test} in it` : ""}. No package needed.</p>
        <p className="text-[12px] text-gray-600" lang="hi">हर अकाउंट को एक फ्री फुल मॉक, पाँचों टेस्ट असली समय के साथ।</p>
        <Link href={primary.href} className="mt-3 block rounded-xl bg-emerald-600 px-4 py-2.5 text-center text-[14px] font-bold text-white transition hover:bg-emerald-700">{primary.label}</Link>
        {!LAUNCH.signup && (
          <a href={CONTACT.whatsapp} className="mt-2 block text-center text-[12px] font-semibold text-emerald-800 hover:underline">New student? Get a login on WhatsApp</a>
        )}
      </section>
    );
  }
  return (
    <section className="relative flex flex-wrap items-center gap-5 overflow-hidden rounded-3xl bg-gradient-to-r from-emerald-800 to-emerald-700 p-6 text-white shadow-lift sm:p-7">
      <div className="pointer-events-none absolute -right-16 -top-24 h-64 w-64 rounded-full bg-emerald-400/25 blur-3xl" aria-hidden="true" />
      <div className="hidden h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white/15 ring-1 ring-white/25 sm:flex" aria-hidden="true">
        <Icon name="gift" className="h-7 w-7" />
      </div>
      <div className="relative min-w-0 grow basis-[240px]">
        <p className="text-[11.5px] font-bold uppercase tracking-[0.18em] text-emerald-100">Free with every account</p>
        <h2 className="mt-0.5 text-[21px] font-extrabold leading-tight">
          Sit a free Full Mock{test ? ` with the ${test}` : ""}, on a screen like the hall
        </h2>
        <p className="mt-1.5 text-[14.5px] leading-relaxed text-emerald-50">All five tests in one sitting, the hall&apos;s order and timing, a scorecard out of 30 and your T-Score in each test. No package needed.</p>
        <p className="mt-0.5 text-[13px] text-emerald-100" lang="hi">पाँचों टेस्ट एक बार में, असली क्रम और समय, हर टेस्ट का T-Score। हर अकाउंट के साथ मुफ़्त।</p>
      </div>
      <div className="relative flex flex-col gap-2">
        <Link href={primary.href} className="rounded-xl bg-white px-5 py-3 text-center text-[14.5px] font-extrabold text-emerald-800 shadow-soft transition hover:bg-emerald-50">{primary.label}</Link>
        {!LAUNCH.signup && (
          <a href={CONTACT.whatsapp} className="rounded-xl border border-white/40 px-5 py-2.5 text-center text-[13px] font-semibold text-white hover:bg-white/10">Get a login on WhatsApp</a>
        )}
      </div>
    </section>
  );
}
