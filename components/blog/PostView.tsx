import { FreeMockCta } from "@/components/FreeMockCta";
import Link from "@/components/Link";
import { PublicShell } from "@/components/landing/PublicShell";
import { PageHero } from "@/components/landing/PageHero";
import { Icon } from "@/components/landing/icons";
import { ArticleLayout, BAND_GOLD, BTN_GREEN, BTN_LINE, BTN_SOLID, DarkBand, Eyebrow, FaqList, H2, PriceCard } from "@/components/seo/parts";
import { Markdown, headingsOf } from "@/components/blog/Markdown";
import { CONTACT } from "@/lib/contact";
import { formatDate } from "@/lib/format-time";
import { readingMinutes, type Post, type PostSummary } from "@/lib/blog";
import { EDUCATOR, isPindel } from "@/lib/author";
import type { Package } from "@/lib/packages";

export interface PostInput {
  post: Post;
  /** The packages the article names, in the article's order; the up-sell one first when set. */
  packages: Package[];
  upsell: Package | null;
  /** The saving the up-sell package gives over buying the parts, in rupees; null when it is not a combo. */
  saving: number | null;
  related: PostSummary[];
  /** True when a signed-in student is reading; the buttons then go to the packages page, not sign-up. */
  signedIn: boolean;
  /** The free mock on offer, for the lead card. */
  freeMock: { name: string } | null;
}

/**
 * One article: the text with a table of contents, the FAQ, and beside it
 * the packages the author chose. The side column is the sale: the pushed
 * package first with its saving (up-sell), the rest after it, then the
 * free mock as the no-risk first step (cross-sell), then more articles.
 */
export function PostView({ post, packages, upsell, saving, related, signedIn, freeMock }: PostInput) {
  const headings = headingsOf(post.content);
  const buyHref = signedIn ? "/packages" : CONTACT.whatsapp;
  return (
    <PublicShell>
      <PageHero crumbs={[{ href: "/", label: "Home" }, { href: "/blog", label: "Articles" }, { label: post.title, wide: true }]} eyebrow={`${examLabel(post.exam)} · Psycho Test`} title={post.title} lead={post.excerpt || undefined}>
        <p className="mt-5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13.5px] text-slate-300">
          <span>
            By <span className="font-bold text-white">{post.author}</span>
            {isPindel(post.author) ? `, ${EDUCATOR.role}` : ""}
          </span>
          {post.publishedAt && (
            <>
              <span aria-hidden="true">·</span>
              <span>{formatDate(post.publishedAt)}</span>
            </>
          )}
          <span aria-hidden="true">·</span>
          <span className="inline-flex items-center gap-1.5">
            <Icon name="clock" className="h-3.5 w-3.5" /> {readingMinutes(post.content)} min read
          </span>
        </p>
      </PageHero>

      <ArticleLayout
        aside={
          <aside className="lg:sticky lg:top-24 lg:self-start">
            {packages.length > 0 && (
              <div className="space-y-4">
                <Eyebrow>Prepare with Kautilya</Eyebrow>
                {packages.map((p) => {
                  const pushed = upsell?.id === p.id;
                  return (
                    <PriceCard key={p.id} p={p} pushed={pushed} validity saving={pushed ? saving : null} text={p.description || undefined}>
                      {signedIn ? (
                        <Link href={buyHref} className={pushed ? BTN_SOLID : BTN_LINE}>
                          {pushed ? "Get this package" : "See package"}
                        </Link>
                      ) : (
                        <a href={buyHref} className={pushed ? BTN_SOLID : BTN_LINE}>
                          {pushed ? "Ask for this package on WhatsApp" : "Ask on WhatsApp"}
                        </a>
                      )}
                    </PriceCard>
                  );
                })}
              </div>
            )}

            <section className={`${packages.length ? "mt-4" : ""} rounded-3xl bg-gradient-to-b from-emerald-50 to-white p-5 ring-1 ring-emerald-600/25`}>
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-600 text-white">
                <Icon name={freeMock ? "gift" : signedIn ? "chart" : "phone"} />
              </span>
              {freeMock ? (
                <>
                  <p className="mt-3 text-[11px] font-bold uppercase tracking-[0.16em] text-emerald-700">Free · ₹0</p>
                  <h3 className="mt-0.5 text-[18px] font-extrabold leading-tight text-slate-900">{freeMock.name}</h3>
                  <p className="mt-1.5 text-[13.5px] leading-relaxed text-slate-700">All 5 tests, hall order, real timing, your T-Score.</p>
                  <Link href={signedIn ? "/mocks" : "/login"} className={`mt-4 ${BTN_GREEN}`}>
                    {signedIn ? "Open the free mock" : "Sign in"}
                  </Link>
                </>
              ) : (
                <>
                  <p className="mt-3 text-[11px] font-bold uppercase tracking-[0.16em] text-emerald-700">{signedIn ? "Your portal" : "New student?"}</p>
                  <h3 className="mt-0.5 text-[18px] font-extrabold leading-tight text-slate-900">{signedIn ? "Open your dashboard" : "Join on WhatsApp"}</h3>
                  <p className="mt-1.5 text-[13.5px] leading-relaxed text-slate-700">{signedIn ? "Today's plan names the paper to open next." : "Send your name and mobile number; our team sets up your login and package the same day."}</p>
                  {signedIn ? (
                    <Link href="/dashboard" className={`mt-4 ${BTN_GREEN}`}>
                      Open dashboard
                    </Link>
                  ) : (
                    <a href={CONTACT.whatsapp} className={`mt-4 ${BTN_GREEN}`}>
                      Message our team
                    </a>
                  )}
                </>
              )}
            </section>

            <p className="mt-4 text-[12.5px] leading-relaxed text-slate-500">
              Kautilya Classes · Railway Psycho Test Portal · as per RDSO pattern.{" "}
              <Link href="/packages" className="font-semibold text-brand-navy underline underline-offset-2">
                All packages
              </Link>
              .
            </p>
          </aside>
        }
      >
        {post.coverImageUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={post.coverImageUrl} alt="" className="mb-8 w-full rounded-3xl object-cover shadow-soft ring-1 ring-brand-line" />
        )}

        {headings.length >= 3 && (
          <nav aria-label="In this article" className="mb-8 rounded-2xl bg-brand-mist p-5 ring-1 ring-brand-line sm:p-6">
            <p className="text-[11.5px] font-bold uppercase tracking-[0.18em] text-slate-500">In this article</p>
            <ol className="mt-3 space-y-2 text-[15.5px] font-semibold text-brand-navy">
              {headings.map((h, i) => (
                <li key={h.id} className="flex gap-3">
                  <span className="w-5 shrink-0 text-right tabular-nums text-slate-400">{i + 1}</span>
                  <a href={`#${h.id}`} className="underline-offset-2 hover:underline">
                    {h.text}
                  </a>
                </li>
              ))}
            </ol>
          </nav>
        )}

        <div className="[&>*:first-child]:mt-0">
          <Markdown text={post.content} />
        </div>

        <EducatorBox />

        {/* The offer every public page makes, where the reader is warmest. */}
        <div className="mt-10">
          <FreeMockCta />
        </div>

        <DarkBand
          eyebrow="Try it on the real screen"
          title="Practise all 5 tests on a screen like the hall"
          text={
            <>
              Practice papers of every test, Full Mocks in the hall&apos;s order with the real timing, and your T-Score the moment you submit.
              <span className="mt-1 block text-[14px] text-slate-300" lang="hi">
                हर टेस्ट के प्रैक्टिस पेपर, असली क्रम में फुल मॉक, और तुरंत T-Score।
              </span>
            </>
          }
        >
          {signedIn ? (
            <Link href="/mocks" className={BAND_GOLD}>
              Open Full Mocks <Icon name="arrow" className="h-4 w-4" strokeWidth={2.4} />
            </Link>
          ) : (
            <a href={CONTACT.whatsapp} className={BAND_GOLD}>
              Join · message our team on WhatsApp <Icon name="arrow" className="h-4 w-4" strokeWidth={2.4} />
            </a>
          )}
        </DarkBand>

        {post.faq.length > 0 && (
          <section>
            <H2>Questions students ask</H2>
            <FaqList items={post.faq} />
          </section>
        )}

        {related.length > 0 && (
          <section>
            <H2>Students also read</H2>
            <ul className="mt-5 grid gap-4 sm:grid-cols-3">
              {related.map((r) => (
                <li key={r.id} className="group relative rounded-2xl bg-white p-4 shadow-soft ring-1 ring-brand-line transition duration-200 hover:-translate-y-0.5 hover:shadow-lift hover:ring-brand-navy/25">
                  <Link href={`/blog/${r.slug}`} className="text-[15px] font-bold leading-snug text-slate-900 after:absolute after:inset-0 after:rounded-2xl group-hover:text-brand-navy">
                    {r.title}
                  </Link>
                  {r.excerpt && <p className="mt-1.5 line-clamp-3 text-[13px] leading-relaxed text-slate-600">{r.excerpt}</p>}
                </li>
              ))}
            </ul>
          </section>
        )}
      </ArticleLayout>
    </PublicShell>
  );
}

