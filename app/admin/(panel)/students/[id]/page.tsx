import { notFound } from "next/navigation";
import { mayOpen, requireStudents } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { photoUrlOf } from "@/lib/photo";
import { attemptsFor } from "@/lib/wt/history";
import { batteryProgress } from "@/lib/wt/progress";
import { mockResultsFor } from "@/lib/wt/mock";
import { STAGES } from "@/lib/wt/plan";
import { examSettings } from "@/lib/settings";
import { enrollmentsOf, listAllPackages } from "@/lib/packages";
import { tScoresOf } from "@/lib/wt/cohorts";
import { listPublishedPapers } from "@/lib/wt/db";
import { isAlpKind } from "@/lib/exam";
import { HallAttemptsBlock } from "@/components/hall/lists/HallAttemptsBlock";
import { batteryOf } from "@/lib/wt/series";
import { StudentDetailView } from "@/components/admin/StudentDetailView";
import { seriesTree } from "@/lib/series/store";

/** One student's page: the data, then the view. */
export default async function StudentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const profile = await requireStudents(`/admin/students/${id}`);
  const supabase = createAdminClient();
  const { data: row } = await supabase.from("profiles").select("*").eq("id", id).maybeSingle();
  if (!row || row.role !== "student") notFound();
  const student = {
    valid_until: null,
    photo_path: null,
    last_seen_at: null,
    session_id: null,
    ...row,
  } as {
    id: string;
    full_name: string;
    roll_no: string;
    phone: string;
    created_at: string;
    is_active: boolean;
    valid_until: string | null;
    photo_path: string | null;
    last_seen_at: string | null;
    session_id: string | null;
    prep_exams?: string[] | null;
    trade?: string | null;
  };
  // What they said they are preparing for, by the series' names (read only when they said something).
  const said = student.prep_exams ?? [];
  const seriesNames = said.length > 0 ? new Map(((await seriesTree().catch(() => null)) ?? []).map((s) => [s.slug, s.name])) : new Map<string, string>();

  const [progress, attempts, mocks, held, packages, exam, papers, noteRow] = await Promise.all([
    batteryProgress(id),
    attemptsFor(id, 1000),
    mockResultsFor(id, 50),
    enrollmentsOf(id),
    listAllPackages(),
    examSettings(),
    listPublishedPapers(),
    // Until supabase/admin-note.sql has been run there is no table: no note.
    supabase.from("student_notes").select("note").eq("user_id", id).maybeSingle(),
  ]);
  const idBySlug = new Map(papers.map((p) => [p.slug, p.id]));
  // The T-score each attempt earns today, from the cached cohorts.
  const ts = await tScoresOf(
    attempts.map((a) => ({
      paperId: idBySlug.get(a.paperSlug) ?? "",
      marks: a.marks,
      total: a.total,
    })),
  );

  return (
    <>
    <StudentDetailView
      admin={mayOpen(profile.role, "admin")}
      s={{
        id: student.id,
        fullName: student.full_name || "",
        rollNo: student.roll_no || "",
        phone: student.phone || "",
        createdAt: student.created_at,
        isActive: student.is_active,
        validUntil: student.valid_until,
        photoUrl: photoUrlOf(student, "full"),
        lastSeenAt: student.last_seen_at,
        note: (noteRow.data?.note as string | undefined) ?? "",
        hasDevice: Boolean(student.session_id),
        preparing: said.map((slug) => seriesNames.get(slug) ?? slug),
        trade: student.trade ?? "",
        now: Date.now(),
        progress,
        // ALP's part of the page: an attempt on a paper of another exam is not counted under an ALP test.
        attempts: attempts
          .map((a, i) => ({
            ...a,
            battery: batteryOf(a.category),
            t: ts[i] ?? null,
          }))
          .filter((a) => isAlpKind(a.category)),
        mocks,
        enrollments: held ?? [],
        packages,
        stages: {
          pass: exam.passT,
          average: STAGES.average,
          target: exam.targetT,
        },
      }}
    />
    {/* Papers of another exam (Station Master), in a block of their own under ALP's part. */}
    <HallAttemptsBlock attempts={attempts} admin={mayOpen(profile.role, "admin")} />
    </>
  );
}
