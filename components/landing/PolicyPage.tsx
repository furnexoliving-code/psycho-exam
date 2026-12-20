import { PublicShell } from "@/components/landing/PublicShell";
import { PageHero } from "@/components/landing/PageHero";

/** A policy page: its heading on the dark band, then sections of paragraphs in one readable column. */
export function PolicyPage({ title, titleHi, updated, sections }: { title: string; titleHi: string; updated: string; sections: { h: string; p: string[] }[] }) {
  return (
    <PublicShell tone="mist">
      <PageHero width="narrow" crumbs={[{ href: "/", label: "Home" }, { label: title }]} title={title} hi={titleHi}>
        <p className="mt-4 text-[13px] text-slate-300">Last updated: {updated}</p>
      </PageHero>
      <main className="mx-auto w-full max-w-3xl flex-1 px-5 pb-16 pt-8 md:pb-20 md:pt-10">
        <div className="rounded-3xl bg-white px-5 py-2 shadow-soft ring-1 ring-brand-line sm:px-8">
          {sections.map((s) => (
            <section key={s.h} className="border-b border-brand-line py-6 last:border-b-0">
              <h2 className="text-[19px] font-extrabold leading-snug text-slate-900 sm:text-[20px]">{s.h}</h2>
              {s.p.map((t) => (
                <p key={t} className="mt-2.5 text-[15.5px] leading-[1.75] text-slate-700">
                  {t}
                </p>
              ))}
            </section>
          ))}
        </div>
      </main>
    </PublicShell>
  );
}
