import type { Metadata } from "next";
import Link from "@/components/Link";
import { PublicShell } from "@/components/landing/PublicShell";
import { PageHero } from "@/components/landing/PageHero";
import { Icon } from "@/components/landing/icons";
import { examLabel } from "@/components/blog/PostView";
import { formatDate } from "@/lib/format-time";
import { listPublishedPosts } from "@/lib/blog";

export const metadata: Metadata = {
  title: "Railway Psycho Test Articles: ALP CBAT tips, T-Score, test guides | Kautilya Classes",
  description: "Guides for the RRB ALP psycho test (CBAT): how each of the 5 tests works, what T-Score 42 means, how to prepare, and mistakes to avoid. By Team Kautilya, with Pindel Sir as the educator.",
  robots: { index: true, follow: true },
  alternates: { canonical: "https://kautilyaonline.com/blog" },
};

export const revalidate = 300;

/**
 * The articles, newest first. Search engines reach it through the
 * sitemap, the menu and the footer, and a reader through a search result.
 */
export default async function BlogIndex() {
  const posts = await listPublishedPosts();
  return (
    <PublicShell tone="mist">
      <PageHero
        crumbs={[{ href: "/", label: "Home" }, { label: "Articles" }]}
        eyebrow="Articles · लेख"
        title="Railway psycho test guides"
        lead="How the five tests of the CBAT work, what the T-Score means, and how to prepare. Written by Team Kautilya; the educator behind them is Pindel Sir (Er. Mahendra Pindel), founder of Kautilya Classes."
      />
      <main className="mx-auto w-full max-w-6xl flex-1 px-5 pb-16 pt-8 md:pb-20 md:pt-12">
        {posts.length === 0 ? (
          <p className="rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center text-[15px] text-slate-500">Articles are on their way.</p>
        ) : (
          <ul className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {posts.map((p) => (
              <li key={p.id} className="group relative flex flex-col overflow-hidden rounded-3xl bg-white shadow-soft ring-1 ring-brand-line transition duration-200 hover:-translate-y-1 hover:shadow-lift hover:ring-brand-navy/25">
                {p.coverImageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={p.coverImageUrl} alt="" className="h-44 w-full object-cover" loading="lazy" />
                ) : (
                  <div className="kc-hero relative isolate flex h-44 flex-col items-center justify-center gap-3 overflow-hidden text-white" aria-hidden="true">
                    <div className="kc-grid absolute inset-0 -z-10" />
                    <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/10 text-brand-gold ring-1 ring-white/20">
                      <Icon name="book" className="h-6 w-6" />
                    </span>
                    <span className="text-[11.5px] font-bold uppercase tracking-[0.22em] text-brand-gold">{examLabel(p.exam)} · Psycho Test</span>
                  </div>
                )}
                <div className="flex flex-1 flex-col p-5 sm:p-6">
                  <p className="text-[11.5px] font-bold uppercase tracking-[0.14em] text-brand-royal">
                    {examLabel(p.exam)}
                    {p.publishedAt ? <span className="font-semibold text-slate-500"> · {formatDate(p.publishedAt)}</span> : null}
                  </p>
                  <h2 className="mt-2 text-[19px] font-extrabold leading-snug tracking-tight text-slate-900">
                    <Link href={`/blog/${p.slug}`} className="after:absolute after:inset-0 after:rounded-3xl group-hover:text-brand-navy">
                      {p.title}
                    </Link>
                  </h2>
                  {p.excerpt && <p className="mt-2 line-clamp-3 flex-1 text-[14.5px] leading-relaxed text-slate-600">{p.excerpt}</p>}
                  <p className="mt-4 inline-flex items-center gap-1.5 text-[13.5px] font-bold text-brand-navy" aria-hidden="true">
                    Read the article <Icon name="arrow" className="h-4 w-4 transition group-hover:translate-x-0.5" strokeWidth={2.4} />
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </main>
    </PublicShell>
  );
}
