import Image from "next/image";
import Link from "@/components/Link";
import plan from "@/public/landing/plan.jpg";
import exam from "@/public/landing/exam.jpg";
import result from "@/public/landing/result.jpg";
import mocks from "@/public/landing/mocks.jpg";
import { KIND_LABEL, rupees, validityText, type Package } from "@/lib/packages";
import { WhatsAppButton } from "@/components/WhatsAppButton";
import { FreeMockCta } from "@/components/FreeMockCta";
import { SignedInSwap } from "@/components/landing/SignedInSwap";
import { LAUNCH } from "@/lib/launch";
import type { PublicStatuses } from "@/lib/series/public";
import { PUBLIC_SERIES, type PublicKey } from "@/lib/series/public-map";
import { brand } from "@/lib/fonts/brand";
import { Icon, type IconName } from "./icons";

/**
 * The public front page: what the portal is, for whom, and how to join.
 * The portal is for every railway exam that has a Computer Based
 * Aptitude Test (the psycho test), not for one of them: the page says so
 * first, then shows the series that is live.
 *
 * Plain server-rendered markup, so search engines read every word and a
 * visit costs no server work beyond the cached page: the menu and the
 * FAQ are native <details>, the motion is CSS, the icons are inline SVG,
 * and the links do not prefetch.
 *
 * Contact details are placeholders until the institute supplies them.
 */
import { CONTACT } from "@/lib/contact";
export { CONTACT };

export const TESTS: { n: number; slug: string; en: string; hi: string; what: string; icon: IconName }[] = [
  { n: 1, slug: "memory-test", en: "Memory Test", hi: "स्मृति परीक्षण", what: "Study pictures for a minute, then recall them from memory.", icon: "memory" },
  { n: 2, slug: "following-directions-test", en: "Following Directions Test", hi: "निर्देश पालन परीक्षण", what: "Watch, Letter and Number Tables: read the rule, find the answer.", icon: "compass" },
  { n: 3, slug: "depth-perception-test", en: "Depth Perception Test", hi: "गहराई बोध परीक्षण", what: "Count the hidden cubes in a stacked figure.", icon: "cube" },
  { n: 4, slug: "power-of-observation-test", en: "Power of Observation Test", hi: "अवलोकन शक्ति परीक्षण", what: "Spot how a figure is placed or what has changed.", icon: "eye" },
  { n: 5, slug: "perceptual-speed-test", en: "Perceptual Speed Test", hi: "प्रत्यक्षिक गति परीक्षण", what: "Match the same figure fast, against the clock.", icon: "bolt" },
];

/**
 * The railway exams that have a psycho test, and where the portal stands
 * on each. One is live; the others are named so a candidate of any of
 * them knows this is the place, and can ask to be told when it opens.
 *
 * `status` is where each stands as this page is written. Once the student
 * pages read the test series, the panel's word takes its place: a series
 * made Live there shows as open here, with the words kept for that below
 * (lib/series/public.ts).
 */
export interface PublicSeries {
  slug: Exclude<PublicKey, "alp-cbt-2">;
  name: string;
  /** The heading of its card while it is open. */
  title: string;
  hi: string;
  exam: string;
  status: "live" | "soon";
  /** What its card says while the series is open, and while it is on its way. */
  note: { live: string; soon: string };
  /** Its name in a sentence that lists the series. */
  short: string;
  icon: IconName;
  /** The WhatsApp message of "Tell me when it opens". */
  ask: string;
  /** The exam's own public page, and what the open card calls the link to it. */
  page: string;
  guide: string;
}

export const SERIES: PublicSeries[] = [
  {
    slug: "alp",
    name: "RRB ALP",
    title: "RRB ALP Psycho Test",
    hi: "असिस्टेंट लोको पायलट",
    exam: "CBAT · 5 test batteries",
    status: PUBLIC_SERIES["alp"].written,
    note: {
      live: "Practice papers for every kind of question, Full Mock Tests in the hall's order, and the T-Score of each test.",
      soon: "The five test batteries of the Assistant Loco Pilot CBAT, on the exam-hall screen. Test series coming soon.",
    },
    short: "Assistant Loco Pilot",
    icon: "train",
    ask: "Namaste, mujhe RRB ALP psycho test series ki jaankari chahiye.",
    page: PUBLIC_SERIES["alp"].page,
    guide: "The ALP psycho test guide",
  },
  {
    slug: "station-master",
    name: "Station Master & Traffic Assistant",
    title: "Station Master & Traffic Assistant",
    hi: "स्टेशन मास्टर · ट्रैफिक असिस्टेंट",
    exam: "RRB NTPC · CBAT",
    status: PUBLIC_SERIES["station-master"].written,
    note: {
      live: "The Station Master battery, on the same exam-hall screen. The test series is open: sign in to see its tests.",
      soon: "The Station Master battery, on the same exam-hall screen. Test series coming soon.",
    },
    short: "Station Master and Traffic Assistant",
    icon: "signal",
    ask: "Namaste, mujhe Station Master CBAT test series ki jaankari chahiye.",
    page: PUBLIC_SERIES["station-master"].page,
    guide: "About this test",
  },
  {
    slug: "section-controller",
    name: "Section Controller",
    title: "Section Controller",
    hi: "सेक्शन कंट्रोलर",
    exam: "RRB · CBAT",
    status: PUBLIC_SERIES["section-controller"].written,
    note: {
      live: "The second-stage aptitude test for Section Controller. The test series is open: sign in to see its tests.",
      soon: "The second-stage aptitude test for Section Controller. Test series coming soon.",
    },
    short: "Section Controller",
    icon: "route",
    ask: "Namaste, mujhe Section Controller CBAT test series ki jaankari chahiye.",
    page: PUBLIC_SERIES["section-controller"].page,
    guide: "About this test",
  },
  {
    slug: "train-operator",
    name: "Metro Train Operator & Station Controller",
    title: "Metro Train Operator & Station Controller",
    hi: "मेट्रो ट्रेन ऑपरेटर · स्टेशन कंट्रोलर",
    exam: "Metro rail · psycho test",
    status: PUBLIC_SERIES["train-operator"].written,
    note: {
      live: "The psycho test of the metro rail recruitments. The test series is open: sign in to see its tests.",
      soon: "The psycho test of the metro rail recruitments. Test series coming soon.",
    },
    short: "Metro Train Operator",
    icon: "metro",
    ask: "Namaste, mujhe Metro Train Operator psycho test series ki jaankari chahiye.",
    page: PUBLIC_SERIES["train-operator"].page,
    guide: "About this test",
  },
];

