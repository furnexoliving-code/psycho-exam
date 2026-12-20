import type { CbtAnswers, Lang } from "@/lib/cbt/types";

/** What the exam screen hands in: the one request a test makes after it has started. */
export interface SubmitBody {
  attemptId: string;
  /** Every question that has an answer, the ones marked for review among them, as in the real exam. */
  answers: CbtAnswers;
  lang: Lang;
  secondsUsed: number;
}

/**
 * How long one try may take. A phone on a failing connection can leave a
 * request hanging for minutes; the student would sit before "Submitting"
 * with no button to press. Past this the try counts as failed and can be
 * made again. The server closes an attempt once and answers a second
 * sheet for it with the same address, so trying again is always safe.
 */
const TRY_MS = 30000;

/**
 * Hands the attempt in. Answers the address of the result, or null when
 * the attempt did not get in: no connection, no reply in time, or a
 * refusal from the server. The marks themselves never come back here.
 */
export async function submitAttempt(body: SubmitBody, fallbackHref: string): Promise<string | null> {
  const stop = new AbortController();
  const timer = window.setTimeout(() => stop.abort(), TRY_MS);
  try {
    const res = await fetch("/api/cbt/submit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: stop.signal,
    });
    if (!res.ok) return null;
    const reply = (await res.json()) as { ok?: unknown; resultHref?: unknown };
    if (reply.ok !== true) return null;
    return isOwnPath(reply.resultHref) ? reply.resultHref : fallbackHref;
  } catch {
    return null;
  } finally {
    window.clearTimeout(timer);
  }
}

/** A path on this site and nothing else: the browser is never sent to an address a reply merely names. */
function isOwnPath(value: unknown): value is string {
  return typeof value === "string" && /^\/(?![/\\])/.test(value);
}
