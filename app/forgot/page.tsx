import type { Metadata } from "next";
import Link from "@/components/Link";
import { redirect } from "next/navigation";
import { getProfile, isConfigured } from "@/lib/auth";
import { AuthCard, AuthFrame } from "@/components/landing/AuthFrame";
import { CONTACT } from "@/lib/contact";
import { otpChannels } from "@/lib/otp";
import { ForgotForm } from "./ForgotForm";

export const metadata: Metadata = {
  title: "Forgot password | Kautilya Classes Railway Psycho Test Portal",
  robots: { index: false, follow: false },
};

export default async function ForgotPage() {
  if (isConfigured() && (await getProfile())) redirect("/dashboard");
  const channels = isConfigured() ? await otpChannels() : [];

  return (
    <AuthFrame
      title="Forgot your password?"
      hi="पासवर्ड भूल गए? मोबाइल पर OTP से नया बनाएँ"
      points={["An OTP comes to your registered mobile number", "Set a new password yourself, in a minute", "Your tests and results stay as they are"]}
      foot={
        <>
          Remembered it?{" "}
          <Link href="/login" className="font-semibold text-white underline underline-offset-2">
            Sign in →
          </Link>
        </>
      }
    >
      <AuthCard title="Reset password" sub="Enter the mobile number you sign in with." hi="जिस मोबाइल नंबर से साइन इन करते हैं, वह लिखें।">
        <div className="mt-6">
          {channels.length > 0 ? (
            <ForgotForm channels={channels} />
          ) : (
            <div className="rounded-2xl border border-amber-300 bg-amber-50 p-5 text-[14.5px] leading-relaxed text-amber-900">
              <p className="font-bold">Message our team on WhatsApp for a new password.</p>
              <p className="mt-1 text-[13px]" lang="hi">
                WhatsApp पर नाम और मोबाइल नंबर भेजें, नया पासवर्ड मिल जाएगा।
              </p>
              <a href={CONTACT.whatsapp} className="mt-4 inline-block rounded-xl bg-emerald-600 px-5 py-2.5 text-[14px] font-bold text-white transition hover:bg-emerald-700">
                Message our team on WhatsApp
              </a>
            </div>
          )}
        </div>
      </AuthCard>
      <p className="mt-6 text-center text-[14px] text-slate-600">
        <Link href="/login" className="font-bold text-brand-navy underline underline-offset-2">
          Back to sign in
        </Link>
      </p>
    </AuthFrame>
  );
}
