"use client";

import { useActionState, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { signUp, type SignUpResult } from "./actions";
import type { OtpChannel } from "@/lib/otp";
import type { PrepChoice } from "@/lib/series/student";
import { PrepFields } from "@/components/PrepFields";

const field = "w-full rounded-xl border border-slate-300 bg-white px-3.5 py-3 text-[15.5px] text-slate-900 placeholder:text-slate-400 focus:border-brand-royal focus:outline-none focus:ring-2 focus:ring-brand-royal/25";
const label = "mb-1.5 block text-[13.5px] font-bold text-slate-800";

export function SignUpForm({ next, channels = [], prep = [] }: { next: string; channels?: OtpChannel[]; prep?: PrepChoice[] }) {
  const router = useRouter();
  const [state, formAction, pending] = useActionState<SignUpResult | null, FormData>(signUp, null);
  // Held here, not in the fields alone: the form is sent twice when a
  // code is asked for, and what was typed must still be there.
  const [v, setV] = useState({ full_name: "", phone: "", password: "", confirm: "" });
  const set = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement>) => setV((old) => ({ ...old, [k]: e.target.value }));
  const [askOtp, setAskOtp] = useState(false);
  useEffect(() => {
    if (state && !state.ok && state.otp !== undefined) setAskOtp(state.otp);
  }, [state]);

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
      {/* Never shown; a script that fills every field is refused. */}
      <input type="text" name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden="true" />
      {/* Enter in a field presses a form's first button: with a code asked for, that must be this one, not "send again". */}
      {askOtp && <button type="submit" tabIndex={-1} aria-hidden="true" className="hidden" />}

      <label className="block">
        <span className={label}>
          Full name <span className="text-red-600">*</span>
        </span>
        <input name="full_name" value={v.full_name} onChange={set("full_name")} type="text" autoComplete="name" autoFocus required maxLength={60} placeholder="As on your ID" className={field} />
      </label>

      <label className="block">
        <span className={label}>
          Mobile number <span className="text-red-600">*</span>
        </span>
        <input name="phone" value={v.phone} onChange={set("phone")} readOnly={askOtp} type="tel" inputMode="numeric" autoComplete="tel" required maxLength={15} placeholder="10-digit mobile number" className={field} />
        <span className="mt-1.5 block text-[12px] text-slate-500">This becomes your login ID. यही आपकी लॉगिन ID होगी।</span>
      </label>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className={label}>
            Password <span className="text-red-600">*</span>
          </span>
          <input name="password" value={v.password} onChange={set("password")} type="password" autoComplete="new-password" required minLength={6} className={field} />
        </label>
        <label className="block">
          <span className={label}>
            Confirm password <span className="text-red-600">*</span>
          </span>
          <input name="confirm" value={v.confirm} onChange={set("confirm")} type="password" autoComplete="new-password" required minLength={6} className={field} />
        </label>
      </div>

      {/* Asked once there is more than one test series to choose from. */}
      {prep.length > 0 && <PrepFields choices={prep} required />}

      {askOtp && (
        <div className="rounded-xl border border-brand-royal/30 bg-brand-mist p-4">
          <label className="block">
            <span className={label}>
              OTP sent {state && !state.ok && state.via === "whatsapp" ? "on WhatsApp" : "by SMS"} to {v.phone} <span className="text-red-600">*</span>
            </span>
            <input name="otp" type="text" inputMode="numeric" autoComplete="one-time-code" autoFocus maxLength={6} pattern="[0-9]{6}" placeholder="6-digit OTP" className={`${field} tracking-[0.3em]`} />
            <span className="mt-1.5 block text-[12px] text-slate-500">Valid for 5 minutes. मैसेज में आया 6 अंकों का OTP लिखें।</span>
          </label>
          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[12.5px]">
            {channels.map((c) => (
              <button key={c} type="submit" name="resend" value={c} disabled={pending} className="font-semibold text-brand-navy underline underline-offset-2 disabled:opacity-60">
                {c === "whatsapp" ? "Send again on WhatsApp" : "Send again by SMS"}
              </button>
            ))}
            <button type="button" onClick={() => setAskOtp(false)} className="font-semibold text-slate-600 underline underline-offset-2">
              Change the number
            </button>
          </div>
        </div>
      )}

      {state && !state.ok && state.error && (
        <p role="alert" className="rounded-xl border border-red-300 bg-red-50 px-3.5 py-2.5 text-[13.5px] text-red-700">
          {state.error}
        </p>
      )}

      {!askOtp && channels.length > 1 ? (
        <div className="grid gap-3 sm:grid-cols-2">
          {channels.map((c) => (
            <button key={c} type="submit" name="channel" value={c} disabled={pending} className={c === "whatsapp" ? "w-full rounded-xl bg-emerald-600 px-4 py-3.5 text-[15px] font-bold text-white shadow-soft transition hover:bg-emerald-700 active:translate-y-px disabled:opacity-60" : "w-full rounded-xl bg-brand-navy px-4 py-3.5 text-[15px] font-bold text-white shadow-soft transition hover:bg-brand-deep active:translate-y-px disabled:opacity-60"}>
              {pending ? "Please wait…" : c === "whatsapp" ? "Get OTP on WhatsApp" : "Get OTP by SMS"}
            </button>
          ))}
        </div>
      ) : (
        <button
        type="submit"
        disabled={pending || state?.ok === true}
        className="w-full rounded-xl bg-brand-navy px-4 py-3.5 text-[15.5px] font-bold text-white shadow-soft transition hover:bg-brand-deep active:translate-y-px disabled:opacity-60"
      >
        {pending || state?.ok ? "Please wait…" : askOtp ? "Verify OTP and create account" : "Create account · free"}
      </button>
      )}
      <p className="text-center text-[12px] text-slate-500">
        By creating an account you agree to the <a href="/terms" className="font-semibold underline underline-offset-2">Terms</a> and <a href="/privacy" className="font-semibold underline underline-offset-2">Privacy Policy</a>.
      </p>
    </form>
  );
}
