import { notFound } from "next/navigation";
import { MockDoorView } from "@/components/student/MockDoorView";
import { photoUrlOf } from "@/lib/photo";
import { requireUser } from "@/lib/auth";
import { currentMockStep, latestMockResult, loadMock, mockAttemptsUsed, mockStatus } from "@/lib/wt/mock";
import { leaveMock } from "../actions";
import { examSettings } from "@/lib/settings";
import { accessFor, canSitMock } from "@/lib/packages";

/**
 * The door to a Full Mock: what it holds, how long it runs, what is left,
 * and the Start button. A sitting already open shows Continue instead.
 * This file loads and checks; components/student/MockDoorView.tsx draws.
 */
export default async function MockPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ error?: string; left?: string }> }) {
  const { slug } = await params;
  const { error, left } = await searchParams;
  const who = await requireUser(`/mock/${slug}`);
  const loaded = await loadMock(slug);
  if (!loaded || !loaded.mock.isPublished) notFound();
  const { mock, papers } = loaded;

  const [current, used, latest, access] = await Promise.all([
    currentMockStep(who.id),
    mockAttemptsUsed(mock.id, who.id),
    latestMockResult(mock.id, who.id),
    accessFor(who.id, who.role),
  ]);
  const inPackage = canSitMock(access, mock);
  const status = mockStatus(mock);
  const exam = await examSettings();
  const inThis = current && current.mock.id === mock.id ? current : null;
  const inOther = current && current.mock.id !== mock.id ? current : null;
  const spent = mock.maxAttempts !== null && used >= mock.maxAttempts;

  return (
    <MockDoorView
      slug={slug}
      profile={{ full_name: who.full_name, photoUrl: photoUrlOf(who) }}
      mock={mock}
      papers={papers}
      used={used}
      latest={latest}
      inPackage={inPackage}
      status={status}
      exam={exam}
      inThis={inThis}
      inOther={inOther}
      spent={spent}
      error={error}
      left={left}
      leaveAction={leaveMock}
    />
  );
}
