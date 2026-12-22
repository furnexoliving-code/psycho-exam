import type { Metadata } from "next";
import Link from "@/components/Link";
import { redirect } from "next/navigation";
import { getProfile, isConfigured } from "@/lib/auth";
import { AuthForm } from "./AuthForm";
import { otpChannels } from "@/lib/otp";
import { SetupNotice } from "./SetupNotice";
import { AuthCard, AuthFrame } from "@/components/landing/AuthFrame";
import { CONTACT } from "@/lib/contact";
import { LAUNCH } from "@/lib/launch";

export const metadata: Metadata = {
  title: "Student Login | Kautilya Classes Railway Psycho Test Portal",
  description: "Sign in to the Kautilya Classes Railway Psycho Test Portal with your registered mobile number.",
};

/**
 * Where to go after signing in. Only a path on this site is honoured: the
 * value comes off the URL, and a link that reads
 * /login?next=https://elsewhere would otherwise send a freshly signed-in
 * student anywhere at all.
 */
function safeNext(next: string | undefined): string {
  if (!next || !next.startsWith("/")) return "/dashboard";
  // Judged by the same parser the browser uses, so every spelling of "another
  // site" — //evil.com, /\evil.com, a tab or newline before the host — is
  // caught by the one rule: it must resolve to THIS origin.
  try {
    const url = new URL(next, "http://x");
    if (url.origin !== "http://x") return "/dashboard";
    return url.pathname + url.search + url.hash;
  } catch {
    return "/dashboard";
  }
}

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const { next, error } = await searchParams;
  const target = safeNext(next);

  // Already signed in: there is nothing to do here.
  if (isConfigured() && (await getProfile())) redirect(target);
  const otp = isConfigured() ? (await otpChannels()).length > 0 : false;

  return (
    <AuthFrame
      title={
        <>
          Practice the railway psycho test (CBAT) on <span className="bg-gradient-to-r from-[#ffe0ad] via-brand-gold to-brand-saffron bg-clip-text text-transparent">the real exam screen</span>
        </>
      }
      hi="असली परीक्षा जैसी स्क्रीन पर रेलवे साइको टेस्ट की तैयारी"
      points={["All 5 tests of the ALP CBAT, as per RDSO pattern", "Full Mock Tests with the hall's timing and breaks", "Instant T-Score and a daily plan", "Hindi + English"]}
      foot={
        <>
          New here?{" "}
          <Link href="/" className="font-semibold text-white underline underline-offset-2">
            See how the portal works →
          </Link>
        </>
      }
    >
      <AuthCard title="Student Login" sub="Sign in with the mobile number registered with the institute." hi="संस्थान में दर्ज मोबाइल नंबर से साइन इन करें।">
        {error === "inactive" && (
          <p role="alert" className="mt-5 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-[13.5px] leading-relaxed text-amber-900">
            This account has been switched off by the institute. Ask at the institute if you think that is a mistake.
          </p>
        )}

        {error === "elsewhere" && (
          <p role="alert" className="mt-5 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-[13.5px] leading-relaxed text-amber-900">
            This account was signed in on another device, so this one was signed out. One device at a time; sign in again here to continue on this one.
            <span className="mt-1 block" lang="hi">
              यह खाता दूसरे डिवाइस पर साइन इन हुआ, इसलिए यहाँ से साइन आउट हो गया। एक समय पर एक ही डिवाइस; यहाँ जारी रखने के लिए फिर साइन इन करें।
            </span>
          </p>
        )}

        <div className="mt-6">{isConfigured() ? <AuthForm next={target} otp={otp} /> : <SetupNotice />}</div>
      </AuthCard>

      {LAUNCH.signup ? (
        <p className="mt-6 text-center text-[14.5px] text-slate-700">
          New here?{" "}
          <Link href={`/signup?next=${encodeURIComponent(target)}`} className="font-bold text-brand-navy underline underline-offset-2">
            Create a free account
          </Link>{" "}
          and try one Full Mock free.
          <span className="mt-0.5 block text-[12.5px] text-slate-500" lang="hi">
            नए हैं? फ्री अकाउंट बनाएँ और एक फुल मॉक मुफ्त दें।
          </span>
        </p>
      ) : (
        <p className="mt-6 text-center text-[14.5px] text-slate-700">
          New here?{" "}
          <a href={CONTACT.whatsapp} className="font-bold text-brand-navy underline underline-offset-2">
            Message our team on WhatsApp
          </a>{" "}
          for your login.
          <span className="mt-0.5 block text-[12.5px] text-slate-500" lang="hi">
            नए हैं? लॉगिन के लिए WhatsApp पर टीम से संपर्क करें।
          </span>
        </p>
      )}
      <p className="mt-4 rounded-2xl bg-white px-4 py-3.5 text-center text-[12.5px] leading-relaxed text-slate-600 ring-1 ring-brand-line">
        Kautilya Classes student? Your login is issued by the institute: ask at the office for your mobile number and password.
        <span className="mt-1 block" lang="hi">
          कौटिल्य क्लासेज़ के छात्र हैं? आपका लॉगिन संस्थान देता है।
        </span>
      </p>
      <p className="mt-5 text-center text-[13px] text-slate-500 md:hidden">
        <Link href="/" className="font-semibold text-brand-navy underline underline-offset-2">
          See how the portal works →
        </Link>
      </p>
    </AuthFrame>
  );
}
