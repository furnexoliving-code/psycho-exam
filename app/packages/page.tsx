import type { Metadata } from "next";
import { PublicShell } from "@/components/landing/PublicShell";
import { PageHero } from "@/components/landing/PageHero";
import { mocksIn, packageShelves, publicShelves, studentScope } from "@/lib/series/student";
import { StudentHeader } from "@/components/StudentHeader";
import { getProfile, isConfigured } from "@/lib/auth";
import { photoUrlOf } from "@/lib/photo";
import { accessFor, enrollmentActive, listPackages } from "@/lib/packages";
import { PACKAGES_HEAD, PackagesView } from "@/components/student/PackagesView";
import { onlineBuyingFor } from "@/lib/payments";
import { reconcilePendingOrders } from "@/lib/orders";
import { couponProblem, discounted, loadCoupon, normaliseCode } from "@/lib/coupons";
import { listPublishedMocksOfEveryExam } from "@/lib/wt/mock";
import { otherExam } from "@/lib/exam/others";

/** The checkout's handler asks Razorpay twice at most (capture, then the payment list), eight seconds each. */
export const maxDuration = 40;

export const metadata: Metadata = {
  title: "RRB ALP Psycho Test Series Packages & Prices | Kautilya Classes",
  description: "Buy the RRB ALP psycho test (CBAT) test series: Sectional tests, Full Mock Tests or both. One free Full Mock for every account. As per RDSO pattern, Hindi + English.",
  robots: { index: true, follow: true },
  alternates: { canonical: "https://kautilyaonline.com/packages" },
};


/**
 * The packages on sale and the free mock. Open to everyone: a visitor
 * sees prices and a sign-up button; a signed-in student sees Buy, or
 * "Active" on what they already hold.
 */
export default async function PackagesPage({ searchParams }: { searchParams: Promise<{ paid?: string; coupon?: string }> }) {
  const { paid, coupon: couponRaw } = await searchParams;
  const profile = isConfigured() ? await getProfile() : null;
  const [alpPackages, mocks, mine] = await Promise.all([
    listPackages("alp"),
    isConfigured() ? listPublishedMocksOfEveryExam().catch(() => []) : Promise.resolve([]),
    // A payment Razorpay took but the checkout could not confirm (a closed
    // tab, a refused capture call) is settled here first, so the student
    // sees the package they paid for rather than Buy again.
    profile
      ? reconcilePendingOrders(profile.id).then(async () => {
          // Where the student pages read the test series, the packages are
          // those of the series this student may enter; else the old way.
          const scope = await studentScope(profile);
          return { scope, access: scope ? null : await accessFor(profile.id, profile.role) };
        })
      : Promise.resolve(null),
  ]);
  const scope = mine?.scope ?? null;
  // By series: for a student, the series they may enter; for a visitor, every live series open to all.
  const shelved = scope ? await packageShelves(scope) : !profile && isConfigured() ? await publicShelves().catch(() => null) : null;
  const packages = shelved ? shelved.shelves.flatMap((x) => x.packages) : alpPackages;
  // The free Full Mock: by series, the one free for this student in their own series.
  const seriesMocks = scope?.current ? await mocksIn(scope, scope.current, mocks) : null;
  // By series the mock may be of the series' own exam; the old way knows ALP's mocks only.
  const freeMock = scope ? (seriesMocks?.rows.find((r) => r.free && (r.door === "free" || r.door === "open"))?.test ?? null) : (mocks.find((m) => m.isFree && !otherExam(m.exam)) ?? null);
  const online = await onlineBuyingFor(profile?.role ?? null);
  const held = new Map((scope ? scope.enrollments : (mine?.access?.enrollments ?? [])).filter((e) => enrollmentActive(e)).map((e) => [e.package.id, e]));
  // The opening words name the ALP series unless the page lists another, or several.
  const head =
    shelved && !(shelved.shelves.length === 1 && shelved.shelves[0].slug === "alp") && shelved.shelves.length > 0
      ? {
          eyebrow: shelved.shelves.length === 1 ? `${shelved.shelves[0].title} · Packages` : "Test series · Packages",
          title: PACKAGES_HEAD.title,
          lead: "Pick the package for your test series. Each one says which tests it opens.",
          leadHi: "अपनी टेस्ट सीरीज़ का पैकेज चुनें। हर पैकेज में लिखा है कि वह कौन से टेस्ट खोलता है।",
        }
      : PACKAGES_HEAD;

  // A code typed on the page: the price it gives each package, or why not.
  let coupon: { code: string; message: string | null; prices: Map<string, { price: number; discount: number }> } | null = null;
  if (couponRaw && normaliseCode(couponRaw)) {
    const code = normaliseCode(couponRaw);
    const found = await loadCoupon(code);
    const prices = new Map<string, { price: number; discount: number }>();
    let message: string | null = found ? couponProblem(found) : "No such code.";
    if (found && !message) {
      for (const p of packages) if (!couponProblem(found, p)) prices.set(p.id, discounted(found, p.priceInr));
      if (prices.size === 0) message = `This code works only on ${found.packageSlug?.replace(/-/g, " ") ?? "another package"}.`;
    }
    coupon = { code, message, prices };
  }

  const view = (
    <PackagesView
      heading={Boolean(profile)}
      profile={profile ? { full_name: profile.full_name } : null}
      packages={packages}
      freeMock={freeMock ? { name: freeMock.name, slug: freeMock.slug } : null}
      online={online}
      held={held}
      paid={Boolean(paid)}
      coupon={coupon}
      shelves={shelved?.shelves}
      opens={shelved?.opens}
      head={head}
    />
  );

  if (profile) {
    return (
      <div className="flex min-h-screen flex-col bg-[#f4f6fb]">
        <StudentHeader name={profile.full_name || "Candidate"} active="packages" photoUrl={photoUrlOf(profile)} />
        {view}
      </div>
    );
  }
  return (
    <PublicShell tone="mist">
      <PageHero
        crumbs={[{ href: "/", label: "Home" }, { label: "Packages & prices" }]}
        eyebrow={head.eyebrow}
        title={head.title}
        lead={
          <>
            {head.lead}
            <span className="mt-1 block text-[14.5px] text-slate-300" lang="hi">
              {head.leadHi}
            </span>
          </>
        }
      />
      {view}
    </PublicShell>
  );
}
