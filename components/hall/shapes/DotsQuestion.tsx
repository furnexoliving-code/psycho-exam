import { dotsPrompt } from "@/lib/hall/shapes";
import type { HallQuestion } from "@/lib/hall/paper";

/**
 * Section Controller, Test 2: the one line of a question, "Number of 5 dot
 * group / 5 बिंदु समूह की संख्या", as the official booklet prints it beside
 * its grid. The ten radios stand under it.
 */
export function DotsQuestion({ question }: { question: HallQuestion }): React.ReactElement {
  const stimulus = question.stimulus;
  const words = stimulus.t === "dots" ? dotsPrompt(stimulus.size) : question.prompt;
  return (
    <p className="whitespace-nowrap text-[16px] leading-[1.3] text-[#111]">
      {words.en} / <span lang="hi">{words.hi}</span>
    </p>
  );
}
