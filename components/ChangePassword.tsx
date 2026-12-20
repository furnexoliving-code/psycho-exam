"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { phoneToEmail } from "@/lib/phone";
import { BlockTitle, BTN_LINE, BTN_NAVY, CARD } from "@/components/student/ui";

/**
 * Lets a student set their own password.
 *
 * The current password is checked first — by signing in with it — so a
 * student who walks away from a shared PC without signing out does not hand
 * the next person the right to lock them out of their own account.
 */
export function ChangePassword({ phone }: { phone: string }) {
  const [open, setOpen] = useState(false);
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [again, setAgain] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);
    if (next.length < 6) return setMessage({ ok: false, text: "The new password must be at least 6 characters." });
    if (next !== again) return setMessage({ ok: false, text: "The two new passwords do not match." });
    if (next === current) return setMessage({ ok: false, text: "The new password is the same as the current one." });

    setBusy(true);
    const supabase = createClient();
    const { error: checkError } = await supabase.auth.signInWithPassword({
      email: phoneToEmail(phone),
      password: current,
    });
    if (checkError) {
      setMessage({ ok: false, text: "The current password is not right." });
      setBusy(false);
      return;
    }
    const { error } = await supabase.auth.updateUser({ password: next });
    setBusy(false);
    if (error) {
      setMessage({ ok: false, text: error.message });
      return;
    }
    setCurrent("");
    setNext("");
    setAgain("");
    setMessage({ ok: true, text: "Password changed. Use the new one from your next sign-in." });
  };

  // 16px text: a smaller field makes an iPhone zoom the whole page when it is tapped.
  const field =
    "min-h-[48px] w-full rounded-xl border border-gray-400 bg-white px-3.5 py-2.5 text-[16px] text-brand-ink focus:border-brand-royal focus:outline-none focus:ring-2 focus:ring-brand-royal/25";
  const label = "mb-1.5 block text-[13px] font-bold text-brand-ink";

  return (
    <section className={`mt-4 ${CARD} p-5 sm:p-6`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <BlockTitle emoji="🔑" title="Your password" hindi="आपका पासवर्ड" />
          <p className="mt-2 text-[13px] leading-relaxed text-gray-600">Change the password you sign in with.</p>
        </div>
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          className={BTN_LINE}
        >
          {open ? "Close" : "Change password"}
        </button>
      </div>

      {open && (
        <form onSubmit={submit} className="mt-5 grid gap-4 border-t border-brand-line pt-5 sm:grid-cols-3">
          <label className="block">
            <span className={label}>Current password</span>
            <input type="password" value={current} onChange={(e) => setCurrent(e.target.value)} autoComplete="current-password" required className={field} />
          </label>
          <label className="block">
            <span className={label}>New password</span>
            <input type="password" value={next} onChange={(e) => setNext(e.target.value)} autoComplete="new-password" minLength={6} required className={field} />
          </label>
          <label className="block">
            <span className={label}>New password again</span>
            <input type="password" value={again} onChange={(e) => setAgain(e.target.value)} autoComplete="new-password" minLength={6} required className={field} />
          </label>

          <div className="flex flex-wrap items-center gap-3 sm:col-span-3">
            <button
              type="submit"
              disabled={busy}
              className={`${BTN_NAVY} disabled:opacity-60`}
            >
              {busy ? "Saving…" : "Save new password"}
            </button>
            {message && (
              <p
                role={message.ok ? "status" : "alert"}
                className={`flex items-start gap-2 rounded-xl px-3.5 py-2.5 text-[13.5px] font-semibold leading-snug ${message.ok ? "bg-emerald-50 text-emerald-800" : "bg-rose-50 text-rose-800"}`}
              >
                <span aria-hidden="true">{message.ok ? "✅" : "⚠️"}</span>
                {message.text}
              </p>
            )}
          </div>
        </form>
      )}
    </section>
  );
}
