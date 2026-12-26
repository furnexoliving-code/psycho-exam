import type { HallPaper, HallQuestion } from "@/lib/hall/paper";
import { groupOf } from "@/lib/hall/types";

/** The fixed line above every map of the Spatial Scanning Test, as the hall prints it. */
export const ROUTE_LINE = "Find the shortest route from map (grid) as shown below (नक्शा (ग्रिड) को देखकर सबसे नजदीक का रास्ता तलाशे)";

/** The picture of one map (or of one grid of dots): every question of a group carries the same picture, so the first one that has it gives it. */
export function mapPicture(paper: HallPaper, group?: number): string | null {
  // Named with their own type: the paper's list is typed as two lists at once, and the plain one would win.
  const questions: HallQuestion[] = paper.questions;
  const ofMap = questions.filter((question) => groupOf(question.stimulus) !== null && (group === undefined || groupOf(question.stimulus) === group));
  return ofMap.find((question) => question.image)?.image ?? null;
}

/** How wide the hall draws a map, in pixels: about three fifths of its pane on a desktop. */
const MAP_WIDTH = 462;

/**
 * Test 3, left pane: the fixed line, then the map of one group.
 *
 * The map is shown at its own size, but never wider than the hall draws
 * it. A picture made large to stay sharp would otherwise fill the pane,
 * and the candidate would see less of the map at a time than in the hall
 * and scroll more to follow a route. On a phone the pane is narrower than
 * that, and the map is drawn as wide as the pane: a route can only be
 * followed on a map that is in view from side to side.
 */
export function RouteReference({ paper, group }: { paper: HallPaper; group?: number }): React.ReactElement {
  const picture = mapPicture(paper, group);
  return (
    <div>
      <p className="text-[15px] leading-[1.5] text-[#111]">{ROUTE_LINE}</p>
      {picture ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={picture} alt={group === undefined ? "The map" : `Map ${group}`} className="mt-3 block h-auto select-none" style={{ maxWidth: `min(${MAP_WIDTH}px, 100%)` }} draggable={false} />
      ) : (
        <p className="mt-3 text-[13px] italic text-[#6b6b6b]">This map has no picture yet.</p>
      )}
    </div>
  );
}
