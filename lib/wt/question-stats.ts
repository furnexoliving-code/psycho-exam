import type { OptionValue } from "./types";

/** How a batch fared on one question. */
export interface QuestionStat {
  id: string;
  position: number;
  promptEn: string;
  topic: string;
  answer: OptionValue;
  /** Attempts that answered this question at all. */
  attempted: number;
  correct: number;
  /** Correct as a share of those who attempted it, not of the whole batch. */
  accuracy: number;
  /** Attempts that left it blank. */
  skipped: number;
  /** The wrong option chosen most often, and how often — the telling mistake. */
  topWrong: { option: OptionValue; count: number } | null;
  /**
   * Set when the answer is worth a second look: one wrong option was chosen
   * clearly more often than the right one, by enough students to mean
   * something. The key may be wrong, or the question misleading.
   */
  doubt: boolean;
}

/** Fewer answers than this say nothing about a key. */
export const DOUBT_MIN_ANSWERS = 20;

/**
 * Whether a question's answer is worth a second look: of at least twenty
 * students who answered, a wrong option leads the right one by a tenth of
 * them (and never by fewer than three), so a question merely split down
 * the middle is not flagged.
 */
export function isDoubtful(attempted: number, correct: number, topWrong: number): boolean {
  return attempted >= DOUBT_MIN_ANSWERS && topWrong - correct >= Math.max(3, attempted / 10);
}

/**
 * Works out, question by question, how a batch did.
 *
 * Accuracy is measured over the candidates who ANSWERED the question, so a
 * question everybody skipped does not look like a question everybody failed —
 * those need different teaching. The skipped count is reported beside it so
 * the difference stays visible.
 */
export function questionStats(
  questions: { id: string; position: number; promptEn: string; topic: string; answer: OptionValue }[],
  responses: Record<string, OptionValue>[],
): QuestionStat[] {
  return questions
    .map((q) => {
      let attempted = 0;
      let correct = 0;
      const wrongTally = new Map<OptionValue, number>();

      for (const sheet of responses) {
        const chosen = sheet[q.id];
        if (typeof chosen !== "number" && typeof chosen !== "string") continue;

        attempted++;
        if (chosen === q.answer) correct++;
        else wrongTally.set(chosen, (wrongTally.get(chosen) ?? 0) + 1);
      }

      let topWrong: QuestionStat["topWrong"] = null;
      for (const [option, count] of wrongTally) {
        if (!topWrong || count > topWrong.count) topWrong = { option, count };
      }

      return {
        ...q,
        attempted,
        correct,
        accuracy: attempted === 0 ? 0 : (correct / attempted) * 100,
        skipped: responses.length - attempted,
        topWrong,
        doubt: isDoubtful(attempted, correct, topWrong?.count ?? 0),
      };
    })
    // Weakest first: the point of the page is what to reteach. Questions
    // nobody answered sort last rather than first, since 0% of nothing is not
    // evidence of difficulty.
    .sort((a, b) =>
      a.attempted === 0 || b.attempted === 0
        ? a.attempted === b.attempted
          ? a.position - b.position
          : b.attempted - a.attempted
        : a.accuracy - b.accuracy,
    );
}
