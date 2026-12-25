import type { AdminHallRow } from "@/lib/hall/db";
import type { KindSettings } from "@/lib/hall/types";
import { LinesBox } from "./LinesBox";
import { heading, lead } from "./look";

/**
 * Test 5, the Personality Test: a statement and its three choices, in
 * English and in Hindi. It has no right answers, so nothing on this form
 * asks for one and nothing it saves holds one.
 */
export function StatementForm({ slug, settings, rows }: { slug: string; settings: KindSettings; rows: AdminHallRow[] }) {
  return (
    <div>
      <h2 className={heading}>Statements</h2>
      <p className="mt-2 rounded border border-gray-300 bg-gray-50 px-3 py-2 text-[12px] font-semibold text-gray-800">
        This test has no right or wrong answers. Nothing is marked. The student&apos;s choices are saved.
      </p>
      <p className={`mt-2 ${lead}`}>
        One statement per line, in eight parts parted by | : the statement in English and its choices A, B, C; then the statement in Hindi and its choices A, B, C.
      </p>
      <p className="mt-1 mb-3 text-[11px] text-gray-500">A paste from a spreadsheet with eight columns works too.</p>
      <LinesBox
        slug={slug}
        shape="statement"
        settings={settings}
        rows={rows}
        noun="statement"
        boxRows={7}
        placeholder="I like to plan my day. | Yes | Sometimes | No | मुझे अपने दिन की योजना बनाना पसंद है। | हाँ | कभी-कभी | नहीं"
        fileNote="# One statement per line: statement in English | A | B | C | statement in Hindi | A | B | C"
      />
    </div>
  );
}
