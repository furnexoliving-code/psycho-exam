import type { TestSeries } from "@/lib/series/types";

/**
 * What a package opens the old way (by its kind and exam), worked out from
 * plain values so it can be checked without a database. The student pages
 * ask these while they have not moved to the test series, and the panel
 * asks the same ones to say what the move would change.
 */

/** The exams whose practice papers are open, and the exams whose Full Mocks are. */
export interface OpenExams {
  sectional: Set<string>;
  full: Set<string>;
}

/**
 * What running packages open: a sectional package the practice papers of
 * its exam, a full package its Full Mocks, a combo both. A custom package
 * opens the sections ticked for it: said here the way the old pages ask,
 * as the exam (the series) whose practice papers or Full Mocks it opens.
 * Without the series (`tree` or `ticks` null) a custom package opens
 * nothing.
 */
export function opensOldWay(
  packages: readonly { id: string; kind: string; exam: string }[],
  tree: readonly Pick<TestSeries, "slug" | "archived" | "sections">[] | null,
  ticks: Readonly<Record<string, readonly string[]>> | null,
): OpenExams {
  const sectional = new Set<string>();
  const full = new Set<string>();
  const custom: string[] = [];
  for (const p of packages) {
    if (p.kind === "sectional" || p.kind === "combo") sectional.add(p.exam);
    if (p.kind === "full" || p.kind === "combo") full.add(p.exam);
    if (p.kind === "custom") custom.push(p.id);
  }
  if (custom.length && tree && ticks) {
    const where = new Map<string, { exam: string; holds: string }>();
    for (const series of tree) {
      if (series.archived) continue;
      for (const section of series.sections) if (!section.archived) where.set(section.id, { exam: series.slug, holds: section.holds });
    }
    for (const id of custom) {
      for (const sectionId of ticks[id] ?? []) {
        const at = where.get(sectionId);
        if (at?.holds === "paper") sectional.add(at.exam);
        if (at?.holds === "mock") full.add(at.exam);
      }
    }
  }
  return { sectional, full };
}

export function canPractice(access: { all: boolean; sectional: ReadonlySet<string> }, exam: string): boolean {
  return access.all || access.sectional.has(exam);
}

export function canSitMock(access: { all: boolean; full: ReadonlySet<string> }, mock: { exam: string; isFree: boolean }): boolean {
  return access.all || mock.isFree || access.full.has(mock.exam);
}

/** True when what the student holds opens the paid CBT tests: any package still running. The admin opens everything. */
export function holdsPackage(access: { all: boolean; sectional: ReadonlySet<string>; full: ReadonlySet<string> }): boolean {
  return access.all || access.sectional.size > 0 || access.full.size > 0;
}