/** The series as they stand: as written above, or as the panel says once it speaks for these pages. */
export function seriesNow(statuses: PublicStatuses | null | undefined): PublicSeries[] {
  return SERIES.map((s) => ({ ...s, status: statuses?.[s.slug] ?? s.status }));
}

export const FAQ = [
  {
    q: "Which railway exams have a psycho test (CBAT)?",
    a: "The Computer Based Aptitude Test is held for the posts where safety rests on the person: Assistant Loco Pilot (after CBT 2), Station Master and Traffic Assistant (RRB NTPC Graduate) and Section Controller. Each post has its own test battery designed by RDSO, and a T-Score of 42 in every test of the battery is needed to qualify. Metro rail recruitments for Train Operator and Station Controller hold a psycho test of their own. This portal runs the ALP series today; the other series are being added.",
  },
  {
    q: "What is the RRB ALP psycho test (CBAT)?",
    a: "After CBT 2, every Assistant Loco Pilot candidate sits the Computer Based Aptitude Test, conducted on the RDSO pattern. It has five test batteries: Memory, Following Directions, Depth Perception, Power of Observation and Perceptual Speed. A T-Score of 42 in every battery is compulsory, and the CBAT carries 30% weight in the final merit.",
  },
  {
    q: "Is the portal the same as the real exam screen?",
    a: "Yes. The test tabs, the Sections row, the Time Left clock, the candidate photo, Save and Submit, the break screen between tests and the instructions in Hindi and English follow the hall screen, so there is nothing new to get used to on exam day.",
  },
  {
    q: "What is a T-Score and why 42?",
    a: "T-Score compares your marks with everyone who took the same paper: 50 is the average. The railway needs at least 42 in each of the five tests. The portal scores every paper the same way and colours it red below 42, amber from 42 to 59 and green at 60 and above.",
  },
  {
    q: "How do I get a login?",
    a: LAUNCH.signup
      ? "Make your own free account on the Create account page with your name, mobile number and a password; the number becomes your login ID and one Full Mock is free at once. Kautilya Classes students get their login from the office. Packages are added online or by our team on WhatsApp."
      : "Accounts are issued by Kautilya Classes. Message our team on WhatsApp with your name and mobile number; the number becomes your login ID and you get your first password the same day. Kautilya Classes students get it from the office. Then add your photo and set your own password from My profile.",
  },
  {
    q: "Does it work on a mobile phone?",
    a: "The dashboard, results and practice papers work on any phone, tablet or laptop. For Full Mock Tests a laptop or desktop is recommended, because that is how the exam hall is.",
  },
  {
    q: "What does it cost?",
    a: "Choose a package: Sectional tests, Full Mock Tests, or both together (the Combo). Prices are on the packages page; admission and payment are through the Kautilya Classes team on WhatsApp. Kautilya Classes ALP students get their package from the institute.",
  },
];

/** Where a new visitor starts: their own account when sign-up is open, else the team on WhatsApp. */
const START = LAUNCH.signup ? { href: "/signup?next=/mocks", label: "Start with a free Full Mock" } : { href: "/login", label: "Student Login" };

const TRICOLOUR = "linear-gradient(90deg,#ff9933 33.3%,#ffffff 33.3% 66.6%,#138808 66.6%)";

