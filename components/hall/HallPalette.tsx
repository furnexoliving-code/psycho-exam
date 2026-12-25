import type { PaletteStatus } from "@/lib/hall/instructions";

/** How many questions of a hall paper stand in each state of the palette. */
export interface PaletteCounts {
  answered: number;
  notAnswered: number;
  /** Only where the paper opens a page at a time (the Spatial Scanning Test): the questions of the maps still to come. */
  notVisited?: number;
}

/**
 * The palette's counts, worked out from the paper's own questions and never
 * from the size of the answer sheet: the sheet also carries a reserved entry
 * that is no answer. `shown` is how many questions the candidate has been
 * shown so far; leave it out for a paper that shows all of them at once.
 */
export function paletteCounts(questions: readonly { id: string }[], answers: Readonly<Record<string, unknown>>, shown?: number): PaletteCounts {
  const seen = shown === undefined ? questions.length : Math.min(Math.max(0, shown), questions.length);
  let answered = 0;
  for (const question of questions.slice(0, seen)) {
    const value = answers[question.id];
    if (value !== null && value !== undefined) answered += 1;
  }
  return shown === undefined ? { answered, notAnswered: seen - answered } : { answered, notAnswered: seen - answered, notVisited: questions.length - seen };
}

/**
 * One symbol of the palette with its number, as the hall draws the three:
 * a green badge with a pointed top, an orange-red badge with a pointed
 * bottom, and a grey square.
 */
export function PaletteSymbol({ status, count }: { status: PaletteStatus; count: number }) {
  if (status === "Not Visited") {
    return (
      <span className="flex h-[25px] w-[31px] shrink-0 items-center justify-center rounded-[4px] border border-[#a3a3a3] bg-[#d8d8d8] text-[13px] font-bold leading-none text-[#2b2b2b]">
        {count}
      </span>
    );
  }
  const answered = status === "Answered";
  return (
    <span className="relative flex h-[27px] w-[31px] shrink-0 items-center justify-center">
      <svg viewBox="0 0 31 27" className="absolute inset-0 h-full w-full" aria-hidden="true">
        <path
          d={answered ? "M1.5 8.5 L15.5 1.5 L29.5 8.5 V23 a2.5 2.5 0 0 1 -2.5 2.5 H4 a2.5 2.5 0 0 1 -2.5 -2.5 Z" : "M1.5 4 a2.5 2.5 0 0 1 2.5 -2.5 H27 a2.5 2.5 0 0 1 2.5 2.5 V18.5 L15.5 25.5 L1.5 18.5 Z"}
          fill={answered ? "#58a420" : "#c03000"}
          stroke={answered ? "#467f19" : "#9a2600"}
          strokeWidth="1"
        />
      </svg>
      <span className={`relative text-[13px] font-bold leading-none text-white ${answered ? "pt-[4px]" : "pb-[4px]"}`}>{count}</span>
    </span>
  );
}

/** The pale blue panel of symbols, each with its name beside it. The names are English only, as in the hall. */
export function PaletteLegend({ rows }: { rows: readonly { status: PaletteStatus; count: number }[] }) {
  return (
    <div className="inline-block bg-[#e5f6fe] px-2.5 py-1.5">
      {rows.map((row) => (
        <div key={row.status} className="flex items-center gap-3 py-[3px]">
          <PaletteSymbol status={row.status} count={row.count} />
          <span className="whitespace-nowrap font-exam text-[13px] leading-none text-[#4a4a4a]">{row.status}</span>
        </div>
      ))}
    </div>
  );
}

/**
 * The question palette of the test on screen: how many questions are
 * answered and how many are not, and in the Spatial Scanning Test also how
 * many have not been visited yet. The frame shows it while the mouse is on
 * the icon beside the test's name, or after a tap on it.
 */
export function HallPalette({ counts }: { counts: PaletteCounts }) {
  const rows: { status: PaletteStatus; count: number }[] = [
    { status: "Answered", count: counts.answered },
    { status: "Not Answered", count: counts.notAnswered },
  ];
  if (counts.notVisited !== undefined) rows.push({ status: "Not Visited", count: counts.notVisited });
  return (
    <div role="group" aria-label="Question palette" className="border border-[#b5d6e6] bg-[#e5f6fe] shadow-[0_4px_14px_rgba(0,0,0,0.18)]">
      <PaletteLegend rows={rows} />
    </div>
  );
}
