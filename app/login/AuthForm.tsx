"use client";

import { useActionState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { signIn, type SignInResult } from "./actions";
import { CONTACT } from "@/lib/contact";

/** A pre-written WhatsApp message: the team sets a new password from the Passwords page and replies. */
const FORGOT_LINK = `${CONTACT.whatsapp}?text=${encodeURIComponent("Namaste, mera portal password reset karna hai.\nMobile number: \nNaam: ")}`;

const FIELD = "w-full rounded-xl border border-slate-300 bg-white px-3.5 py-3 text-[15.5px] text-slate-900 placeholder:text-slate-400 focus:border-brand-royal focus:outline-none focus:ring-2 focus:ring-brand-royal/25";
const LABEL = "mb-1.5 block text-[13.5px] font-bold text-slate-800";

/**
 * Sign in with the mobile number and password the institute issued.
 *
 * There is no sign-up: accounts are created in the admin panel. A student who
 * cannot sign in has to be given an account, not told to make one, so the
 * screen says that rather than offering a link that would not work. The
 * check happens on the server, which counts wrong passwords and stamps the
 * device.
 */
export function AuthForm({ next, otp = false }: { next: string; otp?: boolean }) {
  const router = useRouter();
  const [state, formAction, pending] = useActionState<SignInResult | null, FormData>(signIn, null);

  useEffect(() => {
    if (!state?.ok) return;
    router.push(next);
    router.refresh();
    // The router can lose this step when Next.js redirects at the same moment, and the form then stays on "Please wait…".
    // Still here after ten seconds: load the page the plain way.
    const plain = window.setTimeout(() => window.location.assign(next), 10000);
    return () => window.clearTimeout(plain);
  }, [state, next, router]);

  return (
    <form action={formAction} className="space-y-4">
      <label className="block">
        <span className={LABEL}>
          Mobile number <span className="text-red-600">*</span>
        </span>
        <input
          name="phone"
          type="tel"
          inputMode="numeric"
          autoComplete="username"
          autoFocus
          maxLength={15}
          placeholder="10-digit mobile number"
          required
          className={FIELD}
        />
      </label>

      <label className="block">
        <span className={LABEL}>
          Password <span className="text-red-600">*</span>
        </span>
        <input
          name="password"
          type="password"
          autoComplete="current-password"
          required
          className={FIELD}
        />
        {otp ? (
          <span className="mt-2 block text-right text-[12.5px] text-slate-600">
            <a href="/forgot" className="font-semibold text-brand-navy underline underline-offset-2">
              Forgot password? Reset it with an OTP
            </a>
            <span className="mt-0.5 block text-[11.5px] text-slate-500" lang="hi">
              पासवर्ड भूल गए? मोबाइल पर OTP से नया पासवर्ड बनाएँ।
            </span>
          </span>
        ) : (
          <span className="mt-2 block text-right text-[12.5px] text-slate-600">
            <a href={FORGOT_LINK} target="_blank" rel="noopener" className="font-semibold text-brand-navy underline underline-offset-2">
              Forgot password? Message our team on WhatsApp
            </a>
            <span className="mt-0.5 block text-[11.5px] text-slate-500" lang="hi">
              पासवर्ड भूल गए? WhatsApp पर टीम को लिखें, नया पासवर्ड मिल जाएगा।
            </span>
          </span>
        )}
      </label>

      {state && !state.ok && (
        <p role="alert" className="rounded-xl border border-red-300 bg-red-50 px-3.5 py-2.5 text-[13.5px] text-red-700">
          {state.error}
        </p>
      )}

      <button
        type="submit"
        disabled={pending || state?.ok === true}
        className="w-full rounded-xl bg-brand-navy px-4 py-3.5 text-[15.5px] font-bold text-white shadow-soft transition hover:bg-brand-deep active:translate-y-px disabled:opacity-60"
      >
        {pending || state?.ok ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}
