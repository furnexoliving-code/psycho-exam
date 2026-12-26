import Link from "@/components/Link";
import { UserMenu } from "@/components/UserMenu";
import { brand } from "@/lib/fonts/brand";
import { LAUNCH } from "@/lib/launch";
import { scopeOfThisPage } from "@/lib/series/student";
import { STATUS_LABEL } from "@/lib/series/types";

type Tab = "dashboard" | "mocks" | "practice" | "cbt" | "results" | "profile" | "packages";

/** The sections, in the order the tabs show them. `short` is the word under the picture on a phone. */
const TABS: { id: Tab; label: string; short: string; emoji: string; href: string }[] = [
  { id: "dashboard", label: "Dashboard", short: "Home", emoji: "🏠", href: "/dashboard" },
  { id: "mocks", label: "Full Mocks", short: "Mocks", emoji: "🏁", href: "/mocks" },
  { id: "practice", label: "Practice", short: "Practice", emoji: "🎯", href: "/practice" },
  { id: "cbt", label: "CBT-2", short: "CBT-2", emoji: "📘", href: "/cbt" },
  { id: "results", label: "My results", short: "Results", emoji: "📊", href: "/results" },
  { id: "packages", label: "Packages", short: "Packages", emoji: "🎟️", href: "/packages" },
];

/**
 * The student pages' masthead: the institute's mark, the page tabs, and
 * who is signed in. The exam screen keeps its own hall-style header.
 *
 * On a phone or a tablet the tabs are a row of their own under the mark,
 * a picture over a word each, so every section is one tap away; before, a
 * phone showed no tabs at all and the sections could only be reached from
 * the dashboard.
 *
 * The tabs move up beside the mark only from 1024 px, and the small red
 * line and the tabs' pictures join them from 1280 px: with everything
 * shown at 768 px the row was wider than the window and the whole page
 * scrolled sideways.
 */
