"use client";

import { useActionState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { signUp, type SignUpResult } from "./actions";

const field = "w-full rounded-xl border border-slate-300 bg-white px-3.5 py-3 text-[15.5px] text-slate-900 placeholder:text-slate-400 focus:border-brand-royal focus:outline-none focus:ring-2 focus:ring-brand-royal/25";
const label = "mb-1.5 block text-[13.5px] font-bold text-slate-800";

export function SignUpForm({ next }: { next: string }) {
  const router = useRouter();
  const [state, formAction, pending] = useActionState<SignUpResult | null, FormData>(signUp, null);

  useEffect(() => {
    if (state?.ok) {
      router.push(next);
      router.refresh();
    }
  }, [state, next, router]);

  return (
    <form action={formAction} className="space-y-4">
      {/* Never shown; a script that fills every field is refused. */}
      <input type="text" name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden="true" />

      <label className="block">
        <span className={label}>
          Full name <span className="text-red-600">*</span>
        </span>
        <input name="full_name" type="text" autoComplete="name" autoFocus required maxLength={60} placeholder="As on your ID" className={field} />
      </label>

      <label className="block">
        <span className={label}>
          Mobile number <span className="text-red-600">*</span>
        </span>
        <input name="phone" type="tel" inputMode="numeric" autoComplete="tel" required maxLength={15} placeholder="10-digit mobile number" className={field} />
        <span className="mt-1.5 block text-[12px] text-slate-500">This becomes your login ID. यही आपकी लॉगिन ID होगी।</span>
      </label>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className={label}>
            Password <span className="text-red-600">*</span>
          </span>
          <input name="password" type="password" autoComplete="new-password" required minLength={6} className={field} />
        </label>
        <label className="block">
          <span className={label}>
            Confirm password <span className="text-red-600">*</span>
          </span>
          <input name="confirm" type="password" autoComplete="new-password" required minLength={6} className={field} />
        </label>
      </div>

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
        {pending || state?.ok ? "Creating your account…" : "Create account · free"}
      </button>
      <p className="text-center text-[12px] text-slate-500">
        By creating an account you agree to the <a href="/terms" className="font-semibold underline underline-offset-2">Terms</a> and <a href="/privacy" className="font-semibold underline underline-offset-2">Privacy Policy</a>.
      </p>
    </form>
  );
}
