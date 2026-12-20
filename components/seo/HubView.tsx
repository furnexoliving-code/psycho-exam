import Link from "@/components/Link";
import { PublicShell } from "@/components/landing/PublicShell";
import { PageHero } from "@/components/landing/PageHero";
import { FreeMockCta } from "@/components/FreeMockCta";
import { Icon } from "@/components/landing/icons";
import { ArticleLayout, H2, JumpNav, KindCard, LinkCards, SeeAlso, Sidebar, andList, batteryIcon, ownSettingKinds } from "@/components/seo/parts";
import { BATTERY_PAGES, KIND_PAGES, NEXT_EXAM_LABEL, batteryUrl, kindsOfBattery } from "@/lib/seo/content";
import { EXAM_PAGES, examUrl } from "@/lib/seo/exams";
import type { Package } from "@/lib/packages";

const WORDS = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];

/** "six kinds for the Memory Test, three for Following Directions ... and five for Perceptual Speed", counted from the pages themselves. */
function kindsByTest(): string {
  return andList(
    BATTERY_PAGES.map((b, i) => {
      const n = kindsOfBattery(b.battery).length;
      const word = WORDS[n] ?? String(n);
      return i === 0 ? `${word} ${n === 1 ? "kind" : "kinds"} for the ${b.name}` : `${word} for ${b.name.replace(/ Test$/, "")}`;
    }),
  );
}

/** Every kind of question of the CBAT on one page, test by test: the index the search engines and the students both want. */
export function HubView({ packages }: { packages: Package[] }) {
  const own = ownSettingKinds();
  return (
    <PublicShell>
      <PageHero
        crumbs={[{ href: "/", label: "Home" }, { href: "/rrb-alp-psycho-test", label: "RRB ALP Psycho Test" }, { label: `All ${KIND_PAGES.length} kinds of question` }]}
        eyebrow={`RRB ALP CBAT · 5 tests · ${KIND_PAGES.length} kinds of question`}
        title="Every kind of question in the RRB ALP psycho test"
        hi={`ALP साइको टेस्ट के सभी ${KIND_PAGES.length} प्रकार के सवाल`}
      />

      <ArticleLayout aside={<Sidebar packages={packages} />}>
        <p className="text-[16.5px] leading-[1.75] text-slate-800 sm:text-[17.5px]">
          The CBAT has five tests, and the hall gives each test as one of its kinds of question: {kindsByTest()}. You do not know in advance which kind you will get, so every kind must be practised. Each page below gives that kind&apos;s count and clock{own ? ` (the hall's; this portal's own setting for ${own})` : ""}, a worked example from the RDSO guideline or the railway&apos;s mock, the method, tips, mistakes and a 7-day plan.
        </p>
        <p className="mt-5 rounded-2xl bg-brand-mist px-4 py-3.5 text-[15.5px] leading-[1.85] text-slate-700 ring-1 ring-brand-line sm:px-5" lang="hi">
          परीक्षा हॉल में हर टेस्ट किसी एक प्रकार में आता है, और पहले से पता नहीं होता कौन सा। इसलिए हर प्रकार का अभ्यास ज़रूरी है। ★ वाला प्रकार {NEXT_EXAM_LABEL} के रेलवे मॉक लिंक में है, इसलिए उसे सबसे पहले करें।
        </p>

        <JumpNav items={BATTERY_PAGES.map((b) => ({ id: b.slug, label: `Test ${b.battery} · ${b.name}` }))} />

        <div className="mt-8">
          <FreeMockCta />
        </div>

        {BATTERY_PAGES.map((b) => (
          <section key={b.slug} id={b.slug} className="mt-14 scroll-mt-24">
            <div className="flex items-center gap-4">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-brand-navy text-white shadow-soft">
                <Icon name={batteryIcon(b.battery)} className="h-6 w-6" />
              </span>
              <h2 className="min-w-0 text-[23px] font-extrabold leading-tight tracking-tight text-slate-900 sm:text-[27px]">
                <Link href={batteryUrl(b)} className="underline-offset-4 hover:text-brand-navy hover:underline">
                  Test {b.battery} · {b.name}
                </Link>
                <span className="mt-0.5 block text-[15px] font-semibold tracking-normal text-slate-500" lang="hi">
                  {b.hindi}
                </span>
              </h2>
            </div>
            <p className="mt-3 text-[15.5px] leading-relaxed text-slate-600">{b.intro[0]}</p>
            <ul className="mt-5 grid gap-3 sm:grid-cols-2">
              {kindsOfBattery(b.battery).map((k) => (
                <KindCard key={k.code} k={k} />
              ))}
            </ul>
          </section>
        ))}

        <SeeAlso>
          Read the <Link href="/rrb-alp-psycho-test">complete guide to the RRB ALP psycho test</Link> for the T-Score 42 rule, the merit weight and the 30-day plan.
        </SeeAlso>

        <H2 sub="अन्य परीक्षाएँ">Other exams</H2>
        <LinkCards items={EXAM_PAGES.map((p) => ({ href: examUrl(p), title: p.name, hindi: p.hindi || undefined }))} />
      </ArticleLayout>
    </PublicShell>
  );
}
