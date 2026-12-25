import type { AdminHallRow } from "@/lib/hall/db";
import type { KindSettings } from "@/lib/hall/types";
import { LinesBox } from "./LinesBox";
import { heading, lead } from "./look";

/**
 * Test 2, the Selective Attention Test: a row of digits and five numbers to
 * a question. The admin types no answer: the portal adds the odd digits and
 * finds the letter, in the browser as he types and again on the server.
 */
export function DigitsForm({ slug, settings, rows }: { slug: string; settings: KindSettings; rows: AdminHallRow[] }) {
  return (
    <div>
      <h2 className={heading}>Questions: one row of digits each</h2>
      <p className={lead}>
        One question per line: the row of digits, then the five numbers shown under A to E. The portal adds the odd digits itself and finds the right letter.
      </p>
      <p className="mt-1 mb-3 text-[11px] text-gray-500">
        Put a bar | between the row and the five numbers. Spaces inside the row are ignored; the five numbers may be parted by spaces or commas. Paste as many lines as you like.
      </p>
      <LinesBox
        slug={slug}
        shape="digits"
        settings={settings}
        rows={rows}
        placeholder="26142654262432642641426326426324262142624524212624 | 25 37 19 23 28"
        fileNote="# One question per line: the row of digits | the five numbers under A to E"
      />
    </div>
  );
}
