import Link from "@/components/Link";
import { PublicShell } from "@/components/landing/PublicShell";
import { PageHero } from "@/components/landing/PageHero";
import { BTN_GO, BTN_LINE } from "@/components/student/ui";

/**
 * What an address with nothing behind it shows, in the public pages' frame:
 * what happened, in both languages, and the ways back in. A signed-in
 * student lands here too, when a paper has been unpublished, so the way to
 * the dashboard stays.
 */
export default function NotFound() {
  return (
    <PublicShell tone="mist">
      <PageHero width="narrow" crumbs={[{ href: "/", label: "Home" }, { label: "Page not found" }]} eyebrow="Error 404" title="Page not found" hi="यह पेज नहीं मिला" />
      <main className="mx-auto w-full max-w-3xl flex-1 px-5 pb-16 pt-8 md:pb-20 md:pt-10">
        <div className="rounded-3xl bg-white px-5 py-8 text-center shadow-soft ring-1 ring-brand-line sm:px-10 sm:py-10">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-brand-mist text-[32px] ring-1 ring-brand-line" aria-hidden="true">
            🛤️
          </div>
          <p className="mx-auto mt-5 max-w-xl text-[17px] font-semibold leading-relaxed text-slate-900">
            There is nothing at this address. The paper may have been unpublished or the link mistyped.
          </p>
          <p className="mx-auto mt-2 max-w-xl text-[15.5px] leading-relaxed text-slate-600" lang="hi">इस पते पर कुछ नहीं है। लिंक गलत हो सकता है या पेपर हटा दिया गया हो।</p>

          <p className="mt-7 text-[14px] font-bold text-brand-navy">
            Let us get you back on track.{" "}
            <span className="block font-medium text-slate-600 sm:inline" lang="hi">
              चलिए, सही रास्ते पर लौटते हैं।
            </span>
          </p>
          <div className="mt-3 flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:items-center">
            <Link href="/" className={BTN_GO}>
              Go to the home page
            </Link>
            <Link href="/rrb-alp-psycho-test" className={BTN_LINE}>
              Psycho test guide
            </Link>
            <Link href="/login" className={BTN_LINE}>
              Student Login
            </Link>
          </div>
          <p className="mt-4 flex flex-wrap items-center justify-center gap-x-2 text-[14px] text-slate-600">
            Signed in already?
            <Link href="/dashboard" className="inline-flex min-h-[44px] items-center font-bold text-brand-royal underline-offset-2 hover:text-brand-navy hover:underline">
              Go to my dashboard
            </Link>
          </p>
        </div>
      </main>
    </PublicShell>
  );
}
