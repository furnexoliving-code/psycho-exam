import { notFound, redirect } from "next/navigation";
import { MockBegin } from "@/components/MockBegin";
import { requireUser } from "@/lib/auth";
import { photoUrlOf } from "@/lib/photo";
import { currentMockStep, loadMock, mockAttemptsUsed, mockStatus } from "@/lib/wt/mock";
import { HallMockBegin } from "@/components/hall/HallMockBegin";
import { otherExam } from "@/lib/exam/others";
import { studentScope } from "@/lib/series/student";

/**
 * The general instructions and the declaration before a Full Mock's first
 * test, as the hall shows them. A sitting already open skips straight to
 * the test it is on; a mock that cannot be started goes back to its door,
 * which says why.
 */
export default async function MockBeginPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const who = await requireUser(`/mock/${slug}/begin`);
  const loaded = await loadMock(slug);
  if (!loaded || !loaded.mock.isPublished) notFound();
  const { mock, papers } = loaded;

  const current = await currentMockStep(who.id);
  if (current && current.mock.id === mock.id) redirect(`/test/${current.paper.slug}`);
  if (current) redirect(`/mock/${slug}`);

  const used = await mockAttemptsUsed(mock.id, who.id);
  const spent = mock.maxAttempts !== null && used >= mock.maxAttempts;
  if (mockStatus(mock) !== "live" || spent) redirect(`/mock/${slug}`);

  // A mock of another exam (Station Master): that exam's own instructions
  // and declaration. It reaches students only through the test series.
  if (otherExam(mock.exam)) {
    if (who.role === "student" && !(await studentScope(who))) notFound();
    return <HallMockBegin slug={slug} exam={mock.exam} restMin={mock.gapMin} candidate={who.full_name || "Candidate"} photoUrl={photoUrlOf(who)} />;
  }

  return <MockBegin slug={slug} candidate={who.full_name || "Candidate"} rollNo={who.roll_no || ""} photoUrl={photoUrlOf(who)} />;
}
