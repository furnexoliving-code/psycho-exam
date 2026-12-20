import Image from "next/image";
import Link from "@/components/Link";
import plan from "@/public/landing/plan.jpg";
import { PublicShell } from "@/components/landing/PublicShell";
import { HeroStats, PageHero } from "@/components/landing/PageHero";
import { FreeMockCta } from "@/components/FreeMockCta";
import { Icon } from "@/components/landing/icons";
import { ArticleLayout, BAND_GOLD, BAND_LINE, DarkBand, FaqList, H2, HindiSummary, Intro, JumpNav, PlanTable, SeeAlso, Sidebar, batteryIcon, ownSettingKinds } from "@/components/seo/parts";
import { BATTERY_PAGES, KIND_PAGES, NEXT_EXAM_LABEL, batteryUrl, hallOf, kindUrl, kindsOfBattery, mockGives, type GuidePage } from "@/lib/seo/content";
import type { Package } from "@/lib/packages";

/** The complete guide to the exam: the hub every test page links back to. */
export function GuideView({ page, packages }: { page: GuidePage; packages: Package[] }) {
  const own = ownSettingKinds();
  return (
    <PublicShell>
      <PageHero lift crumbs={[{ href: "/", label: "Home" }, { label: "RRB ALP Psycho Test" }]} eyebrow="Complete guide · पूरी जानकारी" title="RRB ALP Psycho Test (CBAT): the five tests, the T-Score 42 rule, and how to prepare" />
      <HeroStats
        items={[
          { big: "5", label: "tests, one kind of each" },
          { big: "42", label: "T-Score needed in each" },
          { big: "30%", label: "of the final ALP merit" },
          { big: "0", label: "negative marking" },
        ]}
      />

      <ArticleLayout aside={<Sidebar packages={packages} laptop={false} />}>
        <Intro paragraphs={page.intro} hi={page.introHi} />

        <JumpNav
          items={[
            { id: "tests", label: "The five tests" },
            { id: "tscore", label: "T-Score 42" },
            { id: "plan", label: "30-day plan" },
            { id: "faq", label: "FAQ" },
          ]}
        />

        <div className="mt-8">
          <FreeMockCta />
        </div>

        <H2 id="tests" sub="पाँच टेस्ट">
          The five tests and their {KIND_PAGES.length} kinds of question
        </H2>
        <p className="mt-3 text-[15.5px] leading-relaxed text-slate-600">
          The hall gives one kind of question for each test, with that kind&apos;s own count and clock{own ? ` (for ${own}, this portal's own setting)` : ""}. ★ marks the kind the railway&apos;s mock link for {NEXT_EXAM_LABEL} gives. Click a test or a kind for its pattern, a worked example, the method and tips.
        </p>
        <div className="mt-5 space-y-4">
          {BATTERY_PAGES.map((b) => (
            <section key={b.slug} className="rounded-3xl bg-white p-5 shadow-soft ring-1 ring-brand-line sm:p-6">
              <div className="flex items-center gap-3.5">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-brand-navy text-white">
                  <Icon name={batteryIcon(b.battery)} />
                </span>
                <div className="min-w-0">
                  <p className="text-[11.5px] font-bold uppercase tracking-[0.18em] text-[#c8102e]">Test {b.battery}</p>
                  <h3 className="text-[18.5px] font-extrabold leading-tight text-slate-900">
                    <Link href={batteryUrl(b)} className="underline-offset-4 hover:text-brand-navy hover:underline">
                      {b.name}
                    </Link>{" "}
                    <span className="whitespace-nowrap text-[13.5px] font-semibold text-slate-500" lang="hi">
                      {b.hindi}
                    </span>
                  </h3>
                </div>
              </div>
              <ul className="mt-4 grid gap-x-8 gap-y-2.5 border-t border-brand-line pt-4 sm:grid-cols-2">
                {kindsOfBattery(b.battery).map((k) => {
                  const h = hallOf(k);
                  return (
                    <li key={k.code} className="flex items-baseline gap-2.5 text-[14.5px]">
                      <span className="w-6 shrink-0 text-[12.5px] font-extrabold text-brand-royal">{k.code}</span>
                      <span className="min-w-0">
                        <Link href={kindUrl(k)} className="font-semibold text-brand-navy underline-offset-2 hover:underline">
                          {k.name}
                        </Link>
                        {mockGives(k.code) && (
                          <span className="ml-1 text-brand-saffron" title={`In the railway's mock link for ${NEXT_EXAM_LABEL}`}>
                            ★
                          </span>
                        )}
                        <span className="block text-[12.5px] text-slate-500">
                          {h.questions} questions · {h.timeMin} min{k.hallNote ? " (portal's own setting)" : ""}
                        </span>
                      </span>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>

        {page.sections.map((s) => (
          <section key={s.h}>
            <H2>{s.h}</H2>
            {s.paragraphs.map((p) => (
              <p key={p.slice(0, 40)} className="mt-4 text-[16px] leading-[1.75] text-slate-700 sm:text-[16.5px]">
                {p}
              </p>
            ))}
          </section>
        ))}

        <H2 id="tscore" sub="T-Score का मतलब">
          What T-Score 42 means on the portal
        </H2>
        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          {(
            [
              ["Below 42", "Not qualified", "text-rose-700", "bg-rose-500", "bg-rose-50 ring-rose-200"],
              ["42 to 59", "Passed", "text-amber-700", "bg-amber-500", "bg-amber-50 ring-amber-200"],
              ["60 and above", "Our target", "text-emerald-700", "bg-emerald-500", "bg-emerald-50 ring-emerald-200"],
            ] as const
          ).map(([range, label, tone, dot, box]) => (
            <div key={range} className={`rounded-2xl p-4 ring-1 ${box}`}>
              <div className={`flex items-center gap-2 text-[12px] font-bold uppercase tracking-wider ${tone}`}>
                <span className={`h-2 w-2 rounded-full ${dot}`} aria-hidden="true" /> {label}
              </div>
              <div className={`mt-1 text-[24px] font-extrabold leading-tight ${tone}`}>{range}</div>
            </div>
          ))}
        </div>
        <p className="mt-4 text-[16px] leading-relaxed text-slate-700">The portal scores every paper the same way the railway does, against everyone who sat it, so the number you see in practice is the number that matters in the hall.</p>

        <H2 id="plan" sub="30 दिन की योजना">
          The 30-day plan
        </H2>
        <PlanTable rows={page.plan30} first="Days" />
        <div className="mt-6 rounded-2xl bg-white p-2 shadow-lift ring-1 ring-slate-900/5">
          <Image src={plan} alt="The portal's dashboard with Today's plan: the weakest test first and the paper to open" className="rounded-xl" sizes="(min-width: 1024px) 720px, 100vw" />
        </div>

        <DarkBand eyebrow="Practise on the real screen" title="Every kind of question, with the hall's count and clock, and your T-Score at once" text={`Practice papers of all ${KIND_PAGES.length} kinds, up to 3 attempts each, review with the correct answers, and Full Mocks with all 5 tests in the hall's order.`}>
          <Link href="/packages" className={BAND_GOLD}>
            Packages &amp; prices <Icon name="arrow" className="h-4 w-4" strokeWidth={2.4} />
          </Link>
          <Link href="/psycho-test" className={BAND_LINE}>
            All {KIND_PAGES.length} kinds of question
          </Link>
        </DarkBand>

        <H2 id="faq" sub="सवाल-जवाब">
          Questions students ask
        </H2>
        <FaqList items={page.faq} />

        <HindiSummary text={page.summaryHi} />

        <SeeAlso>
          See also: <Link href="/rrb-alp-cbt-2-mock-test">RRB ALP CBT-2</Link>, the second-stage CBT that comes before the psycho test.
        </SeeAlso>
      </ArticleLayout>
    </PublicShell>
  );
}
