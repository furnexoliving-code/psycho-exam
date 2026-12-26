import type { HallQuestion } from "@/lib/hall/paper";

/**
 * Metro, Test 1: the one line of a question on the Test Screen, the name
 * of a station, as the hall prints it. The letters follow it on the same
 * line.
 */
export function MemoryQuestion({ question }: { question: HallQuestion }): React.ReactElement {
  return <span className="min-w-[56px] shrink-0 whitespace-nowrap text-[16px] font-bold leading-none text-[#111]">{question.prompt.en}</span>;
}
