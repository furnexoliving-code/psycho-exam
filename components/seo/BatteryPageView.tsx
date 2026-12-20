import Link from "@/components/Link";
import { PublicShell } from "@/components/landing/PublicShell";
import { HeroStats, PageHero } from "@/components/landing/PageHero";
import { FreeMockCta } from "@/components/FreeMockCta";
import { ArticleLayout, FaqList, H2, HindiSummary, Intro, JoinBand, JumpNav, KindCard, LinkCards, Mistakes, Note, PlanRows, SeeAlso, Sidebar, Steps, Tips, batteryIcon } from "@/components/seo/parts";
import { BATTERY_PAGES, DEVICE_TIP, KIND_PAGES, NEXT_EXAM_LABEL, STANDARD_FAQ, batteryUrl, hallOf, kindsOfBattery, type BatteryPage } from "@/lib/seo/content";
import type { Package } from "@/lib/packages";

/**
 * One test's (battery's) public page: what the battery measures, the kinds
 * of question the hall can give for it with each one's count and clock,
 * how the screen runs, the method, tips, mistakes, a week's plan, FAQ, a
 * Hindi summary, and the way in.
 */
export function BatteryPageView({ page, packages }: { page: BatteryPage; packages: Package[] }) {
  const kinds = kindsOfBattery(page.battery);
  const others = BATTERY_PAGES.filter((b) => b.battery !== page.battery);
  const faq = [...page.faq, ...STANDARD_FAQ];
  const questions = kinds.map((k) => hallOf(k).questions);
  const minutes = kinds.map((k) => hallOf(k).timeMin);
  const range = (xs: number[]) => (Math.min(...xs) === Math.max(...xs) ? String(xs[0]) : `${Math.min(...xs)} to ${Math.max(...xs)}`);
  return (
    <PublicShell>
      <PageHero
        lift
        crumbs={[{ href: "/", label: "Home" }, { href: "/rrb-alp-psycho-test", label: "RRB ALP Psycho Test" }, { label: `Test ${page.battery} · ${page.name}` }]}
        eyebrow={`Test ${page.battery} of 5 · RRB ALP CBAT`}
        title={page.name}
        hi={page.hindi}
      />
      <HeroStats
        items={[
          { big: String(kinds.length), label: "kinds of question" },
          { big: range(questions), label: "questions, by kind" },
          { big: range(minutes), label: "minutes, by kind" },
        ]}
      />

      <ArticleLayout aside={<Sidebar packages={packages} test={page.name} />}>
        <Intro paragraphs={page.intro} hi={page.introHi} />
        <Note>
          The hall gives one kind for Test {page.battery}, with that kind&apos;s own count and clock (RDSO guideline, ALPs Guidelines CBT, Jan 2020).{page.hallNote ? ` ${page.hallNote}` : ""} T-Score 42 or more is needed in this test, as in every test.
        </Note>

        <JumpNav
          items={[
            { id: "kinds", label: "Kinds of question" },
            { id: "pattern", label: "How it runs" },
            { id: "method", label: "Method" },
            { id: "tips", label: "Tips" },
            { id: "mistakes", label: "Mistakes" },
            { id: "plan", label: "7-day plan" },
            { id: "faq", label: "FAQ" },
          ]}
        />

        <div className="mt-8">
          <FreeMockCta test={page.name} />
        </div>

        <H2 id="kinds" sub="सवालों के प्रकार">
          The {kinds.length} kinds of question in the {page.name}
        </H2>
        <p className="mt-3 text-[16.5px] leading-[1.75] text-slate-700">{page.kindsIntro}</p>
        <ul className="mt-5 space-y-3">
          {kinds.map((k) => (
            <KindCard key={k.code} k={k} />
          ))}
        </ul>
        <Note>★ The kind the railway&apos;s mock link for {NEXT_EXAM_LABEL} gives for this test. Each kind has its own page with a worked example, the method and a plan.</Note>

        <H2 id="pattern" sub="स्क्रीन पर कैसे चलता है">
          How the test runs on screen
        </H2>
        <Steps steps={page.how} />

        <H2 id="method" sub="तरीका">
          The method
        </H2>
        <Steps steps={page.method} tone="navy" />

        <H2 id="tips" sub="सुझाव">
          {page.tips.length + 1} tips that raise the score
        </H2>
        <Tips tips={[...page.tips, DEVICE_TIP]} />

        <H2 id="mistakes" sub="गलतियाँ">
          Mistakes that cost marks
        </H2>
        <Mistakes items={page.mistakes} />

        <H2 id="plan" sub="7 दिन की योजना">
          A 7-day plan for the {page.name}
        </H2>
        <PlanRows rows={page.plan} />

        <JoinBand test={page.name} />

        <H2 id="faq" sub="सवाल-जवाब">
          Questions students ask
        </H2>
        <FaqList items={faq} />

        <HindiSummary text={page.summaryHi} />

        <H2>The other four tests of the CBAT</H2>
        <LinkCards items={others.map((b) => ({ href: batteryUrl(b), title: `Test ${b.battery} · ${b.name}`, icon: batteryIcon(b.battery), hindi: b.hindi, note: `${kindsOfBattery(b.battery).length} kinds of question` }))} />
        <SeeAlso>
          New to the exam? Start with the <Link href="/rrb-alp-psycho-test">complete guide to the RRB ALP psycho test</Link>, or see <Link href="/psycho-test">all {KIND_PAGES.length} kinds of question</Link> on one page.
        </SeeAlso>
      </ArticleLayout>
    </PublicShell>
  );
}
