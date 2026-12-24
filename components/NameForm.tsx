"use client";

import { SaveForm } from "@/components/admin/SaveForm";
import { updateMyName } from "@/app/dashboard/actions";
import { BTN_NAVY } from "@/components/student/ui";

/**
 * SaveForm is shared with the admin panel, so the line it prints after a
 * save is dressed from here, as a soft green or red note, and not inside it.
 */
export const SAVED_NOTE =
  "[&>div:last-child>span]:rounded-xl [&>div:last-child>span]:px-3 [&>div:last-child>span]:py-2 [&>div:last-child>span:not([role])]:bg-emerald-50 [&>div:last-child>span[role=alert]]:bg-rose-50";

/** The student's own name, as the results and the exam header show it. */
export function NameForm({ name }: { name: string }) {
  return (
    <SaveForm action={updateMyName} submitLabel="Save name" className={SAVED_NOTE} buttonClassName={`${BTN_NAVY} disabled:opacity-60`}>
      <label className="block">
        <span className="mb-1.5 block text-[13px] font-bold text-brand-ink">Full name, as on your admit card</span>
        {/* 16px text: a smaller field makes an iPhone zoom the whole page when it is tapped. */}
        <input
          name="full_name"
          defaultValue={name}
          required
          minLength={2}
          maxLength={60}
          className="min-h-[48px] w-full max-w-md rounded-xl border border-gray-400 bg-white px-3.5 py-2.5 text-[16px] text-brand-ink focus:border-brand-royal focus:outline-none focus:ring-2 focus:ring-brand-royal/25"
        />
      </label>
      <p className="mt-1.5 text-[12.5px] leading-relaxed text-gray-600">Letters, spaces and dots only. Shown on your results and in the exam header.</p>
    </SaveForm>
  );
}
