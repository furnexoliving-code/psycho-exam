"use client";

import { useActionState, useEffect, useState } from "react";
import Link from "@/components/Link";
import { resetPassword, type ResetResult } from "./actions";
import type { OtpChannel } from "@/lib/otp";

const field = "w-full rounded-xl border border-slate-300 bg-white px-3.5 py-3 text-[15.5px] text-slate-900 placeholder:text-slate-400 focus:border-brand-royal focus:outline-none focus:ring-2 focus:ring-brand-royal/25";
const label = "mb-1.5 block text-[13.5px] font-bold text-slate-800";

export function ForgotForm({ channels }: { channels: OtpChannel[] }) {
  const [state, formAction, pending] = useActionState<ResetResult | null, FormData>(resetPassword, null);
  // Held here: the form is sent twice, and the number must stay typed.
  const [phone, setPhone] = useState("");
  const [askOtp, setAskOtp] = useState(false);
  useEffect(() => {
    if (state && !state.ok && state.otp !== undefined) setAskOtp(state.otp);
  }, [state]);

  if (state?.ok) {
    return (
      <div className="rounded-2xl border border-emerald-300 bg-emerald-50 p-5 text-[14.5px] leading-relaxed text-emerald-900">
        <p className="font-bold">✅ Your password is changed.</p>
        <p className="mt-1" lang="hi">
          पासवर्ड बदल गया। अब नए पासवर्ड से साइन इन करें।
        </p>
        <Link href="/login" className="mt-4 inline-block rounded-xl bg-brand-navy px-5 py-2.5 text-[14px] font-bold text-white transition hover:bg-brand-deep">
          Sign in →
        </Link>
      </div>
    );
  }

  return (
    <form action={formAction} className="space-y-4">
      {/* Never shown; a script that fills every field is refused. */}
      <input type="text" name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden="true" />
      {/* Enter in a field presses a form's first button: with a code asked for, that must be this one, not "send again". */}
      {askOtp && <button type="submit" tabIndex={-1} aria-hidden="true" className="hidden" />}

      <label className="block">
        <span className={label}>
          Mobile number <span className="text-red-600">*</span>
        </span>
        <input name="phone" value={phone} onChange={(e) => setPhone(e.target.value)} readOnly={askOtp} type="tel" inputMode="numeric" autoComplete="username" autoFocus required maxLength={15} placeholder="10-digit mobile number" className={field} />
      </label>

      {askOtp && (
        <>
          <p className="rounded-xl border border-brand-royal/30 bg-brand-mist px-3.5 py-2.5 text-[13px] leading-relaxed text-slate-700">
            If this number has a student account, an OTP has been sent to it {state && !state.ok && state.via === "whatsapp" ? "on WhatsApp" : "by SMS"}. It is valid for 5 minutes.
            <span className="mt-0.5 block" lang="hi">
              अगर इस नंबर का अकाउंट है तो OTP भेजा गया है। 5 मिनट तक मान्य।
            </span>
          </p>
          <label className="block">
            <span className={label}>
              OTP <span className="text-red-600">*</span>
            </span>
            <input name="otp" type="text" inputMode="numeric" autoComplete="one-time-code" autoFocus maxLength={6} pattern="[0-9]{6}" placeholder="6-digit OTP" className={`${field} tracking-[0.3em]`} />
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className={label}>
                New password <span className="text-red-600">*</span>
              </span>
              <input name="password" type="password" autoComplete="new-password" minLength={6} className={field} />
            </label>
            <label className="block">
              <span className={label}>
                Confirm password <span className="text-red-600">*</span>
              </span>
              <input name="confirm" type="password" autoComplete="new-password" minLength={6} className={field} />
            </label>
          </div>
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-[12.5px]">
            {channels.map((c) => (
              <button key={c} type="submit" name="resend" value={c} disabled={pending} className="font-semibold text-brand-navy underline underline-offset-2 disabled:opacity-60">
                {c === "whatsapp" ? "Send again on WhatsApp" : "Send again by SMS"}
              </button>
            ))}
            <button type="button" onClick={() => setAskOtp(false)} className="font-semibold text-slate-600 underline underline-offset-2">
              Change the number
            </button>
          </div>
        </>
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
        <button type="submit" disabled={pending} className="w-full rounded-xl bg-brand-navy px-4 py-3.5 text-[15.5px] font-bold text-white shadow-soft transition hover:bg-brand-deep active:translate-y-px disabled:opacity-60">
        {pending ? "Please wait…" : askOtp ? "Set the new password" : "Send OTP"}
      </button>
      )}
    </form>
  );
}