/** The teacher behind the articles: his name, role and record, and the way to reach him. */
export function EducatorBox() {
  return (
    <section className="mt-12 rounded-3xl bg-brand-mist p-5 ring-1 ring-brand-line sm:flex sm:gap-5 sm:p-6" aria-label="Educator">
      <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-brand-navy text-[22px] font-extrabold text-white shadow-soft" aria-hidden="true">
        {EDUCATOR.photo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={EDUCATOR.photo} alt="" className="h-full w-full object-cover" />
        ) : (
          "MP"
        )}
      </div>
      <div className="mt-4 min-w-0 sm:mt-0">
        <p className="text-[11.5px] font-bold uppercase tracking-[0.18em] text-[#c8102e]">Educator · शिक्षक</p>
        <h2 className="mt-1 text-[19px] font-extrabold leading-tight text-slate-900">
          {EDUCATOR.name} <span className="text-[15px] font-semibold text-slate-500">({EDUCATOR.short})</span>
        </h2>
        <p className="mt-0.5 text-[13.5px] font-semibold text-slate-700">
          {EDUCATOR.role} · {EDUCATOR.degree}
        </p>
        <p className="mt-2.5 text-[15px] leading-relaxed text-slate-800">{EDUCATOR.bio}</p>
        <p className="mt-1.5 text-[13.5px] leading-relaxed text-slate-600" lang="hi">
          {EDUCATOR.bioHi}
        </p>
        <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-[13.5px] font-bold">
          <a href={CONTACT.whatsapp} className="text-emerald-700 underline-offset-2 hover:underline">
            Ask Pindel Sir on WhatsApp →
          </a>
          <Link href="/blog" className="text-brand-navy underline-offset-2 hover:underline">
            All articles
          </Link>
        </div>
      </div>
    </section>
  );
}

export function examLabel(exam: string): string {
  return exam === "asm" ? "RRB ASM / Station Master" : exam === "train-operator" ? "Train Operator" : "RRB ALP";
}
