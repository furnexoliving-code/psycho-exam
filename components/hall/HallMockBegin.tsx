"use client";

import { useRef, useState } from "react";
import { startMock } from "@/app/mock/actions";
import { PhotoBox } from "@/components/wt/PhotoBox";
import { PortalBanner } from "@/components/wt/PortalBanner";
import { ScrollRail } from "@/components/wt/ScrollRail";
import { otherExam } from "@/lib/exam/others";
import { generalInstructions } from "@/lib/hall/instructions";
import { HallGeneralInstructions } from "./HallGeneralInstructions";

/**
 * The two pages the hall of an exam other than ALP (Station Master) shows
 * before the first test: the exam's general instructions, then "Other
 * Important Instructions" with the box to tick and the button that begins.
 * Only the button starts the mock's sitting; reading costs nothing. ALP's
 * own two pages (components/MockBegin.tsx) are another file.
 */
export function HallMockBegin({ slug, exam, restMin, candidate, photoUrl = null }: { slug: string; exam: string; restMin: number; candidate: string; photoUrl?: string | null }) {
  const [page, setPage] = useState<1 | 2>(1);
  const [agreed, setAgreed] = useState(false);
  const body = useRef<HTMLDivElement | null>(null);
  const spec = otherExam(exam);
  const text = generalInstructions(exam, restMin);

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-white font-exam">
      <PortalBanner tag={spec?.banner.tag} strip={spec?.banner.strip} notice={spec?.banner.notice} badge={spec?.banner.badge} showInstructions={false} onGeneral={() => setPage(1)} />

      <div className="flex items-center justify-between border-b border-[#dcdcdc] bg-[#cfe3f5] px-5 py-2">
        <h1 className="text-[17px] font-bold text-[#333]">{page === 1 ? "Instructions" : "Other Important Instructions"}</h1>
        <div className="flex items-center gap-3">
          <PhotoBox photoUrl={photoUrl} size={40} />
          <div className="max-w-[180px] truncate text-[14px] font-semibold leading-tight text-gray-900">{candidate}</div>
        </div>
      </div>

      {page === 1 ? (
        <>
          <div className="relative min-h-0 flex-1">
            <div ref={body} className="wt-scroll-host h-full pr-[9px]">
              {text ? <HallGeneralInstructions text={text} /> : <p className="px-5 py-6 text-[15px] text-[#333]">This exam has no general instructions.</p>}
            </div>
            <ScrollRail target={body} axis="vertical" />
          </div>
          <div className="flex items-center justify-end border-t border-[#c9dcea] bg-[#e8f4fb] px-5 py-3">
            <button type="button" onClick={() => setPage(2)} className="rounded bg-[#2a7fc0] px-8 py-2.5 text-[14px] font-semibold text-white hover:bg-[#2470ab]">
              Next &gt;
            </button>
          </div>
        </>
      ) : (
        <form action={startMock} className="flex min-h-0 flex-1 flex-col">
          <input type="hidden" name="slug" value={slug} />
          <div className="min-h-0 flex-1 overflow-y-auto px-6 py-8">
            <div className="mx-auto max-w-3xl border-2 border-[#333] px-6 py-4 text-center">
              <p className="text-[22px] text-[#222]">Please tick the check box below to start the exam.</p>
              <p className="mt-1 text-[21px] text-[#222]" lang="hi">
                कृपया परीक्षण आरम्भ करने हेतु नीचे दिये चेक बाक्स को टिक करें।
              </p>
            </div>
          </div>
          <div className="border-t border-[#dcdcdc] px-5 py-4">
            <label className="flex items-start gap-3 text-[14px] leading-relaxed text-[#222]">
              <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} className="mt-1 h-4 w-4 shrink-0" />
              <span>
                <span className="block">I have read and understood the instructions and agree to adhere to them.</span>
                <span className="mt-1 block" lang="hi">
                  मैंने उक्त निर्देशों को ध्यानपूर्वक पढ़कर समझ लिया है तथा मैं उनका पूर्णतः पालन करने के लिए सहमत हूँ।
                </span>
              </span>
            </label>
            <div className="mt-4 flex items-center justify-between">
              <button type="button" onClick={() => setPage(1)} className="rounded border border-[#bbb] bg-white px-6 py-2.5 text-[14px] font-semibold text-[#333] hover:bg-gray-50">
                &lt; Previous
              </button>
              <button type="submit" disabled={!agreed} className="rounded bg-[#6fb6e6] px-8 py-2.5 text-[14px] font-semibold text-white hover:bg-[#5ea8dc] disabled:cursor-not-allowed disabled:opacity-50">
                I am ready to begin
              </button>
            </div>
          </div>
        </form>
      )}
    </div>
  );
}
