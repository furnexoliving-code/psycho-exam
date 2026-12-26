import type { AdminHallRow } from "@/lib/hall/db";
import type { KindSettings } from "@/lib/hall/types";
import { LinesBox } from "./LinesBox";
import { heading, lead } from "./look";

/**
 * Section Controller, Test 5, the Personality Test: a statement in English
 * and in Hindi, which the student answers Y or N. It has no right answers,
 * so nothing on this form asks for one and nothing it saves holds one.
 */
export function YesNoForm({ slug, settings, rows }: { slug: string; settings: KindSettings; rows: AdminHallRow[] }) {
  return (
    <div>
      <h2 className={heading}>Statements</h2>
      <p className="mt-2 rounded border border-gray-300 bg-gray-50 px-3 py-2 text-[12px] font-semibold text-gray-800">
        This test has no right or wrong answers. Nothing is marked. The student&apos;s choices are saved.
      </p>
      <p className={`mt-2 ${lead}`}>
        One statement per line, in two parts parted by | : the statement in English, then the same statement in Hindi. The student sees the two choices Y and N beside every
        statement; you do not type them.
      </p>
      <p className="mt-1 mb-3 text-[11px] text-gray-500">A paste from a spreadsheet with two columns (English, Hindi) works too.</p>
      <LinesBox
        slug={slug}
        shape="yesno"
        settings={settings}
        rows={rows}
        noun="statement"
        boxRows={8}
        placeholder="In my free time, I like to read books. | खाली समय में मुझे किताबें पढ़ना पसंद है।"
        fileNote="# One statement per line: statement in English | statement in Hindi"
      />
    </div>
  );
}
