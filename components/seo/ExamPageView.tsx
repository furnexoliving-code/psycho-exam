import Link from "@/components/Link";
import { PublicShell } from "@/components/landing/PublicShell";
import { PageHero } from "@/components/landing/PageHero";
import { seriesNow } from "@/components/landing/LandingPage";
import { Icon, type IconName } from "@/components/landing/icons";
import { ArticleLayout, BTN_LINE, BTN_SOLID, FaqList, H2, HindiSummary, Intro, JumpNav, LinkCards, Note, WhatsAppCard } from "@/components/seo/parts";
import { LAUNCH } from "@/lib/launch";
import { KIND_PAGES } from "@/lib/seo/content";
import { EXAM_PAGES, examUrl, type ExamPage, type ExamSection } from "@/lib/seo/exams";
import type { PublicStatuses } from "@/lib/series/public";

/**
 * The public page of one exam beyond the ALP psycho test (lib/seo/exams.ts):
 * what its notices say, fact by fact with the notice named, then what this
 * portal offers for it today, the questions people ask, a Hindi summary and
 * the official documents the facts were taken from.
 *
 * The words are the JSON's. The few lines written here say only what the
 * portal itself is: which series is open, and how to ask the team. Whether
 * this exam's own series is open is the JSON's word, or the panel's once it
 * speaks for the public pages: the page then arrives here already reading
 * "open now" (lib/seo/exam-now.ts). The
 * column beside the text shows no package and no price, so the page needs
 * no database: the packages on sale are the ALP psycho test's, and a card
 * of them beside another exam's page would read as that exam's.
 */

/** The second-stage CBT's page: its practice section (/cbt) opens with LAUNCH.cbt. */
const CBT2_SLUG = "rrb-alp-cbt-2-mock-test";
const ALP_GUIDE = "/rrb-alp-psycho-test";

const ICONS: Record<string, IconName> = {
  "rrb-alp-cbt-2-mock-test": "book",
  "rrb-station-master-psycho-test": "signal",
  "rrb-section-controller-psycho-test": "route",
  "metro-psycho-test": "metro",
};

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** "2026-12-20" as "20 December 2026"; anything else is shown as it stands. */
export function longDate(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  const month = m ? MONTHS[Number(m[2]) - 1] : undefined;
  return m && month ? `${Number(m[3])} ${month} ${m[1]}` : iso;
}

/** An anchor for each section, made from its heading; the page's own anchors are never reused. */
function sectionIds(sections: ExamSection[]): string[] {
  const taken = new Set(["facts", "portal", "faq", "sources", "more"]);
  return sections.map((s, i) => {
    const slug = s.h
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 60)
      .replace(/-$/, "");
    const id = slug && !taken.has(slug) ? slug : `section-${i + 1}`;
    taken.add(id);
    return id;
  });
}

/** The site a source sits on, shown under its link so the reader sees it is an official one. */
function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

/** Where practice for the exam starts, once it is open. */
function startOf(page: ExamPage): { href: string; label: string } {
  const cbt2 = page.slug === CBT2_SLUG;
  if (cbt2 && LAUNCH.cbt) return { href: "/cbt", label: "Start CBT-2 practice" };
  // The second-stage CBT's sets have a page of their own on the portal: a new account lands on it.
  const next = cbt2 ? "?next=/cbt" : "";
  return LAUNCH.signup ? { href: `/signup${next}`, label: "Create a free account" } : { href: `/login${next}`, label: "Student Login" };
}