export function LandingPage({ packages = [], statuses = null }: { packages?: Package[]; statuses?: PublicStatuses | null }) {
  const series = seriesNow(statuses);
  const live = series.filter((s) => s.status === "live");
  const soon = series.filter((s) => s.status === "soon");
  // While every series stands as this page was written, its own sentences are kept word for word.
  const asWritten = series.every((s, i) => s.status === SERIES[i].status);
  const cbt2Open = statuses?.["alp-cbt-2"] === "live";
  const soonColumns = ["", "", "sm:grid-cols-2", "sm:grid-cols-3", "sm:grid-cols-2 lg:grid-cols-4"][Math.min(soon.length, 4)];
  const steps: [string, string, string][] = [
    LAUNCH.signup
      ? ["Create your free account", "Your name, mobile number and a password: the number becomes your login ID, and one Full Mock is free at once. Kautilya Classes students get their login from the office.", "नाम, मोबाइल नंबर और पासवर्ड से अपना फ्री अकाउंट बनाएँ।"]
      : ["Message our team on WhatsApp", "Send your name and mobile number. The team sets up your login and package the same day. Kautilya Classes students get theirs from the office.", "WhatsApp पर नाम और मोबाइल नंबर भेजें।"],
    ["Sign in and set up", "Open kautilyaonline.com, sign in with your mobile number, upload your photo and set your own password.", "साइन इन करें, फोटो लगाएँ, पासवर्ड बदलें।"],
    ["Follow Today's plan", "Open the paper the dashboard points to, every day, until all five tests are green.", "रोज़ आज का प्लान खोलें।"],
  ];

  return (
    <div className={`${brand.variable} bg-white font-brand text-slate-900`}>
      <PublicHeader />

      {/* Hero */}
      <section className="kc-hero relative isolate overflow-hidden text-white">
        <div className="kc-grid pointer-events-none absolute inset-0 -z-10" aria-hidden="true" />
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-5 pb-24 pt-12 md:grid-cols-[1.05fr_1fr] md:pb-32 md:pt-20">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.06] px-3.5 py-1.5 text-[12px] font-bold uppercase tracking-[0.16em] text-brand-gold">
              <span className="h-1.5 w-1.5 rounded-full bg-brand-saffron" aria-hidden="true" />
              Railway CBAT · As per RDSO pattern
            </p>
            <h1 className="mt-5 text-balance text-[34px] font-extrabold leading-[1.08] tracking-tight sm:text-[46px] md:text-[52px]">
              Railway Psycho Test (CBAT) practice, <span className="bg-gradient-to-r from-[#ffe0ad] via-brand-gold to-brand-saffron bg-clip-text text-transparent">exactly like the exam hall</span>
            </h1>
            <p className="mt-4 text-[18px] leading-relaxed text-slate-200" lang="hi">
              रेलवे साइको टेस्ट (CBAT) की तैयारी, असली परीक्षा जैसी स्क्रीन पर
            </p>
            <p className="mt-3 max-w-xl text-[15.5px] leading-relaxed text-slate-300">
              {asWritten
                ? "One portal for every railway exam with a Computer Based Aptitude Test. The Assistant Loco Pilot series is live; Station Master, Traffic Assistant and Section Controller are next."
                : `One portal for every railway exam with a Computer Based Aptitude Test.${live.length > 0 ? ` Open now: ${live.map((x) => x.short).join("; ")}.` : ""}${soon.length > 0 ? ` Coming next: ${soon.map((x) => x.short).join("; ")}.` : ""}`}
            </p>
            <ul className="mt-6 grid gap-2.5 text-[15px] text-slate-100 sm:grid-cols-2">
              {["All 5 tests of the ALP CBAT, in the hall's order", "Full Mock Tests with the real timing and breaks", "Instant result with the T-Score the railway uses", "Instructions in Hindi and English"].map((line) => (
                <li key={line} className="flex gap-2.5">
                  <Tick dark /> {line}
                </li>
              ))}
            </ul>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link href={START.href} className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-b from-brand-gold to-brand-flame px-6 py-3.5 text-[15px] font-extrabold text-brand-ink shadow-glow transition hover:brightness-105 active:translate-y-px">
                {START.label} <Icon name="arrow" className="h-4 w-4" strokeWidth={2.4} />
              </Link>
              {LAUNCH.signup ? (
                <SignedInSwap
                  signedIn={
                    <Link href="/dashboard" className="rounded-xl border border-white/25 bg-white/[0.06] px-6 py-3.5 text-[15px] font-bold text-white transition hover:bg-white/15">
                      My Dashboard
                    </Link>
                  }
                  visitor={
                    <Link href="/login" className="rounded-xl border border-white/25 bg-white/[0.06] px-6 py-3.5 text-[15px] font-bold text-white transition hover:bg-white/15">
                      Student Login
                    </Link>
                  }
                />
              ) : (
                <a href={CONTACT.whatsapp} className="rounded-xl border border-white/25 bg-white/[0.06] px-6 py-3.5 text-[15px] font-bold text-white transition hover:bg-white/15">
                  New student? Message us on WhatsApp
                </a>
              )}
            </div>
            <p className="mt-5 text-[13px] text-slate-300/90">
              Packages from {packages.length ? rupees(Math.min(...packages.map((p) => p.priceInr))) : "₹399"} · New papers every week · {LAUNCH.signup ? "One Full Mock free with every account" : "Admission on WhatsApp"}
            </p>
          </div>

          <div className="relative motion-safe:animate-rise">
            <div className="absolute -inset-8 -z-10 rounded-[40px] bg-brand-royal/40 blur-3xl" aria-hidden="true" />
            <div className="rounded-2xl bg-white/10 p-1.5 shadow-[0_30px_80px_rgba(2,8,30,0.6)] ring-1 ring-white/20">
              <div className="flex items-center gap-1.5 px-2.5 pb-2 pt-1.5" aria-hidden="true">
                <span className="h-2.5 w-2.5 rounded-full bg-[#ff5f57]" />
                <span className="h-2.5 w-2.5 rounded-full bg-[#febc2e]" />
                <span className="h-2.5 w-2.5 rounded-full bg-[#28c840]" />
                <span className="ml-2 truncate text-[11px] font-semibold text-white/60">The exam screen on this portal</span>
              </div>
              <Image src={exam} alt="The portal's exam screen for the Memory Test, laid out like the RRB CBAT hall screen" priority className="rounded-xl" sizes="(min-width: 768px) 560px, 100vw" />
            </div>
            <div className="absolute -left-5 bottom-8 hidden rounded-2xl bg-white px-4 py-3 text-brand-ink shadow-lift ring-1 ring-slate-900/5 motion-safe:animate-float sm:block">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">To qualify</div>
              <div className="text-[22px] font-extrabold leading-tight text-brand-navy">T-Score 42</div>
              <div className="text-[11.5px] text-slate-600">in every test of the battery</div>
            </div>
            <div className="absolute -right-4 -top-5 hidden items-center gap-2 rounded-2xl bg-white px-3.5 py-2.5 text-brand-ink shadow-lift ring-1 ring-slate-900/5 sm:flex">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700">
                <Icon name="languages" className="h-[18px] w-[18px]" />
              </span>
              <span className="text-[12.5px] font-bold leading-tight">
                हिंदी + English
                <span className="block text-[11px] font-medium text-slate-500">on every screen</span>
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* What it is, in five facts: lifted over the edge of the dark band */}
      <section className="relative z-10 mx-auto -mt-12 max-w-6xl px-5">
        <ul className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl bg-brand-line shadow-lift ring-1 ring-slate-900/5 sm:grid-cols-5">
          {(
            [
              ["shield", "RDSO pattern", "the hall's own screen"],
              ["clock", "Full Mock", "real timing and breaks"],
              ["chart", "T-Score", "scored like the railway"],
              ["languages", "Hindi + English", "on every screen"],
              ["devices", "Phone & laptop", "works on both"],
            ] as [IconName, string, string][]
          ).map(([icon, big, small]) => (
            <li key={big} className="flex flex-col items-center gap-1.5 bg-white px-3 py-5 text-center last:col-span-2 sm:py-6 sm:last:col-span-1">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-mist text-brand-navy">
                <Icon name={icon} />
              </span>
              <span>
                <span className="block text-[15.5px] font-extrabold text-brand-navy">{big}</span>
                <span className="block text-[12.5px] text-slate-600">{small}</span>
              </span>
            </li>
          ))}
        </ul>
      </section>

      {/* The offer every page makes */}
      <section className="mx-auto max-w-6xl px-5 pt-10">
        <FreeMockCta />
      </section>

      {/* The exams */}
      <section id="test-series" className="mx-auto max-w-6xl scroll-mt-24 px-5 py-16 md:py-20">
        <span id="exams" className="block scroll-mt-24" aria-hidden="true" />
        <SectionHead eyebrow="Exams · परीक्षाएँ" title="One portal for every railway psycho test" sub="Wherever the railway holds a Computer Based Aptitude Test, this is where it is practised. Pick your exam: each series has its own papers and Full Mock Tests, and a student sees only the series on their account." />
        {/* One open series beside those on their way, as the page was drawn; with more open, the open ones in a row of their own. */}
        <div className={`mt-10 grid gap-5 ${live.length === 1 && soon.length > 0 ? "lg:grid-cols-[1.15fr_2fr]" : ""}`}>
          {live.length === 1 ? <OpenSeriesCard s={live[0]} /> : live.length > 1 && <div className="grid gap-5 md:grid-cols-2">{live.map((s) => <OpenSeriesCard key={s.slug} s={s} />)}</div>}
          {soon.length > 0 && (
          <div className={`grid gap-5 ${soonColumns}`}>
            {soon.map((s) => (
              <div key={s.slug} className="flex flex-col rounded-3xl bg-brand-mist p-6 ring-1 ring-brand-line">
                <div className="flex items-center justify-between gap-2">
                  <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white text-brand-navy shadow-soft">
                    <Icon name={s.icon} />
                  </span>
                  <span className="rounded-full bg-white px-2.5 py-1 text-[10.5px] font-bold uppercase tracking-wider text-slate-600 ring-1 ring-brand-line">Coming soon</span>
                </div>
                <h3 className="mt-4 text-[17px] font-extrabold leading-snug text-slate-900">
                  <Link href={s.page} className="hover:text-brand-navy">
                    {s.name}
                  </Link>
                </h3>
                <p className="mt-1 text-[13px] text-slate-500" lang="hi">
                  {s.hi}
                </p>
                <p className="mt-0.5 text-[12px] font-semibold uppercase tracking-wide text-brand-royal">{s.exam}</p>
                <p className="mt-3 flex-1 text-[13.5px] leading-relaxed text-slate-700">{s.note.soon}</p>
                <Link href={s.page} className="mt-3 inline-flex items-center gap-1 text-[12.5px] font-bold text-brand-navy underline-offset-2 hover:underline">
                  About this test <Icon name="arrow" className="h-3.5 w-3.5" strokeWidth={2.4} />
                </Link>
                <a href={`${CONTACT.whatsapp}?text=${encodeURIComponent(s.ask)}`} className="mt-5 inline-flex items-center justify-center rounded-xl bg-white px-3.5 py-2.5 text-[13.5px] font-bold text-brand-navy ring-1 ring-brand-line transition hover:ring-brand-navy/40">
                  Tell me when it opens
                </a>
              </div>
            ))}
          </div>
          )}
        </div>

        {/* The written stage on the same portal: on its way, or open once the panel says so. */}
        <div className="mt-5 flex flex-wrap items-center gap-5 rounded-3xl bg-white p-6 shadow-soft ring-1 ring-brand-line sm:p-7">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-amber-100 text-amber-700">
            <Icon name="book" className="h-6 w-6" />
          </span>
          <div className="min-w-0 grow basis-[260px]">
            <p className="flex flex-wrap items-center gap-2">
              <Link href="/rrb-alp-cbt-2-mock-test" className="text-[18px] font-extrabold text-slate-900 hover:text-brand-navy">
                ALP CBT 2 practice sessions
              </Link>
              {cbt2Open ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10.5px] font-bold uppercase tracking-wider text-emerald-700 ring-1 ring-emerald-600/20">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden="true" /> Available now
                </span>
              ) : (
                <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-[10.5px] font-bold uppercase tracking-wider text-amber-700 ring-1 ring-amber-600/20">Coming soon</span>
              )}
            </p>
            <p className="mt-1 text-[14.5px] leading-relaxed text-slate-700">
              {cbt2Open
                ? "Timed practice for the second-stage CBT is open on this portal, so the written exam and the psycho test are prepared in one place, on one login."
                : "Timed practice for the second-stage CBT is coming to this portal, so the written exam and the psycho test are prepared in one place, on one login."}
            </p>
            <p className="text-[13px] text-slate-500" lang="hi">
              {cbt2Open ? "ALP CBT 2 के प्रैक्टिस सेशन अब खुले हैं: लिखित परीक्षा और साइको टेस्ट की तैयारी एक ही जगह।" : "ALP CBT 2 के प्रैक्टिस सेशन जल्द: लिखित परीक्षा और साइको टेस्ट की तैयारी एक ही जगह।"}
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <Link href="/rrb-alp-cbt-2-mock-test" className="rounded-xl border border-brand-line px-4 py-2.5 text-[14px] font-bold text-brand-navy transition hover:bg-brand-mist">
              About ALP CBT 2
            </Link>
            {cbt2Open ? (
              <Link href={LAUNCH.signup ? "/signup?next=/cbt" : "/login?next=/cbt"} className="rounded-xl bg-brand-navy px-4 py-2.5 text-[14px] font-bold text-white transition hover:bg-brand-deep">
                {LAUNCH.signup ? "Create a free account" : "Student Login"}
              </Link>
            ) : (
              <a href={`${CONTACT.whatsapp}?text=${encodeURIComponent("Namaste, mujhe ALP CBT 2 practice sessions ki jaankari chahiye.")}`} className="rounded-xl border border-brand-line px-4 py-2.5 text-[14px] font-bold text-brand-navy transition hover:bg-brand-mist">
                Tell me when it opens
              </a>
            )}
          </div>
        </div>
      </section>

      {/* Five tests */}
      <section id="tests" className="scroll-mt-24 bg-brand-mist">
        <div className="mx-auto max-w-6xl px-5 py-16 md:py-20">
          <SectionHead eyebrow="RRB ALP · The 5 tests · पाँच टेस्ट" title="Every test of the RRB ALP CBAT, in the same order" />
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {TESTS.map((t) => (
              <Link key={t.n} href={`/psycho-test/${t.slug}`} className="group relative flex flex-col overflow-hidden rounded-2xl bg-white p-5 shadow-soft ring-1 ring-brand-line transition duration-200 hover:-translate-y-1 hover:shadow-lift hover:ring-brand-navy/25">
                <span className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-brand-saffron to-brand-flame" aria-hidden="true" />
                <div className="flex items-center justify-between">
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-mist text-brand-navy transition group-hover:bg-brand-navy group-hover:text-white">
                    <Icon name={t.icon} />
                  </span>
                  <span className="text-[26px] font-extrabold tabular-nums text-brand-line transition group-hover:text-brand-saffron">0{t.n}</span>
                </div>
                <h3 className="mt-4 text-[16.5px] font-extrabold leading-tight text-slate-900">{t.en}</h3>
                <p className="text-[13px] text-slate-500" lang="hi">
                  {t.hi}
                </p>
                <p className="mt-2 flex-1 text-[13.5px] leading-relaxed text-slate-700">{t.what}</p>
                <p className="mt-3 inline-flex items-center gap-1 text-[12.5px] font-bold text-brand-navy">
                  Pattern, tips & sample <Icon name="arrow" className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" strokeWidth={2.4} />
                </p>
              </Link>
            ))}
          </div>
          <p className="mt-7 rounded-xl bg-white px-4 py-3 text-[14.5px] text-slate-700 ring-1 ring-brand-line">
            Pass needs <b>T-Score 42</b> in each test. The CBAT carries <b>30%</b> of the final ALP merit; CBT 2 carries 70%.
          </p>
        </div>
      </section>

      {/* Features with screenshots */}
      <section id="features" className="mx-auto max-w-6xl scroll-mt-24 px-5 py-16 md:py-20">
        <SectionHead eyebrow="What you get · क्या मिलेगा" title="Built like an exam, coached like a class" />
        <div className="mt-12 space-y-16 md:space-y-24">
          <Feature
            img={plan}
            alt="Dashboard with Today's plan: the weakest test first, next goal, and the paper to open"
            title="The dashboard tells you what to do today"
            hi="आज का प्लान: सबसे कमज़ोर टेस्ट सबसे ऊपर"
            points={["Today's plan sorts your five tests weakest first and names the paper to open.", "Next goal in plain words: “+24 more to T-Score 42 (pass)”.", "Each test tile shows your best T-Score and the last three days."]}
          />
          <Feature
            img={mocks}
            alt="Full Mock Tests page with Open now, Upcoming and Completed groups"
            title="Full Mock Tests: a rehearsal of exam day"
            hi="पाँचों टेस्ट एक बार में, असली क्रम और समय के साथ"
            points={["All five tests in one sitting with the real timing and break screens.", "Mocks open on a schedule; a scorecard out of 30 says qualified or not.", "A leaderboard across the batch for every mock."]}
            flip
          />
          <Feature
            img={result}
            alt="Result page showing T-Score, score tiles and accuracy by question type"
            title="Instant result, and where the marks went"
            hi="सबमिट करते ही रिज़ल्ट, रेलवे वाला T-Score"
            points={["T-Score with a meter, scored the way the railway does.", "Accuracy by question type, weakest first; review every question.", "Download the scorecard as an image or share it on WhatsApp."]}
          />
        </div>
      </section>

      {/* T-score */}
      <section className="kc-hero relative isolate overflow-hidden text-white">
        <div className="kc-grid pointer-events-none absolute inset-0 -z-10" aria-hidden="true" />
        <div className="mx-auto max-w-6xl px-5 py-16 md:py-20">
          <SectionHead light eyebrow="T-Score · the one number that matters" title="The portal scores you the way the railway does" />

          {/* The scale: the pass mark at 42, the average at 50, the portal's target at 60. */}
          <div className="mt-10 rounded-2xl bg-white/[0.06] p-5 ring-1 ring-white/15 sm:p-7" role="img" aria-label="T-Score scale: below 42 not qualified, 42 to 59 passed, 60 and above the target; 50 is the average.">
            <div className="relative h-3 overflow-hidden rounded-full">
              <div className="absolute inset-y-0 left-0 w-[36.67%] bg-gradient-to-r from-rose-500 to-rose-400" />
              <div className="absolute inset-y-0 left-[36.67%] w-[30%] bg-gradient-to-r from-amber-400 to-amber-300" />
              <div className="absolute inset-y-0 left-[66.67%] right-0 bg-gradient-to-r from-emerald-400 to-emerald-300" />
            </div>
            <div className="relative mt-2 h-10 text-[12px] font-semibold text-slate-300">
              <span className="absolute left-0">lower</span>
              <span className="absolute left-[36.67%] -translate-x-1/2 text-center text-white">
                <b className="block text-[15px]">42</b>pass
              </span>
              <span className="absolute left-[50%] -translate-x-1/2 text-center">
                <b className="block text-[15px] text-white">50</b>average
              </span>
              <span className="absolute left-[66.67%] -translate-x-1/2 text-center text-white">
                <b className="block text-[15px]">60</b>target
              </span>
              <span className="absolute right-0">higher</span>
            </div>
          </div>

          <div className="mt-5 grid gap-4 md:grid-cols-3">
            {(
              [
                ["Below 42", "Not qualified", "text-rose-300", "bg-rose-400", "Shown in red. Today's plan puts this test first. लाल = अभी पास नहीं।"],
                ["42 to 59", "Passed", "text-amber-300", "bg-amber-300", "Cleared the railway cut-off. 50 is the average student. पीला = पास।"],
                ["60 and above", "Our target", "text-emerald-300", "bg-emerald-300", "A safe margin on exam day and a strong 30% in the final merit. हरा = लक्ष्य पूरा।"],
              ] as const
            ).map(([range, label, tone, dot, text]) => (
              <div key={range} className="rounded-2xl bg-white/[0.06] p-6 ring-1 ring-white/15">
                <div className={`flex items-center gap-2 text-[12.5px] font-bold uppercase tracking-wider ${tone}`}>
                  <span className={`h-2 w-2 rounded-full ${dot}`} aria-hidden="true" /> {label}
                </div>
                <div className={`mt-1.5 text-[34px] font-extrabold leading-tight ${tone}`}>{range}</div>
                <p className="mt-2 text-[14.5px] leading-relaxed text-slate-200">{text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="scroll-mt-24 bg-brand-mist">
        <div className="mx-auto max-w-6xl px-5 py-16 md:py-20">
          <SectionHead eyebrow="Packages & prices · पैकेज और कीमत" title="Pick a package. Admission on WhatsApp." sub={LAUNCH.signup ? "Kautilya Classes students get their package from the institute. New students: create a free account, then message our team for a package; it is added the same day." : "Kautilya Classes students get their package from the institute. New students: message our team, and your login and package are set up the same day."} />
          <div className="mt-10 grid gap-5 md:grid-cols-2 lg:grid-cols-4">
            <div className="flex flex-col rounded-3xl bg-gradient-to-b from-emerald-50 to-white p-6 ring-1 ring-emerald-600/25">
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-600 text-white">
                <Icon name="phone" />
              </span>
              <p className="mt-4 text-[11.5px] font-bold uppercase tracking-[0.18em] text-emerald-700">New student?</p>
              <h3 className="mt-1 text-[20px] font-extrabold text-slate-900">Join on WhatsApp</h3>
              <p className="mt-3 flex-1 text-[14px] leading-relaxed text-slate-700">Send your name and mobile number. Our team sets up your login and the package you choose, the same day.</p>
              <p className="mt-1 text-[12.5px] text-slate-500" lang="hi">
                नाम और मोबाइल नंबर भेजें, टीम उसी दिन लॉगिन और पैकेज चालू कर देगी।
              </p>
              <a href={CONTACT.whatsapp} className="mt-5 rounded-xl bg-emerald-600 px-4 py-3 text-center text-[14px] font-bold text-white transition hover:bg-emerald-700">
                Message our team
              </a>
            </div>
            {packages.map((p) => {
              const best = p.kind === "combo";
              return (
                <div key={p.id} className={`relative flex flex-col rounded-3xl bg-white p-6 ${best ? "shadow-lift ring-2 ring-brand-navy" : "shadow-soft ring-1 ring-brand-line"}`}>
                  {best && <span className="absolute -top-3 left-6 rounded-full bg-gradient-to-b from-brand-gold to-brand-flame px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-brand-ink shadow-glow">Best value</span>}
                  <p className="text-[11.5px] font-bold uppercase tracking-[0.18em] text-brand-royal">{KIND_LABEL[p.kind]}</p>
                  <h3 className="mt-1 text-[20px] font-extrabold leading-tight text-slate-900">{p.name}</h3>
                  <div className="mt-4 flex items-baseline gap-2">
                    <span className="text-[36px] font-extrabold leading-none tracking-tight text-brand-navy">{rupees(p.priceInr)}</span>
                    {p.mrpInr && p.mrpInr > p.priceInr && <span className="text-[15px] text-slate-400 line-through">{rupees(p.mrpInr)}</span>}
                  </div>
                  <p className="mt-1 text-[12.5px] font-semibold text-slate-500">{p.validTill ? `Valid ${validityText(p)}` : p.validityDays ? `${p.validityDays} days` : "No expiry"}</p>
                  <p className="mt-3 flex-1 text-[14px] leading-relaxed text-slate-700">{p.description}</p>
                  <Link href="/packages" className={`mt-5 rounded-xl px-4 py-3 text-center text-[14px] font-bold transition ${best ? "bg-brand-navy text-white hover:bg-brand-deep" : "border border-brand-line text-brand-navy hover:bg-brand-mist"}`}>
                    See details
                  </Link>
                </div>
              );
            })}
            {packages.length === 0 && <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-6 text-[13.5px] text-slate-500 md:col-span-1 lg:col-span-3">Package prices are set in the admin panel (Packages) and appear here.</div>}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section id="how" className="mx-auto max-w-6xl scroll-mt-24 px-5 py-16 md:py-20">
        <SectionHead eyebrow="How to start · कैसे शुरू करें" title="Three steps and the first test is running" />
        <ol className="mt-10 grid gap-5 md:grid-cols-3">
          {steps.map(([t, d, h], i) => (
            <li key={t} className="relative rounded-3xl bg-white p-7 shadow-soft ring-1 ring-brand-line">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-b from-brand-gold to-brand-flame text-[20px] font-extrabold text-brand-ink shadow-glow">{i + 1}</span>
              <h3 className="mt-5 text-[18.5px] font-extrabold text-slate-900">{t}</h3>
              <p className="mt-2 text-[14.5px] leading-relaxed text-slate-700">{d}</p>
              <p className="mt-2 text-[13px] text-slate-500" lang="hi">
                {h}
              </p>
            </li>
          ))}
        </ol>
      </section>

      {/* FAQ */}
      <section id="faq" className="scroll-mt-24 bg-brand-mist">
        <div className="mx-auto max-w-3xl px-5 py-16 md:py-20">
          <SectionHead center eyebrow="FAQ · अक्सर पूछे जाने वाले सवाल" title="Questions students ask" />
          <div className="mt-8 space-y-3">
            {FAQ.map((f) => (
              <details key={f.q} className="kc-plain group rounded-2xl bg-white shadow-soft ring-1 ring-brand-line open:ring-brand-navy/25">
                <summary className="flex cursor-pointer items-center justify-between gap-4 px-5 py-4 text-[16px] font-bold text-slate-900">
                  {f.q}
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-mist text-brand-navy transition group-open:rotate-90 group-open:bg-brand-navy group-open:text-white">
                    <Icon name="chevron" className="h-4 w-4" strokeWidth={2.4} />
                  </span>
                </summary>
                <p className="px-5 pb-5 text-[15px] leading-relaxed text-slate-700">{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="mx-auto max-w-6xl px-5 py-16 md:py-20">
        <div className="kc-hero relative isolate overflow-hidden rounded-[28px] px-6 py-14 text-center text-white shadow-lift md:px-12">
          <div className="kc-grid pointer-events-none absolute inset-0 -z-10" aria-hidden="true" />
          <h2 className="text-[30px] font-extrabold tracking-tight sm:text-[40px]">Start today. Be ready for the hall.</h2>
          <p className="mt-3 text-[17px] text-slate-200" lang="hi">
            आज ही शुरू करें। परीक्षा हॉल के लिए तैयार रहें।
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link href={START.href} className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-b from-brand-gold to-brand-flame px-6 py-3.5 text-[15px] font-extrabold text-brand-ink shadow-glow transition hover:brightness-105">
              {START.label} <Icon name="arrow" className="h-4 w-4" strokeWidth={2.4} />
            </Link>
            {LAUNCH.signup && (
              <SignedInSwap
                signedIn={
                  <Link href="/dashboard" className="rounded-xl border border-white/25 bg-white/[0.06] px-6 py-3.5 text-[15px] font-bold text-white transition hover:bg-white/15">
                    My Dashboard
                  </Link>
                }
                visitor={
                  <Link href="/login" className="rounded-xl border border-white/25 bg-white/[0.06] px-6 py-3.5 text-[15px] font-bold text-white transition hover:bg-white/15">
                    Student Login
                  </Link>
                }
              />
            )}
            <a href={CONTACT.whatsapp} className="rounded-xl border border-white/25 bg-white/[0.06] px-6 py-3.5 text-[15px] font-bold text-white transition hover:bg-white/15">
              Ask on WhatsApp
            </a>
          </div>
        </div>
      </section>

      <PublicFooter />
    </div>
  );
}

const NAV: [string, string][] = [
  ["Exams", "/#exams"],
  ["ALP psycho test", "/rrb-alp-psycho-test"],
  ["Question types", "/psycho-test"],
  ["Prices", "/packages"],
  ["Articles", "/blog"],
  ["FAQ", "/#faq"],
];

/** A series that is open: the wide card with its guide and the packages. */
function OpenSeriesCard({ s }: { s: PublicSeries }) {
  return (
    <div className="rounded-3xl bg-gradient-to-br from-brand-saffron via-brand-royal to-brand-navy p-[1.5px] shadow-lift">
      <div className="flex h-full flex-col rounded-[22px] bg-white p-7">
        <div className="flex items-center justify-between gap-3">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-navy text-white">
            <Icon name={s.icon} className="h-6 w-6" />
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-[11.5px] font-bold uppercase tracking-wider text-emerald-700 ring-1 ring-emerald-600/20">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden="true" /> Available now
          </span>
        </div>
        <h3 className="mt-5 text-[24px] font-extrabold leading-tight text-slate-900">
          <Link href={s.page} className="hover:text-brand-navy">
            {s.title}
          </Link>
        </h3>
        <p className="mt-1 text-[14px] text-slate-500" lang="hi">
          {s.hi} · {s.exam}
        </p>
        <p className="mt-3 flex-1 text-[15px] leading-relaxed text-slate-700">{s.note.live}</p>
        <div className="mt-6 flex flex-wrap gap-2.5">
          <Link href={s.page} className="inline-flex items-center gap-1.5 rounded-xl bg-brand-navy px-4 py-2.5 text-[14px] font-bold text-white transition hover:bg-brand-deep">
            {s.guide} <Icon name="arrow" className="h-4 w-4" strokeWidth={2.2} />
          </Link>
          <Link href="/packages" className="rounded-xl border border-brand-line px-4 py-2.5 text-[14px] font-bold text-brand-navy transition hover:bg-brand-mist">
            Packages & prices
          </Link>
        </div>
      </div>
    </div>
  );
}

export function PublicHeader() {
  return (
    <header className={`${brand.variable} sticky top-0 z-30 border-b border-brand-line/80 bg-white/90 font-brand backdrop-blur-md`}>
      <div className="mx-auto flex max-w-6xl items-center gap-2 px-4 py-2.5 sm:gap-3 sm:px-5">
        <Link href="/" className="flex min-w-0 items-center gap-2.5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/kautilya-logo.png" alt="Kautilya Classes" width={44} height={40} className="h-10 w-auto shrink-0" draggable={false} />
          <span className="min-w-0 leading-none">
            <span className="block truncate text-[15px] font-extrabold tracking-tight text-brand-navy">KAUTILYA CLASSES</span>
            <span className="mt-1 block truncate text-[8.5px] font-bold tracking-[0.08em] text-[#c8102e] sm:tracking-[0.2em]">RAILWAY PSYCHO TEST PORTAL</span>
          </span>
        </Link>

        <nav className="ml-6 hidden items-center gap-0.5 text-[14px] font-semibold text-slate-700 lg:flex" aria-label="Main">
          {NAV.map(([label, href]) => (
            <Link key={href} href={href} className="rounded-lg px-3 py-2 transition hover:bg-brand-mist hover:text-brand-navy">
              {label}
            </Link>
          ))}
        </nav>

        <div className="ml-auto flex shrink-0 items-center gap-2">
          {/* Someone signed in is reading the public site: their way back is the dashboard, not the login. */}
          <SignedInSwap
            signedIn={
              <Link href="/dashboard" className="whitespace-nowrap rounded-xl bg-brand-navy px-3.5 py-2 text-[13.5px] font-bold text-white shadow-soft transition hover:bg-brand-deep sm:px-4 sm:text-[14px]">
                My Dashboard
              </Link>
            }
            visitor={
              <>
                <Link href="/login" className="hidden rounded-xl border border-brand-line px-4 py-2 text-[14px] font-bold text-brand-navy transition hover:bg-brand-mist sm:block">
                  Student Login
                </Link>
                <Link href={START.href} className="whitespace-nowrap rounded-xl bg-brand-navy px-3.5 py-2 text-[13.5px] font-bold text-white shadow-soft transition hover:bg-brand-deep sm:px-4 sm:text-[14px]">
                  {LAUNCH.signup ? (
                    <>
                      Free Mock<span className="hidden sm:inline"> Test</span>
                    </>
                  ) : (
                    "Student Login"
                  )}
                </Link>
              </>
            }
          />

          {/* The menu on a phone or tablet: a native <details>, so it opens without a line of script. */}
          <details className="kc-plain group relative lg:hidden">
            <summary className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border border-brand-line text-brand-navy transition hover:bg-brand-mist group-open:bg-brand-navy group-open:text-white" aria-label="Menu">
              <Icon name="menu" />
            </summary>
            <nav className="absolute right-0 top-[calc(100%+12px)] w-[min(86vw,320px)] rounded-2xl bg-white p-2 shadow-lift ring-1 ring-slate-900/10" aria-label="Menu">
              {NAV.map(([label, href]) => (
                <Link key={href} href={href} className="flex items-center justify-between rounded-xl px-4 py-3 text-[15.5px] font-semibold text-slate-800 hover:bg-brand-mist">
                  {label} <Icon name="chevron" className="h-4 w-4 text-slate-400" />
                </Link>
              ))}
              <div className="mt-1 grid gap-2 border-t border-brand-line p-2 pt-3">
                <SignedInSwap
                  signedIn={
                    <Link href="/dashboard" className="rounded-xl bg-brand-navy px-4 py-3 text-center text-[15px] font-bold text-white">
                      My Dashboard
                    </Link>
                  }
                  visitor={
                    <>
                      <Link href="/login" className="rounded-xl border border-brand-line px-4 py-3 text-center text-[15px] font-bold text-brand-navy">
                        Student Login
                      </Link>
                      {LAUNCH.signup && (
                        <Link href="/signup" className="rounded-xl bg-brand-navy px-4 py-3 text-center text-[15px] font-bold text-white">
                          Create a free account
                        </Link>
                      )}
                    </>
                  }
                />
              </div>
            </nav>
          </details>
        </div>
      </div>
      <div className="h-[3px]" style={{ background: TRICOLOUR }} aria-hidden="true" />
    </header>
  );
}

export function PublicFooter() {
  return (
    <footer className={`${brand.variable} bg-brand-ink pb-16 font-brand text-slate-300 md:pb-0`}>
      <WhatsAppButton />
      <div className="h-[3px]" style={{ background: TRICOLOUR }} aria-hidden="true" />
      <div className="mx-auto grid max-w-6xl gap-10 px-5 py-14 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1.2fr_1fr]">
        <div>
          <div className="flex items-center gap-2.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/kautilya-logo.png" alt="" width={44} height={40} loading="lazy" className="h-10 w-auto rounded-lg bg-white p-1" draggable={false} />
            <span className="text-[16px] font-extrabold tracking-tight text-white">KAUTILYA CLASSES</span>
          </div>
          <p className="mt-4 max-w-sm text-[14px] leading-relaxed text-slate-400">Railway Psycho Test Portal, as per RDSO pattern. Practice for the RRB ALP CBAT today; Station Master, Traffic Assistant, Section Controller and metro Train Operator series are coming.</p>
          <ul className="mt-5 space-y-2 text-[14px]">
            <li className="flex items-center gap-2.5">
              <Icon name="phone" className="h-4 w-4 text-brand-gold" />
              <a href={CONTACT.whatsapp} className="font-semibold text-white hover:underline">
                {CONTACT.phone}
              </a>
              <span className="text-slate-500">WhatsApp</span>
            </li>
            <li className="flex items-center gap-2.5">
              <Icon name="pin" className="h-4 w-4 text-brand-gold" /> {CONTACT.address}
            </li>
          </ul>
        </div>

        <FooterList title="Exams">
          <FooterLink href="/rrb-alp-psycho-test">RRB ALP psycho test guide</FooterLink>
          <FooterLink href="/psycho-test">All ALP question types</FooterLink>
          <FooterLink href="/rrb-alp-cbt-2-mock-test">RRB ALP CBT-2</FooterLink>
          <FooterLink href="/rrb-station-master-psycho-test">Station Master psycho test</FooterLink>
          <FooterLink href="/rrb-section-controller-psycho-test">Section Controller psycho test</FooterLink>
          <FooterLink href="/metro-psycho-test">Metro psycho test</FooterLink>
          <FooterLink href="/packages">Packages & prices</FooterLink>
        </FooterList>

        <FooterList title="The five ALP tests">
          {TESTS.map((t) => (
            <FooterLink key={t.slug} href={`/psycho-test/${t.slug}`}>
              Test {t.n} · {t.en}
            </FooterLink>
          ))}
        </FooterList>

        <FooterList title="Portal">
          <FooterLink href="/login">Student Login</FooterLink>
          {LAUNCH.signup && <FooterLink href="/signup">Create a free account</FooterLink>}
          <FooterLink href="/blog">Articles & guides</FooterLink>
          <FooterLink href="/#faq">FAQ</FooterLink>
          <FooterLink href="/terms">Terms of Use</FooterLink>
          <FooterLink href="/privacy">Privacy Policy</FooterLink>
          <FooterLink href="/refund-policy">Refund Policy</FooterLink>
        </FooterList>
      </div>
      <div className="border-t border-white/10">
        <p className="mx-auto max-w-6xl px-5 py-5 text-[12.5px] leading-relaxed text-slate-400">
          © {new Date().getFullYear()} Kautilya Classes · kautilyaonline.com. Not affiliated with the Railway Recruitment Boards or RDSO; the test pattern is followed for practice.
        </p>
      </div>
    </footer>
  );
}

function FooterList({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="text-[12px] font-bold uppercase tracking-[0.16em] text-brand-gold">{title}</div>
      <ul className="mt-4 space-y-2.5 text-[14px]">{children}</ul>
    </div>
  );
}

function FooterLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <li>
      <Link href={href} className="text-slate-300 transition hover:text-white hover:underline">
        {children}
      </Link>
    </li>
  );
}

/** A section's opening: a small label, the heading, and a line under it when it needs one. */
function SectionHead({ eyebrow, title, sub, light = false, center = false }: { eyebrow: string; title: string; sub?: string; light?: boolean; center?: boolean }) {
  return (
    <div className={center ? "text-center" : ""}>
      <p className={`inline-flex items-center gap-2 text-[12px] font-bold uppercase tracking-[0.2em] ${light ? "text-brand-gold" : "text-[#c8102e]"}`}>
        <span className={`h-[2px] w-6 rounded-full ${light ? "bg-brand-gold" : "bg-[#c8102e]"}`} aria-hidden="true" />
        {eyebrow}
      </p>
      <h2 className={`mt-3 text-[28px] font-extrabold leading-[1.15] tracking-tight sm:text-[38px] ${light ? "text-white" : "text-slate-900"}`}>{title}</h2>
      {sub && <p className={`mt-3 max-w-2xl text-[16px] leading-relaxed ${center ? "mx-auto" : ""} ${light ? "text-slate-200" : "text-slate-600"}`}>{sub}</p>}
    </div>
  );
}

function Tick({ dark = false }: { dark?: boolean }) {
  return (
    <span className={`mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${dark ? "bg-brand-saffron text-brand-ink" : "bg-emerald-100 text-emerald-700"}`} aria-hidden="true">
      <Icon name="check" className="h-3.5 w-3.5" strokeWidth={3} />
    </span>
  );
}

function Feature({ img, alt, title, hi, points, flip = false }: { img: typeof plan; alt: string; title: string; hi: string; points: string[]; flip?: boolean }) {
  return (
    <div className={`grid items-center gap-8 md:grid-cols-2 md:gap-14 ${flip ? "md:[&>*:first-child]:order-2" : ""}`}>
      <div className="relative isolate">
        <div className={`absolute -inset-4 -z-10 rounded-[32px] bg-gradient-to-br ${flip ? "from-brand-saffron/15 to-brand-royal/10" : "from-brand-royal/15 to-brand-saffron/10"}`} aria-hidden="true" />
        <div className="rounded-2xl bg-white p-2 shadow-lift ring-1 ring-slate-900/5">
          <Image src={img} alt={alt} className="rounded-xl" sizes="(min-width: 768px) 560px, 100vw" />
        </div>
      </div>
      <div>
        <h3 className="text-[24px] font-extrabold leading-tight tracking-tight text-slate-900 sm:text-[28px]">{title}</h3>
        <p className="mt-2 text-[15.5px] text-slate-500" lang="hi">
          {hi}
        </p>
        <ul className="mt-5 space-y-3 text-[15.5px] leading-relaxed text-slate-700">
          {points.map((p) => (
            <li key={p} className="flex gap-3">
              <Tick /> {p}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
