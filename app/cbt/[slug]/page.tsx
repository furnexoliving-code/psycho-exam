import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CbtIntroView } from "@/components/cbt/CbtIntroView";
import { requireUser } from "@/lib/auth";
import { MAX_ATTEMPTS } from "@/lib/cbt/rules";
import { attemptsOf, findPublishedTest, mayOpen } from "@/lib/cbt/store";
import type { CbtPastAttempt } from "@/lib/cbt/types";
import { photoUrlOf } from "@/lib/photo";

/** The window's title before a test: the test's own name. */
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const test = await findPublishedTest(slug);
  return { title: `${test?.titleEn ?? "CBT Practice Test"} | KAUTILYA CLASSES`, robots: { index: false, follow: false } };
}

/**
 * The page before a test starts: what the test holds, how it is marked,
 * what this student has done on it so far, and the button that starts or
 * resumes it. Nothing starts here; the exam page starts the clock.
 */
export default async function CbtIntroPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ full?: string | string[]; error?: string | string[] }>;
}) {
  const { slug } = await params;
  const profile = await requireUser(`/cbt/${slug}`);
  const test = await findPublishedTest(slug);
  if (!test) notFound();

  // The exam page sends a student back here with a word on why.
  const { full, error } = await searchParams;
  const notice = full === "1" ? "full" : error === "1" ? "error" : null;

  // Side by side: this student's attempts at this test (one read) and,
  // for a paid test only, what the student holds (one read).
  const [mine, open] = await Promise.all([attemptsOf(profile.id, test.id), mayOpen(test, profile)]);
  const past: CbtPastAttempt[] = mine.flatMap((a) => (a.submittedAt === null ? [] : [{ id: a.id, at: a.submittedAt, score: a.score, maxScore: a.maxScore, late: a.late, ranked: a.ranked }]));

  return (
    <CbtIntroView
      student={{ name: profile.full_name || "Candidate", photoUrl: photoUrlOf(profile) }}
      test={test}
      locked={!open}
      // An attempt whose time ran out while it was still open counts too:
      // the exam page hands it in, and without this the student would see
      // "no attempts left" with no way to close it.
      resume={mine.some((a) => a.submittedAt === null)}
      // Every attempt started counts, finished or not. These figures are for
      // the page's wording; the database applies the limit when a test starts.
      attemptsLeft={Math.max(0, MAX_ATTEMPTS - mine.length)}
      past={past}
      notice={notice}
    />
  );
}
