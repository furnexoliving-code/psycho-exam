"use client";

import { useRef } from "react";
import { PhotoBox } from "@/components/wt/PhotoBox";
import { otherKind, otherTest } from "@/lib/exam/others";
import type { HallPaper } from "@/lib/hall/paper";
import { HallRails, HallShell, hallClock } from "./HallFrame";
import { MEMORY_MAP_WIDTH } from "./shapes/MemoryReference";

/**
 * The two screens of the Memory Test that hold no question: the Memory
 * Screen of a part (the map with the names of its stations, to be
 * memorised) and the interval between two parts.
 *
 * Both are laid out as the hall lays out its instruction screen: the grey
 * bar that names the test and the part, the picture under it, and at the
 * right the clock above the candidate's photo and name. Neither has a
 * button: the clock opens the next screen, as in the hall. Nothing here
 * knows about clocks or the server; HallExam says what to show.
 */
export function HallMemoryScreen({
  paper,
  top,
  candidateName,
  photoUrl,
  remainingSec,
  part,
  parts,
  picture,
  screen,
}: {
  paper: HallPaper;
  top?: React.ReactNode;
  candidateName: string;
  photoUrl: string | null;
  /** The seconds this screen still has. */
  remainingSec: number;
  /** The part on screen, counted from 1. In an interval: the part that comes next. */
  part: number;
  parts: number;
  /** The picture of the Memory Screen; null in an interval, and for a part that has none. */
  picture: string | null;
  screen: "study" | "gap";
}) {
  const body = useRef<HTMLDivElement | null>(null);
  const test = otherTest(otherKind(paper.category)?.test);
  const timer = (
    <span role="timer" className="whitespace-nowrap text-[13px] font-bold text-black md:text-[12px]">
      {screen === "study" ? "Instruction Timer" : "Time Left :"} {hallClock(remainingSec)}
    </span>
  );
  const bar = test ? `Group Instructions: Test ${test.order} - ${test.title} / ${test.hindi} (Part ${part})` : `Group Instructions (Part ${part})`;

  return (
    <HallShell paper={paper} top={top}>
      {/* A narrow screen has no room for the column at the right: the clock gets a row of its own. */}
      <div className="flex shrink-0 items-center gap-2 bg-[#d7dcdf] px-3 py-1.5 md:hidden">
        <PhotoBox photoUrl={photoUrl} size={28} />
        <span className="min-w-0 flex-1 truncate text-[13px] font-bold text-[#1e2428]">{candidateName}</span>
        {timer}
      </div>

      <div className="flex min-h-0 flex-1 border-b border-[#cdcdcd]">
        <main className="relative min-w-0 flex-1">
          <div ref={body} className="wt-scroll-host h-full pb-[12px] pr-[12px]">
            <div className="bg-white text-[15px] leading-[1.6] text-[#201f1d]">
              <div className="sticky top-0 z-10 bg-[#d7dcdf] px-4 py-[7px] text-center text-[17px] font-bold leading-snug text-[#1d2225] sm:text-[19px]">{bar}</div>
              {screen === "study" ? (
                <div className="px-4 pb-8 pt-4 sm:px-7">
                  <h2 className="text-center text-[18px] font-bold leading-snug text-black">
                    Memory Screen Part {part} / <span lang="hi">स्मृति स्क्रीन भाग {part}</span>
                  </h2>
                  {picture ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={picture} alt={`The map of part ${part} with the names of its stations`} className="mx-auto mt-4 block h-auto select-none" style={{ maxWidth: `min(${MEMORY_MAP_WIDTH}px, 100%)` }} draggable={false} />
                  ) : (
                    <p className="mt-4 text-center text-[13px] italic text-[#6b6b6b]">This part has no Memory Screen picture yet.</p>
                  )}
                </div>
              ) : (
                <div className="px-4 pb-8 pt-10 text-center sm:px-7">
                  <h2 className="text-[18px] font-bold leading-snug text-black">
                    Part {part - 1} is over. / <span lang="hi">भाग {part - 1} समाप्त हुआ।</span>
                  </h2>
                  <p className="mt-3 text-[16px] text-black">
                    The Memory Screen of Part {part} of {parts} opens in <span className="font-bold">{hallClock(remainingSec)}</span>.
                  </p>
                  <p className="mt-1 text-[16px] text-black" lang="hi">
                    भाग {part} की स्मृति स्क्रीन <span className="font-bold">{hallClock(remainingSec)}</span> में खुलेगी।
                  </p>
                </div>
              )}
            </div>
          </div>
          <HallRails target={body} />
        </main>
        <aside className="hidden w-[250px] shrink-0 flex-col border-l border-[#bbbbbb] md:flex">
          <div className="flex h-[40px] shrink-0 items-center bg-[#d7dcdf] px-3">{timer}</div>
          <div className="flex flex-col items-center px-3 pt-3">
            <PhotoBox photoUrl={photoUrl} size={96} />
            <p className="mt-2 max-w-full break-words text-center text-[16px] font-bold text-[#1e2428]">{candidateName}</p>
          </div>
        </aside>
      </div>

      <div className="flex min-h-[55px] shrink-0 flex-wrap items-center gap-x-4 gap-y-2 px-3.5 py-2">
        <p className="min-w-0 flex-1 text-[13px] leading-snug text-[#4a4a4a]">
          {screen === "study" ? "The Test Screen opens by itself when this time runs out." : "The next part opens by itself when this time runs out."}
          <span className="block sm:ml-2 sm:inline" lang="hi">
            {screen === "study" ? "समय समाप्त होते ही परीक्षण स्क्रीन स्वतः खुल जाएगी।" : "समय समाप्त होते ही अगला भाग स्वतः खुल जाएगा।"}
          </span>
        </p>
      </div>
    </HallShell>
  );
}
