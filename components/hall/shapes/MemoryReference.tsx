import type { HallPaper, HallQuestion } from "@/lib/hall/paper";
import { groupOf } from "@/lib/hall/types";
import { mapPicture } from "./RouteReference";

/**
 * How wide a map of the Memory Test is drawn at most, in pixels: the room
 * of its pane on a desktop. A picture made larger to stay sharp is not
 * drawn wider than this.
 */
export const MEMORY_MAP_WIDTH = 640;

/** The picture of the Memory Screen of one part: every question of a part carries the same one, so the first that has it gives it. */
export function studyPicture(paper: HallPaper, group?: number): string | null {
  // Named with their own type: the paper's list is typed as two lists at once, and the plain one would win.
  const questions: HallQuestion[] = paper.questions;
  for (const question of questions) {
    const stimulus = question.stimulus;
    if (stimulus.t !== "memory" || (group !== undefined && groupOf(stimulus) !== group)) continue;
    if (stimulus.study) return stimulus.study;
  }
  return null;
}

/** "Part 1" for the first part of the paper, whatever number the part was stored under. */
export function partNumber(paper: HallPaper, group?: number): number {
  const questions: HallQuestion[] = paper.questions;
  const groups: number[] = [];
  for (const question of questions) {
    const own = groupOf(question.stimulus);
    if (own !== null && !groups.includes(own)) groups.push(own);
  }
  const at = group === undefined ? 0 : groups.indexOf(group);
  return at < 0 ? 1 : at + 1;
}

/** Metro, Test 1, left pane of the Test Screen: the heading of the part, then the map with letters in place of the names. */
export function MemoryReference({ paper, group }: { paper: HallPaper; group?: number }): React.ReactElement {
  const picture = mapPicture(paper, group);
  const part = partNumber(paper, group);
  return (
    <div>
      <p className="text-[16px] font-bold leading-[1.5] text-[#111]">
        Test Screen Part {part} / <span lang="hi">परीक्षण स्क्रीन भाग {part}</span>
      </p>
      {picture ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={picture} alt={`The map of part ${part} with letters in place of the names of the stations`} className="mt-3 block h-auto select-none" style={{ maxWidth: `min(${MEMORY_MAP_WIDTH}px, 100%)` }} draggable={false} />
      ) : (
        <p className="mt-3 text-[13px] italic text-[#6b6b6b]">This part has no Test Screen picture yet.</p>
      )}
    </div>
  );
}
