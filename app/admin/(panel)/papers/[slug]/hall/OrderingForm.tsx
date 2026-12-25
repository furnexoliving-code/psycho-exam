import type { AdminHallRow } from "@/lib/hall/db";
import type { KindSettings } from "@/lib/hall/types";
import { LinesBox } from "./LinesBox";
import { heading, lead } from "./look";

/**
 * Test 4, the Information Ordering Test: a test figure, the crosses of the
 * four boxes and five answer figures to a question. The portal runs the
 * figure through the boxes with the paper's own Table 1 and finds the
 * answer; every good line is drawn at once as the student will see it.
 */
export function OrderingForm({ slug, settings, rows }: { slug: string; settings: KindSettings; rows: AdminHallRow[] }) {
  return (
    <div>
      <h2 className={heading}>Questions: one line each</h2>
      <p className={lead}>
        One question per line: the number of the test figure (1 to 12); then for the boxes A, B, C and D three places each, X where the box has a cross and - where it has none
        (top, middle, bottom); then the five answer figures in the order they are printed.
      </p>
      <p className="mt-1 mb-3 text-[11px] text-gray-500">
        Put a bar | between the three parts. The numbers of the figures are those of Table 2, shown above under Settings of this test. The portal works the answer out with
        Table 1 of this paper.
      </p>
      <LinesBox
        slug={slug}
        shape="ordering"
        settings={settings}
        rows={rows}
        placeholder="6 | XXX -XX XX- X-X | 8 6 2 7 3"
        draw
        fileNote="# One question per line: test figure | the crosses of boxes A B C D (X or -, top middle bottom) | the five answer figures"
      />
    </div>
  );
}
