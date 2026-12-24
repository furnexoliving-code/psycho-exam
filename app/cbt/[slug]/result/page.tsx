import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { CbtResultView } from "@/components/cbt/CbtResultView";
import { NoPrint } from "@/components/NoPrint";
import { requireUser } from "@/lib/auth";
import { RANK_MIN } from "@/lib/cbt/rules";
import { pick } from "@/lib/cbt/score";
import { findPublishedTest, isUuid, latestFinishedAttempt, loadAttempt, loadKey, loadPaper, questionShares, standingOf } from "@/lib/cbt/store";
import type { CbtAttempt, CbtStanding } from "@/lib/cbt/types";
import { gateOf, studentScope } from "@/lib/series/student";
import { photoUrlOf } from "@/lib/photo";

/** The window's title on a result: the test's name, then Result. */
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const test = await findPublishedTest(slug);
  return { title: `${test?.titleEn ?? "CBT Practice Test"} · Result | KAUTILYA CLASSES`, robots: { index: false, follow: false } };
}

/**
 * The result of one attempt: the marks, where they stand, and every
 * question with what was chosen, what was right and why.
 *
 * This is the one page that hands the answer key to a browser, so it
 * settles three things first: who is signed in, that the attempt is their
 * own, and that it is closed. An attempt still open is sent back to the
 * test, and the key is not read.
 */
export default async function CbtResultPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ a?: string | string[] }>;
}) {
  const [{ slug }, { a }] = await Promise.all([params, searchParams]);
  const profile = await requireUser(isUuid(a) ? `/cbt/${slug}/result?a=${a}` : `/cbt/${slug}/result`);
  const own = await findPublishedTest(slug);
  if (!own) notFound();
  const door = `/cbt/${own.slug}`;
  // Where the student pages read the test series, the test goes by its name in this student's series.
  const scope = await studentScope(profile);
  const gate = scope ? await gateOf(scope, "cbt", own.id) : null;
  const test = gate?.title ? { ...own, titleEn: gate.title, titleHi: gate.titleHi ?? gate.title } : own;

  // The attempt the address names, or else the last one handed in. Both
  // are read with the account's id, so nobody opens another's result.
  const attempt = isUuid(a) ? await loadAttempt(a, profile.id) : await latestFinishedAttempt(profile.id, test.id);
  if (!attempt || attempt.testId !== test.id) redirect(door);
  if (!attempt.submittedAt || !attempt.marks) redirect(`${door}/exam`);

  // Only now, with a closed attempt of this student's in hand, is the key read.
  const [questions, answerKey, standing, shares] = await Promise.all([
    loadPaper(test),
    loadKey(test),
    attempt.ranked ? standingOf(test.id, attempt.marks.score) : null,
    // How the other students did on each question: of all of them together, so nothing of any one student.
    questionShares(test),
  ]);
  // A result drawn without its questions would look like a paper with
  // none. Saying the page failed, with its Try again, beats that.
  if (questions.length === 0 || Object.keys(answerKey).length === 0) throw new Error("The paper of a CBT result could not be read");

  return (
    <NoPrint>
      <CbtResultView
        student={{ name: profile.full_name || "Candidate", photoUrl: photoUrlOf(profile) }}
        test={test}
        questions={questions}
        answerKey={answerKey}
        attempt={attempt}
        marks={attempt.marks}
        standing={standing}
        standingNote={standingNoteOf(attempt, standing)}
        shares={shares}
      />
    </NoPrint>
  );
}

/** Why an attempt shows no rank, in the language it was sat in; null when it shows one. */
function standingNoteOf(attempt: CbtAttempt, standing: CbtStanding | null): string | null {
  if (standing) return null;
  if (attempt.late) {
    return pick(attempt.lang, "This attempt was handed in after the time was up, so it is not ranked.", "यह प्रयास समय समाप्त होने के बाद जमा हुआ, इसलिए इसे रैंक में नहीं गिना गया।");
  }
  if (!attempt.ranked) {
    return pick(attempt.lang, "Only your first attempt at a test is ranked. This is a later attempt, so it has no rank.", "रैंक केवल पहले प्रयास की बनती है। यह बाद का प्रयास है, इसलिए इसकी रैंक नहीं है।");
  }
  return pick(
    attempt.lang,
    `Your rank will show here once ${RANK_MIN} students have been ranked on this test.`,
    `जब इस टेस्ट में ${RANK_MIN} विद्यार्थियों की रैंक बन जाएगी, तब आपकी रैंक यहाँ दिखेगी।`,
  );
}