export function StudentHeader({
  name,
  active = "dashboard",
  photoUrl = null,
}: {
  name: string;
  active?: Tab;
  /** The candidate's own photo, when they have given one. */
  photoUrl?: string | null;
}) {
  // Where the student pages read the test series (lib/series/student.ts),
  // the page has worked out which series are this account's.
  const scope = scopeOfThisPage();
  // The CBT-2 practice section shows only once it is switched on: here in
  // the code, or by making its series live in the panel.
  const tabs = TABS.filter((tab) => tab.id !== "cbt" || LAUNCH.cbt || scope?.cbt?.status === "live");
  // More than one psycho-test series is theirs: chips to move between them.
  const choices = (scope?.entered ?? []).filter((s) => s.kind === "psycho");
  const back = TABS.find((tab) => tab.id === active)?.href ?? (active === "profile" ? "/profile" : "/dashboard");

  return (
    // The typeface's own class sits here too: font-brand names a variable that only this class defines.
    <header className={`${brand.variable} bg-white font-brand shadow-[0_1px_8px_rgba(13,42,107,0.08)]`}>
      <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-2.5 sm:px-5">
        {/* The mark leads to the front page of the site; the first tab is the way to the dashboard. */}
        <Link href="/" aria-label="Kautilya Classes, home page" className="flex shrink-0 items-center gap-2.5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/kautilya-logo.png" alt="Kautilya Classes" className="h-10 w-auto" draggable={false} />
          <span className="leading-none">
            <span className="block text-[15px] font-extrabold tracking-tight text-brand-navy">KAUTILYA CLASSES</span>
            <span className="mt-1 hidden text-[8.5px] font-bold tracking-[0.2em] text-[#c8102e] sm:block lg:hidden xl:block">
              PSYCHO TEST PORTAL · AS PER RDSO PATTERN
            </span>
          </span>
        </Link>

        <nav className="ml-2 hidden items-center gap-1 lg:flex xl:ml-4" aria-label="Sections">
          {tabs.map((tab) => (
            <Link
              key={tab.id}
              href={tab.href}
              aria-current={tab.id === active ? "page" : undefined}
              className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-[13px] font-bold transition ${
                tab.id === active ? "bg-brand-navy text-white shadow-soft" : "text-gray-600 hover:bg-brand-mist hover:text-brand-navy"
              }`}
            >
              <span className="hidden xl:inline" aria-hidden="true">
                {tab.emoji}
              </span>
              {tab.label}
            </Link>
          ))}
        </nav>

        <div className="ml-auto flex shrink-0 items-center">
          <UserMenu name={name} photoUrl={photoUrl} />
        </div>
      </div>

      <nav className="border-t border-brand-line lg:hidden" aria-label="Sections, on a phone">
        <div className="mx-auto flex max-w-6xl gap-0.5 px-1.5">
          {tabs.map((tab) => (
            <Link
              key={tab.id}
              href={tab.href}
              aria-current={tab.id === active ? "page" : undefined}
              className={`my-1 flex min-h-[48px] min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-xl px-0.5 py-1 ${
                tab.id === active ? "bg-[#e9effd] text-brand-navy" : "text-gray-500 active:bg-brand-mist"
              }`}
            >
              <span className="text-[18px] leading-none" aria-hidden="true">
                {tab.emoji}
              </span>
              <span className={`max-w-full truncate text-[10.5px] leading-tight ${tab.id === active ? "font-extrabold" : "font-semibold"}`}>{tab.short}</span>
            </Link>
          ))}
        </div>
      </nav>

      <div
        className="h-[3px]"
        style={{ background: "linear-gradient(90deg,#ff9933 33%,#ffffff 33% 66%,#138808 66%)" }}
        aria-hidden="true"
      />
      {scope?.admin && (
        <div className="border-b border-indigo-200 bg-indigo-50">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-3 gap-y-1.5 px-4 py-1.5 text-[12px] text-indigo-900 sm:px-5">
            <span className="font-semibold">
              {scope.preview ? "Preview, for you alone: students still see the old pages." : "Admin: you can look at these pages the way a student sees them."}
            </span>
            <span className="flex min-w-0 flex-wrap items-center gap-1.5">
              <span className="font-bold">See as</span>
              {[{ id: "me", name: "Admin (all open)" }, { id: "none", name: "Student, no package" }, ...scope.viewChoices.map((p) => ({ id: p.id, name: `Holder of ${p.name}` }))].map((c) => {
                const on = (scope.viewAs ?? "me") === c.id;
                return (
                  // A plain link: the address sets the choice, so it must not be fetched ahead of a tap.
                  <a
                    key={c.id}
                    href={`/api/series/pick?as=${c.id}&back=${encodeURIComponent(back)}`}
                    aria-current={on ? "true" : undefined}
                    className={`inline-flex min-h-[28px] items-center rounded-full px-2.5 py-0.5 text-[11.5px] font-bold ${on ? "bg-indigo-700 text-white" : "bg-white text-indigo-900 ring-1 ring-indigo-200 hover:bg-indigo-100"}`}
                  >
                    {c.name}
                  </a>
                );
              })}
            </span>
            <Link href="/admin/series" className="ml-auto font-semibold underline">
              Test Series →
            </Link>
          </div>
        </div>
      )}
      {choices.length > 1 && (
        <nav aria-label="Your test series" className="border-b border-brand-line bg-brand-mist/60">
          <div className="mx-auto flex max-w-7xl items-center gap-2 overflow-x-auto px-4 py-2 sm:px-5">
            <span className="shrink-0 text-[11px] font-bold uppercase tracking-wide text-gray-500">Test series</span>
            {choices.map((s) => {
              const on = s.id === scope?.current?.id;
              return (
                // A plain link: the address sets the choice, so it must not be fetched ahead of a tap.
                <a
                  key={s.id}
                  href={`/api/series/pick?to=${s.slug}&back=${encodeURIComponent(back)}`}
                  aria-current={on ? "true" : undefined}
                  className={`inline-flex min-h-[36px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1 text-[12.5px] font-bold transition ${
                    on ? "bg-brand-navy text-white shadow-soft" : "bg-white text-brand-navy ring-1 ring-brand-line hover:bg-brand-mist"
                  }`}
                >
                  {s.name}
                  {s.status !== "live" && <span className={`rounded-full px-1.5 text-[10px] font-bold ${on ? "bg-white/20" : "bg-amber-100 text-amber-800"}`}>{STATUS_LABEL[s.status]}</span>}
                </a>
              );
            })}
          </div>
        </nav>
      )}
      {/* On a phone only: the portal runs here, but the hall is a desktop. */}
      <p className="border-b border-amber-200 bg-amber-50 px-4 py-1.5 text-center text-[11px] text-amber-900 md:hidden">
        For the real exam feel, sit the tests on a laptop or desktop. <span lang="hi">असली परीक्षा जैसा अनुभव लैपटॉप/डेस्कटॉप पर ही मिलता है।</span>
      </p>
    </header>
  );
}
