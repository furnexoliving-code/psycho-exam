import { NextResponse } from "next/server";
import { getProfile } from "@/lib/auth";
import { cleanAnswers, markAttempt } from "@/lib/cbt/score";
import { findPublishedTestById, finishAttempt, isUuid, loadAttempt, loadKey, loadPaper } from "@/lib/cbt/store";
import type { CbtAttempt } from "@/lib/cbt/types";

/**
 * Takes in a CBT attempt: marks it on the server and closes it.
 *
 * The answer key must never reach a student's browser while their attempt
 * is still open: otherwise anyone can read it in a second tab and copy
 * every answer into the test still running. So the exam page is given the
 * questions alone, the options chosen come up here once, they are marked
 * against the key the server kept back, and the marks are written on the
 * attempt's own row. The browser is told where the result is, and no more.
 *
 * The rules that keep the key where it is:
 *
 *  - Only a signed-in student is answered, and only about their own
 *    attempt. It is read by its id and the account's id together, so an
 *    id copied from someone else finds nothing.
 *  - The reply carries no marks: not the score, not a verdict on any
 *    question, nothing worked out from the key. The result page hands
 *    those out, and it checks for itself that the attempt is closed
 *    before it reads the key.
 *  - An attempt is marked once, by the call that closes it. The database
 *    closes an attempt once; a second call for it writes nothing and is
 *    told the same address. Sending the sheet twice is harmless, and a
 *    better sheet sent afterwards changes nothing.
 *  - The sheet is cut to what a sheet may hold before it is kept: the
 *    paper's own question ids, options 0 to 3. A body past 64 KB is not
 *    read as a sheet at all, so a post cannot park megabytes on a row.
 *
 * Whether the attempt came in time, and whether it is the one that is
 * ranked, the database decides by its own clock. Nothing the browser says
 * decides either.
 *
 * When the database cannot be read or written the answer is 503 and
 * nothing is lost: the answers are still in the browser, and the exam
 * screen asks the student to send them again.
 */

/** Far above any real sheet: two hundred answers are about nine kilobytes. */
const MAX_BODY = 64 * 1024;

interface Body {
  attemptId?: unknown;
  answers?: unknown;
  lang?: unknown;
  /** How long the student spent, as the exam screen counted it. */
  secondsUsed?: unknown;
}

export async function POST(request: Request) {
  // Refused by its declared size before a byte is read, and again by its
  // real size: a body sent in pieces declares none.
  if (Number(request.headers.get("content-length")) > MAX_BODY) return refuse(413, "The answer sheet is too large");
  let raw: string;
  try {
    raw = await request.text();
  } catch {
    return refuse(400, "Malformed request");
  }
  if (raw.length > MAX_BODY) return refuse(413, "The answer sheet is too large");

  const body = parse(raw);
  if (!body) return refuse(400, "Malformed request");
  const attemptId = body.attemptId;
  if (!isUuid(attemptId)) return refuse(400, "attemptId is required");

  const profile = await getProfile();
  if (!profile) return refuse(401, "Sign in to hand in your test");

  let attempt: CbtAttempt | null;
  try {
    attempt = await loadAttempt(attemptId, profile.id);
  } catch {
    return busy();
  }
  if (!attempt) return refuse(404, "Attempt not found");

  // Only a published test is marked, with the key that was published.
  const test = await findPublishedTestById(attempt.testId);
  if (!test) return refuse(404, "Test not found");
  const resultHref = `/cbt/${test.slug}/result?a=${attempt.id}`;

  // Handed in already (a second tab, a button pressed twice, a reply that
  // was lost on the way): the first sheet stands, and the result is there.
  if (attempt.submittedAt) return NextResponse.json({ ok: true, resultHref });

  const [paper, key] = await Promise.all([loadPaper(test), loadKey(test)]);
  // A published test has both. Neither could be read just now, then, and
  // closing the attempt on an empty key would mark it nothing for good.
  if (paper.length === 0 || Object.keys(key).length === 0) return busy();

  const answers = cleanAnswers(
    body.answers,
    paper.map((q) => q.id),
  );
  const marks = markAttempt(paper, key, answers, test);
  const done = await finishAttempt({
    attemptId: attempt.id,
    userId: profile.id,
    answers,
    lang: body.lang === "hi" ? "hi" : "en",
    marks,
    secondsUsed: secondsOf(body.secondsUsed, test.durationMin * 60),
  });
  if (!done) return busy();

  // Closed by this call, or by another that got there first: either way
  // the attempt is in, and only its address goes back.
  return NextResponse.json({ ok: true, resultHref });
}

/** The body as an object, or null when it is not one. */
function parse(raw: string): Body | null {
  try {
    const value: unknown = JSON.parse(raw);
    return value && typeof value === "object" && !Array.isArray(value) ? (value as Body) : null;
  } catch {
    return null;
  }
}

/**
 * The time the browser says the test took, as whole seconds and never
 * longer than the test runs. A sheet that does not say is given the whole
 * time; the database then cuts either to the time really gone since the
 * attempt began.
 */
function secondsOf(raw: unknown, limitSec: number): number {
  if (typeof raw !== "number" || !Number.isFinite(raw)) return limitSec;
  return Math.min(limitSec, Math.max(0, Math.round(raw)));
}

function refuse(status: number, error: string) {
  return NextResponse.json({ error }, { status });
}

/** The database did not answer. The exam screen keeps the answers and asks the student to send them again. */
function busy() {
  return refuse(503, "Could not hand in the test just now. Please try again.");
}
