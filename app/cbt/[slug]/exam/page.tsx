import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { CbtExam } from "@/components/cbt/CbtExam";
import { NoPrint } from "@/components/NoPrint";
import { requireUser } from "@/lib/auth";
import { beginAttempt, findPublishedTest, loadPaper, mayOpen } from "@/lib/cbt/store";
import { photoUrlOf } from "@/lib/photo";

/** The window's title while a test is open: the test's own name. */
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const test = await findPublishedTest(slug);
  return { title: `${test?.titleEn ?? "CBT Practice Test"} | KAUTILYA CLASSES`, robots: { index: false, follow: false } };
}

/**
 * The test itself, on the whole screen: no site header, as in the hall.
 *
 * Opening this page starts the student's attempt, or joins the one
 * already running. The time left comes from the database's clock, so a
 * reload cannot rewind it and a second tab cannot buy a fresh one.
 *
 * Only the questions are handed to the screen. The answer key is not read
 * here at all: /api/cbt/submit marks the attempt on the server.
 */
export default async function CbtExamPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const profile = await requireUser(`/cbt/${slug}/exam`);
  const test = await findPublishedTest(slug);
  if (!test) notFound();
  const door = `/cbt/${test.slug}`;

  // Checked here, where the paper is handed over. The page before this one
  // shows a lock instead of Start, but this address can be typed.
  if (!(await mayOpen(test, profile))) redirect(door);

  // The paper before the attempt: an attempt must not start, and its clock
  // run, on a paper that could not be read.
  const questions = await loadPaper(test);
  if (questions.length === 0) redirect(`${door}?error=1`);

  const begun = await beginAttempt(profile.id, test);
  if (!begun) redirect(`${door}?error=1`);
  if ("refused" in begun) redirect(`${door}?full=1`);

  return (
    <NoPrint>
      <CbtExam
        test={test}
        questions={questions}
        attemptId={begun.attemptId}
        secondsLeft={begun.secondsLeft}
        student={{ name: profile.full_name || "Candidate", photoUrl: photoUrlOf(profile) }}
        resultHref={`${door}/result?a=${begun.attemptId}`}
      />
    </NoPrint>
  );
}