export function ExamPageView({ page, statuses = null }: { page: ExamPage; statuses?: PublicStatuses | null }) {
  const ids = sectionIds(page.sections);
  const cbt2 = page.slug === CBT2_SLUG;
  // Open when the page says so, or, for the second-stage CBT, when its practice section is switched on.
  const open = page.portal.status === "live" || (cbt2 && LAUNCH.cbt);
  const start = startOf(page);
  const others = EXAM_PAGES.filter((p) => p.slug !== page.slug);

  return (
    <PublicShell>
      <PageHero crumbs={[{ href: "/", label: "Home" }, { label: page.name }]} eyebrow="Exam guide · परीक्षा की जानकारी" title={page.h1} hi={page.hindi || undefined} />

      <ArticleLayout aside={<ExamAside page={page} open={open} start={start} statuses={statuses} />}>
        <Intro paragraphs={page.intro} hi={page.introHi || undefined} />

        {page.facts.length > 0 && (
          <section>
            <H2 id="facts" sub="एक नज़र में">
              Facts at a glance
            </H2>
            {/* One table: rows from a tablet up, a card per fact on a phone. */}
            <div className="mt-5 md:overflow-hidden md:rounded-2xl md:ring-1 md:ring-brand-line">
              <table className="block w-full border-collapse md:table">
                <caption className="sr-only">Facts at a glance, each with its source</caption>
                <thead className="hidden md:table-header-group">
                  <tr className="bg-brand-navy text-[12.5px] font-bold uppercase tracking-wider text-white">
                    <th scope="col" className="py-3 pl-4 pr-3 text-left">
                      Topic
                    </th>
                    <th scope="col" className="px-3 py-3 text-left">
                      Detail
                    </th>
                    <th scope="col" className="py-3 pl-3 pr-4 text-left">
                      Source
                    </th>
                  </tr>
                </thead>
                <tbody className="block space-y-3 md:table-row-group md:space-y-0">
                  {page.facts.map((f, i) => (
                    <tr key={i} className="block rounded-2xl bg-white p-4 shadow-soft ring-1 ring-brand-line md:table-row md:rounded-none md:border-t md:border-brand-line md:p-0 md:align-top md:shadow-none md:ring-0 md:even:bg-brand-mist">
                      <th scope="row" className="block text-left text-[12px] font-bold uppercase tracking-[0.14em] text-brand-royal md:table-cell md:w-[24%] md:py-3.5 md:pl-4 md:pr-3 md:text-[15px] md:normal-case md:tracking-normal md:text-brand-navy">
                        {f.label}
                      </th>
                      <td className="mt-1 block text-[15.5px] leading-relaxed text-slate-800 md:mt-0 md:table-cell md:px-3 md:py-3.5 md:text-[15px]">{f.value}</td>
                      <td className="mt-2 block text-[12.5px] leading-relaxed text-slate-500 md:mt-0 md:table-cell md:w-[27%] md:py-3.5 md:pl-3 md:pr-4 md:text-[13px]">
                        <span className="font-semibold md:hidden">Source: </span>
                        {f.source}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Note>
              Each fact is given with the notice or document it comes from.
              {page.sources.length > 0 && (
                <>
                  {" "}
                  The documents are listed under{" "}
                  <a href="#sources" className="font-semibold text-brand-navy underline underline-offset-2">
                    Sources
                  </a>
                  .
                </>
              )}
            </Note>
          </section>
        )}

        <JumpNav items={[...page.sections.map((s, i) => ({ id: ids[i], label: s.h })), { id: "portal", label: "On this portal" }, ...(page.faq.length > 0 ? [{ id: "faq", label: "FAQ" }] : []), ...(page.sources.length > 0 ? [{ id: "sources", label: "Sources" }] : [])]} />

        {page.sections.map((s, i) => (
          <section key={ids[i]}>
            <H2 id={ids[i]}>{s.h}</H2>
            {s.paragraphs.map((p, j) => (
              <p key={j} className="mt-4 text-[16px] leading-[1.75] text-slate-700 sm:text-[16.5px]">
                {p}
              </p>
            ))}
            {s.list && s.list.length > 0 && (
              <ul className="mt-4 space-y-2.5">
                {s.list.map((item, j) => (
                  <li key={j} className="flex gap-3 text-[16px] leading-[1.7] text-slate-700 sm:text-[16.5px]">
                    <span className="mt-[11px] h-1.5 w-1.5 shrink-0 rounded-full bg-brand-saffron" aria-hidden="true" />
                    <span className="min-w-0">{item}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        ))}

        {/* What the portal offers for this exam today. */}
        <section>
          <H2 id="portal" sub="इस पोर्टल पर">
            {page.portal.h}
          </H2>
          {open ? (
            <div className="mt-5 rounded-3xl bg-white p-5 shadow-soft ring-1 ring-brand-line sm:p-7">
              <StatusPill open />
              {page.portal.paragraphs.map((p, i) => (
                <p key={i} className="mt-3 text-[15.5px] leading-[1.75] text-slate-700 sm:text-[16px]">
                  {p}
                </p>
              ))}
              <div className="mt-5 flex flex-wrap gap-3">
                <Link href={start.href} className={BTN_SOLID}>
                  {start.label}
                </Link>
              </div>
            </div>
          ) : (
            <div className="mt-5 rounded-3xl bg-brand-mist p-5 ring-1 ring-brand-line sm:p-7">
              <div className="grid gap-6 md:grid-cols-[minmax(0,1fr)_260px] md:items-start">
                <div className="min-w-0">
                  <StatusPill open={false} />
                  {page.portal.paragraphs.map((p, i) => (
                    <p key={i} className="mt-3 text-[15.5px] leading-[1.75] text-slate-700 sm:text-[16px]">
                      {p}
                    </p>
                  ))}
                  {LAUNCH.signup && (
                    <p className="mt-4 text-[14.5px] leading-relaxed text-slate-700">
                      You can also{" "}
                      <Link href="/signup" className="font-bold text-brand-navy underline underline-offset-2">
                        create a free account
                      </Link>{" "}
                      now.{LAUNCH.freeMock ? " Today it gives one free Full Mock of the RRB ALP psycho test." : " Today it opens the RRB ALP psycho test series."}
                    </p>
                  )}
                </div>
                <WhatsAppCard label="Ask our team" title="Ask on WhatsApp" text="Practice for this exam is not open on the portal yet. Message our team to ask when it opens." button="Message our team" />
              </div>
            </div>
          )}

          {cbt2 && (
            <div className="group relative mt-4 flex items-center gap-3.5 rounded-2xl bg-white p-4 shadow-soft ring-1 ring-brand-line transition duration-200 hover:-translate-y-0.5 hover:shadow-lift hover:ring-brand-navy/25 sm:p-5">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-mist text-brand-navy transition group-hover:bg-brand-navy group-hover:text-white">
                <Icon name="train" />
              </span>
              <div className="min-w-0 flex-1">
                <Link href={ALP_GUIDE} className="text-[16px] font-bold leading-snug text-slate-900 after:absolute after:inset-0 after:rounded-2xl group-hover:text-brand-navy">
                  After CBT-2: the CBAT (psycho test)
                </Link>
                <p className="mt-0.5 text-[13.5px] leading-relaxed text-slate-600">The complete guide to the RRB ALP psycho test: the five tests, the T-Score 42 rule and how to prepare.</p>
              </div>
              <Icon name="arrow" className="h-4 w-4 shrink-0 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-brand-navy" strokeWidth={2.2} />
            </div>
          )}
        </section>

        {page.faq.length > 0 && (
          <section>
            <H2 id="faq" sub="सवाल-जवाब">
              Questions students ask
            </H2>
            <FaqList items={page.faq} />
          </section>
        )}

        {page.summaryHi && <HindiSummary text={page.summaryHi} />}

        {page.sources.length > 0 && (
          <section>
            <H2 id="sources" sub="स्रोत">
              Sources
            </H2>
            {/* Says no more than every page can stand behind: a page may rest on extracts of a notice, and it says so in its own text. */}
            <p className="mt-4 text-[15.5px] leading-relaxed text-slate-700">The facts on this page come from these official documents, or from extracts of them. They were last checked on {longDate(page.checkedOn)}. Always read the notice of your own recruitment.</p>
            <ul className="mt-4 divide-y divide-brand-line overflow-hidden rounded-2xl bg-white ring-1 ring-brand-line">
              {page.sources.map((s, i) => {
                const host = hostOf(s.url);
                return (
                  <li key={i} className="px-4 py-3.5 sm:px-5">
                    <a href={s.url} target="_blank" rel="noopener noreferrer" className="break-words text-[15px] font-bold leading-snug text-brand-navy underline underline-offset-2 hover:text-brand-royal">
                      {s.label}
                      <span className="sr-only"> (opens in a new tab)</span>
                    </a>
                    {host && <span className="mt-0.5 block break-all text-[12.5px] text-slate-500">{host}</span>}
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        <H2 id="more" sub="अन्य परीक्षाएँ">
          Other exams and guides
        </H2>
        <LinkCards
          items={[
            ...others.map((p) => ({ href: examUrl(p), title: p.name, hindi: p.hindi || undefined, icon: ICONS[p.slug] ?? ("book" as IconName) })),
            { href: ALP_GUIDE, title: "RRB ALP Psycho Test (CBAT)", note: "The complete guide", icon: "train" as IconName },
            { href: "/psycho-test", title: `All ${KIND_PAGES.length} kinds of question`, note: "RRB ALP CBAT, test by test", icon: "memory" as IconName },
          ]}
        />
      </ArticleLayout>
    </PublicShell>
  );
}

function StatusPill({ open }: { open: boolean }) {
  return open ? (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-emerald-700 ring-1 ring-emerald-600/20">
      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden="true" /> Available now
    </span>
  ) : (
    <span className="inline-block rounded-full bg-white px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-slate-600 ring-1 ring-brand-line">Coming soon</span>
  );
}

/** The column beside the text: this exam's place on the portal, then the series that is open today. */
function ExamAside({ page, open, start, statuses }: { page: ExamPage; open: boolean; start: { href: string; label: string }; statuses: PublicStatuses | null }) {
  const alp = seriesNow(statuses).find((s) => s.slug === "alp" && s.status === "live");
  return (
    <aside className="lg:sticky lg:top-24 lg:self-start">
      <div className="space-y-4">
        {open ? (
          <section className="rounded-3xl bg-white p-5 shadow-lift ring-2 ring-brand-navy">
            <StatusPill open />
            <h3 className="mt-2.5 text-[18px] font-extrabold leading-tight text-slate-900">{page.name}</h3>
            <Link href={start.href} className={`mt-4 ${BTN_SOLID}`}>
              {start.label}
            </Link>
          </section>
        ) : (
          <WhatsAppCard label="Coming soon" title={page.name} text="Practice for this exam is not open on the portal yet. Ask our team on WhatsApp when it opens." button="Ask on WhatsApp" />
        )}
        {alp && (
          <section className="rounded-3xl bg-white p-5 shadow-soft ring-1 ring-brand-line">
            <StatusPill open />
            <h3 className="mt-2.5 text-[18px] font-extrabold leading-tight text-slate-900">{alp.title}</h3>
            <p className="mt-0.5 text-[12.5px] text-slate-500">
              <span lang="hi">{alp.hi}</span> · {alp.exam}
            </p>
            <p className="mt-2 text-[13.5px] leading-relaxed text-slate-700">{alp.note.live}</p>
            <Link href={ALP_GUIDE} className={`mt-4 ${BTN_SOLID}`}>
              The ALP psycho test guide
            </Link>
            <Link href="/packages" className={`mt-2 ${BTN_LINE}`}>
              Packages &amp; prices
            </Link>
          </section>
        )}
      </div>
    </aside>
  );
}
