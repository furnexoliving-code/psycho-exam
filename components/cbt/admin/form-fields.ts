import type { CbtSection, CbtTest } from "@/lib/cbt/types";

/**
 * How two fields of the test's details form are written down. The form
 * prints them and the server reads them back, so both come from here and
 * cannot drift apart.
 */

/** What a wrong answer may cost: the short list the form offers, and the only values the server takes. */
export const NEGATIVE_CHOICES = [
  { value: "0", label: "Nothing (no negative marking)", negNum: 0, negDen: 1 },
  { value: "1/4", label: "1/4 of a mark", negNum: 1, negDen: 4 },
  { value: "1/3", label: "1/3 of a mark", negNum: 1, negDen: 3 },
  { value: "1/2", label: "1/2 of a mark", negNum: 1, negDen: 2 },
  { value: "1", label: "1 mark", negNum: 1, negDen: 1 },
] as const;

/** The choice a test's marking stands on. A marking set some other way is written as it is, so the form can show it. */
export function negativeValue(test: Pick<CbtTest, "negNum" | "negDen">): string {
  if (test.negNum <= 0) return "0";
  const found = NEGATIVE_CHOICES.find((c) => c.negNum > 0 && c.negNum * test.negDen === test.negNum * c.negDen);
  return found ? found.value : `${test.negNum}/${test.negDen}`;
}

/** The sections as the form's box shows them: one a line, "short name | English name | Hindi name". */
export function sectionsToText(sections: CbtSection[]): string {
  return sections.map((s) => `${s.key} | ${s.en} | ${s.hi}`).join("\n");
}

/** The most sections one test may have. */
const MAX_SECTIONS = 12;

/**
 * Reads the sections box back. A line with no bar in it is taken as the
 * English name alone, and its short name is made from it, so a setter who
 * types just "Mathematics" is not sent away. Throws, in plain words, on a
 * line that cannot be read.
 */
export function parseSections(text: string): CbtSection[] {
  const out: CbtSection[] = [];
  text.split(/\r?\n/).forEach((line, i) => {
    if (!line.trim()) return;
    const parts = line.split("|").map((part) => part.trim());
    const alone = parts.length === 1;
    const key = alone ? shortName(parts[0]) : parts[0].toLowerCase();
    const en = alone ? parts[0] : (parts[1] ?? "");
    const hi = alone ? "" : (parts[2] ?? "");
    const where = `Sections, line ${i + 1}`;
    if (!/^[a-z0-9-]{1,40}$/.test(key)) {
      throw new Error(`${where}: start the line with a short name in small English letters, digits or dashes, with no spaces. For example: maths | Mathematics | गणित`);
    }
    if (!en && !hi) throw new Error(`${where}: give the section a name after its short name. For example: maths | Mathematics | गणित`);
    if (en.length > 80 || hi.length > 80) throw new Error(`${where}: keep a section's name under 80 characters`);
    if (out.some((s) => s.key === key)) throw new Error(`${where}: the short name "${key}" is used twice`);
    out.push({ key, en, hi });
  });
  if (out.length > MAX_SECTIONS) throw new Error(`A test may have at most ${MAX_SECTIONS} sections`);
  return out;
}

/** "General Science" -> "general-science". */
function shortName(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40);
}
