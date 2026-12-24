import type { Metadata } from "next";
import Link from "@/components/Link";
import { redirect } from "next/navigation";
import { getProfile, isConfigured } from "@/lib/auth";
import { SignUpForm } from "./SignUpForm";
import { otpChannels } from "@/lib/otp";
import { prepChoices } from "@/lib/series/student";
import { AuthCard, AuthFrame } from "@/components/landing/AuthFrame";
import { LAUNCH } from "@/lib/launch";
import { CONTACT } from "@/lib/contact";

export const metadata: Metadata = {
  title: "Create a free account | Kautilya Classes Railway Psycho Test Portal",
  description: "Create a free account, try the free Full Mock of the RRB ALP psycho test, and buy a test series package when you are ready.",
  robots: LAUNCH.signup ? { index: true, follow: true } : { index: false, follow: true },
  alternates: { canonical: "https://kautilyaonline.com/signup" },
};

export default async function SignUpPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  const target = next && next.startsWith("/") && !next.startsWith("//") ? next : "/dashboard";
  if (isConfigured() && (await getProfile())) redirect(target);

  return (
    <AuthFrame
      title={
        LAUNCH.signup ? (
          <>
            Create a free account and <span className="bg-gradient-to-r from-[#ffe0ad] via-brand-gold to-brand-saffron bg-clip-text text-transparent">try a Full Mock today</span>
          </>
        ) : (
          "Join the Railway Psycho Test Portal"
        )
      }
      hi={LAUNCH.signup ? "फ्री अकाउंट बनाएँ और आज ही एक फुल मॉक टेस्ट दें" : "रेलवे साइको टेस्ट पोर्टल से जुड़ें"}
      points={["All 5 tests of the ALP CBAT, hall order, real timing", "Instant T-Score, the way the railway scores", "Sectional, Full Mock or Combo package", "Hindi + English"]}
      foot={
        <>
          Kautilya Classes student? Your login comes from the office.{" "}
          <Link href="/login" className="font-semibold text-white underline underline-offset-2">
            Sign in →
          </Link>
        </>
      }
    >
      <AuthCard title={LAUNCH.signup ? "Create account" : "Get your login"} sub="Your mobile number is your login ID." hi="आपका मोबाइल नंबर ही लॉगिन ID है।">
        <div className="mt-6">
          {!LAUNCH.signup ? (
            <div className="rounded-2xl border border-amber-300 bg-amber-50 p-5 text-[14.5px] leading-relaxed text-amber-900">
              <p className="font-bold">Accounts are issued by Kautilya Classes.</p>
              <p className="mt-1">Message our team on WhatsApp with your name and mobile number; your login and package are set up the same day.</p>
              <p className="mt-1 text-[13px]" lang="hi">
                WhatsApp पर नाम और मोबाइल नंबर भेजें, उसी दिन लॉगिन चालू।
              </p>
              <a href={CONTACT.whatsapp} className="mt-4 inline-block rounded-xl bg-emerald-600 px-5 py-2.5 text-[14px] font-bold text-white transition hover:bg-emerald-700">
                Message our team on WhatsApp
              </a>
            </div>
          ) : isConfigured() ? (
            <SignUpForm next={target} channels={await otpChannels()} prep={await prepChoices()} />
          ) : (
            <p className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-[13.5px] text-amber-900">Sign-up is not configured yet.</p>
          )}
        </div>
      </AuthCard>
      <p className="mt-6 text-center text-[14px] text-slate-600">
        Already have an account?{" "}
        <Link href="/login" className="font-bold text-brand-navy underline underline-offset-2">
          Sign in
        </Link>
      </p>
    </AuthFrame>
  );
}
