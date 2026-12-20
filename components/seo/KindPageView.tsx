import Link from "@/components/Link";
import { PublicShell } from "@/components/landing/PublicShell";
import { HeroStats, PageHero } from "@/components/landing/PageHero";
import { FreeMockCta } from "@/components/FreeMockCta";
import { ArticleLayout, FaqList, H2, HindiSummary, Intro, JoinBand, JumpNav, LinkCards, Mistakes, Note, PlanRows, SeeAlso, Sidebar, Steps, Tips, batteryIcon } from "@/components/seo/parts";
import { BATTERY_PAGES, DEVICE_TIP, KIND_PAGES, NEXT_EXAM_LABEL, STANDARD_FAQ, batteryPageOf, batteryUrl, hallOf, kindUrl, kindsOfBattery, mockGives, type KindPage } from "@/lib/seo/content";
import type { Package } from "@/lib/packages";

/**
 * One kind of question's public page: what the hall asks, the count and
 * clock, how the screen runs, the guideline's worked example, the method,
 * tips, mistakes, a week's plan, the questions people search, a Hindi
 * summary, and the way in. Everything a candidate needs before the first
 * practice paper.
 */
export function KindPageView({ page, packages }: { page: KindPage; packages: Package[] }) {
  const battery = batteryPageOf(page.battery);
  const hall = hallOf(page);
  const siblings = kindsOfBattery(page.battery).filter((k) => k.slug !== page.slug);
  const others = BATTERY_PAGES.filter((b) => b.battery !== page.battery);
  const faq = [...page.faq, ...STANDARD_FAQ];
  const last = mockGives(page.code);
  return (
    <PublicShell>
      <PageHero
        lift
        crumbs={[{ href: "/", label: "Home" }, { href: "/rrb-alp-psycho-test", label: "RRB ALP Psycho Test" }, { href: batteryUrl(battery), label: `Test ${battery.battery} · ${battery.name}` }, { label: page.name }]}
        eyebrow={`${page.code} · Test ${page.battery} · ${battery.name} · RRB ALP CBAT`}
        title={page.name}
        hi={page.hindi}
      >
        {last && (
          <p className="mt-4 inline-flex items-start gap-2 rounded-2xl border border-brand-gold/40 bg-white/[0.07] px-3.5 py-2 text-[13px] font-semibold leading-snug text-brand-gold">
            <span aria-hidden="true">★</span> The railway&apos;s mock link for {NEXT_EXAM_LABEL} gives this kind for the {battery.name}
          </p>
        )}
      </PageHero>
      <HeroStats
        items={[
          { big: String(hall.questions), label: hall.questionsNote ? `questions (${hall.questionsNote})` : "questions" },
          { big: `${hall.timeMin} min`, label: hall.timeNote ? `time (${hall.timeNote})` : "time limit" },
          { big: "42", label: "T-Score to pass" },
        ]}
      />

      <ArticleLayout aside={<Sidebar packages={packages} test={battery.name} />}>
        <Intro paragraphs={page.intro} hi={page.introHi} />
        <Note>
          {page.hallNote ?? "The hall's own count and clock, as the RDSO guideline (ALPs Guidelines CBT, Jan 2020) gives them."} {page.answerStyle}
        </Note>

        <JumpNav
          items={[
            { id: "pattern", label: "How it runs" },
            { id: "example", label: "Worked example" },
            { id: "method", label: "Method" },
            { id: "tips", label: "Tips" },
            { id: "mistakes", label: "Mistakes" },
            { id: "plan", label: "7-day plan" },
            { id: "faq", label: "FAQ" },
          ]}
        />

        <div className="mt-8">
          <FreeMockCta test={battery.name} />
        </div>

        <H2 id="pattern" sub="स्क्रीन पर कैसे चलता है">
          How the test runs on screen
        </H2>
        <Steps steps={page.how} />

        <H2 id="example" sub="उदाहरण">
          A worked example
        </H2>
        <div className="mt-5 overflow-hidden rounded-2xl bg-brand-mist ring-1 ring-brand-line">
          <ul className="space-y-2 px-5 py-5 text-[16px] leading-relaxed text-slate-800">
            {page.example.lines.map((l) => (
              <li key={l}>{l}</li>
            ))}
          </ul>
          <p className="border-t border-brand-line bg-white px-5 py-4 text-[15.5px] font-bold leading-relaxed text-brand-navy">{page.example.answer}</p>
        </div>

        <H2 id="method" sub="तरीका">
          The method: how to attempt a question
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

        <H2>The other kinds of {battery.name}</H2>
        <p className="mt-2 text-[15px] text-slate-600">The hall gives one of them for Test {page.battery}; practise them all.</p>
        <LinkCards items={siblings.map((s) => ({ href: kindUrl(s), title: s.name, badge: s.code, hindi: s.hindi, note: `${hallOf(s).questions} questions · ${hallOf(s).timeMin} min` }))} />

        <H2>The other four tests of the CBAT</H2>
        <LinkCards items={others.map((b) => ({ href: batteryUrl(b), title: `Test ${b.battery} · ${b.name}`, icon: batteryIcon(b.battery), hindi: b.hindi, note: `${kindsOfBattery(b.battery).length} kinds of question` }))} />
        <SeeAlso>
          New to the exam? Start with the <Link href="/rrb-alp-psycho-test">complete guide to the RRB ALP psycho test</Link>, or see <Link href="/psycho-test">all {KIND_PAGES.length} kinds of question</Link> on one page.
        </SeeAlso>
      </ArticleLayout>
    </PublicShell>
  );
}
