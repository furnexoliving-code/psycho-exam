import type { HallQuestion } from "@/lib/hall/paper";

/**
 * Test 3: the one line of a route, "E to R -", in English only as the
 * hall prints it. The ten radios follow it on the same line.
 */
export function RouteQuestion({ question }: { question: HallQuestion }): React.ReactElement {
  const stimulus = question.stimulus;
  const text = stimulus.t === "route" ? `${stimulus.from} to ${stimulus.to} -` : question.prompt.en;
  return <span className="shrink-0 whitespace-nowrap text-[16px] leading-none text-[#111]">{text}</span>;
}
