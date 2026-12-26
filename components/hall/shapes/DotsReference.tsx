import type { HallPaper } from "@/lib/hall/paper";
import { mapPicture } from "./RouteReference";

/** The fixed line above every grid of the Concentration Test: the task, in the words of the test's own instructions. */
export const DOTS_LINE = "Find the number of groups of 5, 6 and 7 dots in the grid shown below (नीचे दिए गए ग्रिड में 5, 6 और 7 बिंदुओं वाले समूहों की संख्या ज्ञात करें)";

/**
 * How wide a grid is drawn at most, in pixels. A grid holds some thirty
 * small groups of dots that have to be told apart, so it is given the room
 * of its pane on a desktop; a picture made larger to stay sharp is not
 * drawn wider than this.
 */
const GRID_WIDTH = 640;

/** Section Controller, Test 2, left pane: the fixed line, then the grid of one group. */
export function DotsReference({ paper, group }: { paper: HallPaper; group?: number }): React.ReactElement {
  const picture = mapPicture(paper, group);
  return (
    <div>
      <p className="text-[15px] leading-[1.5] text-[#111]">{DOTS_LINE}</p>
      {picture ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={picture} alt={group === undefined ? "The grid" : `Grid ${group}`} className="mt-3 block h-auto select-none" style={{ maxWidth: `min(${GRID_WIDTH}px, 100%)` }} draggable={false} />
      ) : (
        <p className="mt-3 text-[13px] italic text-[#6b6b6b]">This grid has no picture yet.</p>
      )}
    </div>
  );
}
