import { notFound } from "next/navigation";
import { MockDoorView } from "@/components/student/MockDoorView";
import { photoUrlOf } from "@/lib/photo";
import { requireUser } from "@/lib/auth";
import { currentMockStep, latestMockResult, loadMock, mockAttemptsUsed, mockStatus } from "@/lib/wt/mock";
import { leaveMock } from "../actions";
import { examSettings } from "@/lib/settings";
import { accessFor, canSitMock } from "@/lib/packages";
import { gateOf, opensOn, studentScope } from "@/lib/series/student";
import { HallMockDoorView } from "@/components/hall/lists/HallMockDoorView";
import { otherExam } from "@/lib/exam/others";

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
  const { papers } = loaded;

  // Where the student pages read the test series, the mock opens by where
  // it is placed: free there, or in a section a package of theirs opens.
  const scope = await studentScope(who);
  const [current, used, latest, access, gate] = await Promise.all([
    currentMockStep(who.id),
    mockAttemptsUsed(loaded.mock.id, who.id),
    latestMockResult(loaded.mock.id, who.id),
    scope ? null : accessFor(who.id, who.role),
    scope ? gateOf(scope, "mock", loaded.mock.id) : null,
  ]);
  // In a series the mock goes by its name there, and is free as the series marks it.
  const mock = gate ? { ...loaded.mock, name: gate.title ?? loaded.mock.name, isFree: gate.free } : loaded.mock;
  const inPackage = gate ? gate.open : canSitMock(access!, mock);
  const shut =
    gate && !gate.open
      ? gate.door === "later" && gate.opensAt
        ? { title: `This Full Mock opens on ${opensOn(gate.opensAt)}.`, hindi: "यह फुल मॉक उस दिन खुलेगा।", href: "/mocks", link: "See the other Full Mocks" }
        : gate.door === "locked"
          ? { title: gate.offer ? `This Full Mock opens with ${gate.offer.name} (${gate.offer.price}).` : "This Full Mock opens with a package.", hindi: "यह फुल मॉक पैकेज के साथ खुलता है। पैकेज और कीमत देखें।", href: gate.offer?.href ?? "/packages", link: "See packages and prices" }
          : { title: "This Full Mock is not in your test series.", hindi: "यह फुल मॉक आपकी टेस्ट सीरीज़ में नहीं है।", href: "/mocks", link: "See your Full Mocks" }
      : undefined;
  const status = mockStatus(mock);
  const exam = await examSettings();
  const inThis = current && current.mock.id === mock.id ? current : null;
  const inOther = current && current.mock.id !== mock.id ? current : null;
  const spent = mock.maxAttempts !== null && used >= mock.maxAttempts;

  // A mock of another exam (Station Master) has its own door. It reaches
  // students only through the test series: where the pages do not read the
  // series, a student finds nothing at this address (a sitting already open
  // may still be continued or left). Everything below is ALP's, as it was.
  const other = otherExam(mock.exam);
  if (other) {
    if (!scope && who.role === "student" && !inThis) notFound();
    return (
      <HallMockDoorView
        slug={slug}
        exam={other}
        profile={{ full_name: who.full_name, photoUrl: photoUrlOf(who) }}
        mock={mock}
        papers={papers}
        used={used}
        latest={latest}
        open={inPackage}
        shut={shut}
        status={status}
        inThis={inThis}
        inOther={inOther}
        spent={spent}
        error={error}
        left={left}
        leaveAction={leaveMock}
      />
    );
  }

  return (
    <MockDoorView
      slug={slug}
      profile={{ full_name: who.full_name, photoUrl: photoUrlOf(who) }}
      mock={mock}
      papers={papers}
      used={used}
      latest={latest}
      inPackage={inPackage}
      shut={shut}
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
