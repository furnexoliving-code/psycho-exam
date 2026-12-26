import type { HallQuestion } from "@/lib/hall/paper";

/** How wide one figure of a strip is drawn in the hall, in pixels: a strip of five is 482 wide. */
const FIGURE_WIDTH = 96.4;

/**
 * Test 1: the strip of figures, which is a picture the owner uploads.
 *
 * It is shown at its own size, but never wider than its column and never
 * wider than the hall shows a strip of that many figures. The owner is
 * asked for a wide picture (about 1440 by 300) so that it stays sharp on a
 * good screen; shown at that full size it would be three times the hall's
 * and would push the radios off the line.
 */
export function StripQuestion({ question }: { question: HallQuestion }): React.ReactElement {
  if (!question.image) return <p className="text-[13px] italic text-[#6b6b6b]">This question has no picture yet.</p>;
  const figures = Math.min(6, Math.max(2, question.options.length || 5));
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={question.image}
      alt={`The ${figures} figures of this question, ${typeof question.options[0] === "string" ? "lettered" : "numbered"} ${question.options[0] ?? 1} to ${question.options[question.options.length - 1] ?? figures}`}
      className="block h-auto min-w-0 select-none"
      style={{ maxWidth: `min(100%, ${Math.round(FIGURE_WIDTH * figures)}px)` }}
      draggable={false}
    />
  );
}
