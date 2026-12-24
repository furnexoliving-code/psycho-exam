import { redirect } from "next/navigation";
import { StudentHeader } from "@/components/StudentHeader";
import { PhotoCard } from "@/components/PhotoCard";
import { NameForm } from "@/components/NameForm";
import { ChangePassword } from "@/components/ChangePassword";
import { isConfigured, panelHome, requireUser } from "@/lib/auth";
import { prepChoices, studentScope } from "@/lib/series/student";
import { PrepForm } from "@/components/PrepForm";
import { photoUrlOf } from "@/lib/photo";
import Link from "@/components/Link";
import { formatDate } from "@/lib/format-time";
import { enrollmentActive, enrollmentsOf, KIND_LABEL } from "@/lib/packages";
import { BlockTitle, BTN_GO, CARD, LINK_GO, PAGE, PageBand, Pill, Stat, StatRow, WRAP } from "@/components/student/ui";

/**
 * The student's own page: photo, name and password are theirs to change;
 * the mobile number is the institute's and shown as it stands.
 */
export default async function ProfilePage() {
  if (!isConfigured()) redirect("/dashboard");
  const profile = await requireUser("/profile");
  // For the header: which test series are this student's (null: the old way).
  await studentScope(profile);
  if (profile.role !== "student" && profile.role !== "admin") redirect(panelHome(profile.role));
  const name = profile.full_name || "Candidate";
  const enrollments = (await enrollmentsOf(profile.id)) ?? [];
  // "Which exam are you preparing for?": on the page once there is more than one test series.
  const exams = await prepChoices();
  // The band counts the rows the packages card lists below, by the same test its pills use.
  const running = enrollments.filter((e) => enrollmentActive(e)).length;
  const lapsed = enrollments.length - running;

  return (
    <div className={PAGE}>
      <StudentHeader name={name} active="profile" photoUrl={photoUrlOf(profile)} />
      <PageBand
        emoji="👤"
        eyebrow={
          <>
            My profile{" "}
            <span className="text-[12px] font-semibold normal-case tracking-normal text-blue-200" lang="hi">
              / मेरी प्रोफ़ाइल
            </span>
          </>
        }
        title={<span className="break-words">{name}</span>}
        text={
          <>
            Your photo, name and password are yours to change. The mobile number is set by the institute.
            {profile.phone && (
              <span className="mt-3 flex min-h-[36px] w-fit items-center gap-2 rounded-full bg-white/10 py-1 pl-1.5 pr-4 text-[13px] font-semibold text-blue-100 ring-1 ring-white/20">
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white text-[14px]" aria-hidden="true">
                  📱
                </span>
                Mobile
                <span className="text-[14px] font-extrabold tabular-nums text-white">{profile.phone}</span>
              </span>
            )}
          </>
        }
        action={
          enrollments.length > 0 && (
            <div className="w-full sm:w-[300px] md:w-[390px]">
              <StatRow count={3}>
                <Stat emoji="🎫" value={enrollments.length} label="My packages" hindi="मेरे पैकेज" />
                <Stat emoji="✅" value={running} label="Active" hindi="चालू" tone="green" />
                <Stat emoji="⌛" value={lapsed} label="Expired" hindi="समाप्त" tone={lapsed > 0 ? "red" : "gray"} />
              </StatRow>
            </div>
          )
        }
      />
      <main className={`${WRAP} flex-1 py-6 sm:py-8`}>
        <div className="grid gap-4 md:grid-cols-2">
          <section id="photo" className="min-w-0 scroll-mt-4 md:col-span-1">
            <PhotoCard photoUrl={photoUrlOf(profile, "full")} name={name} phone={profile.phone || ""} />
          </section>

          <div className="flex min-w-0 flex-col gap-4">
            <section id="name" className={`scroll-mt-4 ${CARD} p-5 sm:p-6`}>
              <BlockTitle emoji="✏️" title="Name" hindi="नाम" />
              <div className="mt-4">
                <NameForm name={profile.full_name || ""} />
              </div>
            </section>

            <section className={`${CARD} flex-1 p-5 sm:p-6`}>
              <BlockTitle emoji="📱" title="Account" hindi="खाता" />
              <dl className="mt-4 grid grid-cols-[120px_1fr] gap-y-2 text-[14.5px]">
                <dt className="text-gray-600">Mobile</dt>
                <dd className="font-bold tabular-nums text-brand-ink">{profile.phone || "—"}</dd>
              </dl>
              <p className="mt-3 text-[13px] leading-relaxed text-gray-600">
                To change the mobile number, ask at the institute.
                <span className="block" lang="hi">मोबाइल नंबर बदलवाने के लिए संस्थान से संपर्क करें।</span>
              </p>
            </section>
          </div>
        </div>

        {exams.length > 0 && (
          <section id="exams" className={`mt-4 scroll-mt-4 ${CARD} p-5 sm:p-6`}>
            <BlockTitle emoji="🎯" title="Preparing for" hindi="किसकी तैयारी" />
            <div className="mt-4">
              <PrepForm choices={exams} picked={profile.prep_exams ?? []} trade={profile.trade ?? ""} />
            </div>
          </section>
        )}

        <section id="password" className="scroll-mt-4">
          {profile.phone && <ChangePassword phone={profile.phone} />}
        </section>

        <section id="packages" className={`mt-4 scroll-mt-4 ${CARD} p-5 sm:p-6`}>
          <BlockTitle emoji="🎫" title="My packages" hindi="मेरे पैकेज" count={enrollments.length || undefined} />
          {enrollments.length === 0 ? (
            <div className="mt-4 flex flex-col items-start gap-3 rounded-xl bg-brand-mist p-4 ring-1 ring-brand-line sm:flex-row sm:items-center sm:justify-between">
              <p className="flex items-start gap-2.5 text-[14.5px] font-semibold leading-relaxed text-brand-ink">
                <span aria-hidden="true">🎁</span>
                No package yet: the free Full Mock is open.
              </p>
              <Link href="/packages" className={`${BTN_GO} shrink-0`}>See packages and prices</Link>
            </div>
          ) : (
            <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {enrollments.map((e) => (
                <li key={e.id} className={`flex min-w-0 flex-col gap-1 rounded-xl border p-4 text-[13.5px] ${enrollmentActive(e) ? "border-brand-line bg-brand-mist" : "border-gray-200 bg-gray-50"}`}>
                  <span className="break-words text-[15px] font-extrabold leading-snug text-brand-ink">{e.package.name}</span>
                  <span className="text-gray-600">{KIND_LABEL[e.package.kind]}</span>
                  <Pill tone={enrollmentActive(e) ? "green" : "red"} className="mt-2 self-start !py-1 !text-[12.5px]">
                    <span aria-hidden="true">{enrollmentActive(e) ? "✅" : "⌛"}</span>
                    {enrollmentActive(e) ? (e.expiresAt ? `Active till ${formatDate(e.expiresAt)}` : "Active · no expiry") : `Expired ${formatDate(e.expiresAt as string)}`}
                  </Pill>
                </li>
              ))}
            </ul>
          )}
          <Link href="/packages" className={`${LINK_GO} mt-2 min-h-[44px]`}>All packages →</Link>
        </section>
      </main>
    </div>
  );
}
