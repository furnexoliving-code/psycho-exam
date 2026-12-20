"use client";

import { useState } from "react";
import { SaveForm } from "@/components/admin/SaveForm";
import { RowForm } from "@/components/admin/RowForm";
import { PendingButton } from "@/components/admin/PendingButton";
import { removeMyPhoto, updateMyPhoto } from "@/app/dashboard/actions";
import { BlockTitle, BTN_NAVY, CARD } from "@/components/student/ui";

/**
 * SaveForm and RowForm are shared with the admin panel, so the line each
 * prints after a save is dressed from here, as a soft green or red note,
 * and not inside them.
 */
const SAVED_NOTE =
  "[&>div:last-child>span]:rounded-xl [&>div:last-child>span]:px-3 [&>div:last-child>span]:py-2 [&>div:last-child>span:not([role])]:bg-emerald-50 [&>div:last-child>span[role=alert]]:bg-rose-50";
const REMOVED_NOTE =
  "[&>span]:mt-1.5 [&>span]:rounded-xl [&>span]:px-3 [&>span]:py-2 [&>span]:text-[13px] [&>span:not([role])]:bg-emerald-50 [&>span[role=alert]]:bg-rose-50";

/**
 * The student's photo, as the exam header will show it. Upload or replace
 * it here; the mobile number is read-only
 * for the student, as the institute set it.
 */
export function PhotoCard({ photoUrl, name, phone }: { photoUrl: string | null; name: string; phone: string }) {
  const [preview, setPreview] = useState<string | null>(null);
  const shown = preview ?? photoUrl;

  return (
    <section className={`${CARD} h-full p-5 sm:p-6`}>
      <BlockTitle emoji="📷" title="Photo" hindi="फ़ोटो" />
      <div className="mt-4 flex items-center gap-4">
        {/* The white edge and the shadow make the frame read as a passport print; the picture inside keeps its 84 by 96. */}
        <div className="flex h-[104px] w-[92px] shrink-0 items-center justify-center overflow-hidden rounded-[5px] border-4 border-white bg-[#dfe6ee] shadow-lift ring-1 ring-brand-line">
          {shown ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={shown} alt="" className="h-full w-full object-cover" />
          ) : (
            <svg viewBox="0 0 48 48" className="h-[64px] w-[64px]" aria-hidden="true">
              <circle cx="24" cy="17" r="10" fill="#8fa3b8" />
              <path d="M6 46c2-12 10-16 18-16s16 4 18 16z" fill="#8fa3b8" />
            </svg>
          )}
        </div>
        <dl className="min-w-0 flex-1 text-[14.5px]">
          <dt className="text-[12px] font-bold uppercase tracking-wide text-gray-500">Name</dt>
          <dd className="break-words font-bold leading-snug text-brand-ink">{name}</dd>
          {phone && (
            <>
              <dt className="mt-2 text-[12px] font-bold uppercase tracking-wide text-gray-500">Mobile</dt>
              <dd className="tabular-nums text-brand-ink">{phone}</dd>
            </>
          )}
        </dl>
      </div>
      <p className="mt-4 text-[13px] leading-relaxed text-gray-600">
        Your photo appears in the exam header, as in the hall. A passport-style photo looks best.
        <span className="block" lang="hi">आपकी फ़ोटो परीक्षा हेडर में दिखेगी, परीक्षा हॉल की तरह। पासपोर्ट जैसी फ़ोटो सबसे अच्छी लगती है।</span>
      </p>
      <SaveForm action={updateMyPhoto} submitLabel={photoUrl ? "Replace photo" : "Upload photo"} className={`mt-4 ${SAVED_NOTE}`} buttonClassName={`${BTN_NAVY} disabled:opacity-60`}>
        <div className="rounded-xl border border-dashed border-[#c3cde0] bg-brand-mist p-3">
          <input
            type="file"
            name="photo"
            accept="image/jpeg,image/png,image/webp"
            required
            onChange={(e) => {
              const f = e.target.files?.[0];
              setPreview(f ? URL.createObjectURL(f) : null);
            }}
            className="block w-full cursor-pointer text-[13px] text-gray-700 file:mr-3 file:cursor-pointer file:rounded-xl file:border file:border-[#c3cde0] file:bg-white file:px-4 file:py-3 file:text-[13.5px] file:font-bold file:text-brand-navy hover:file:bg-[#e9effd]"
          />
          <span className="mt-2 block text-[12.5px] leading-relaxed text-gray-600">JPG, PNG or WEBP, under 2 MB. A passport-style photo looks best.</span>
        </div>
      </SaveForm>
      {photoUrl && (
        <RowForm action={removeMyPhoto} className={`mt-1 flex flex-col items-start ${REMOVED_NOTE}`}>
          <PendingButton pendingLabel="Removing…" confirm="Remove your photo?" className="-ml-3 inline-flex min-h-[44px] items-center rounded-xl px-3 text-[13.5px] font-bold text-rose-700 transition hover:bg-rose-50 disabled:opacity-60">
            Remove photo
          </PendingButton>
        </RowForm>
      )}
    </section>
  );
}
