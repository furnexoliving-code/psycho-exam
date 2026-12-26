import { requireEditor } from "@/lib/auth";
import { examOfKind, isAlpKind } from "@/lib/exam";
import { OTHER_EXAMS, otherExam } from "@/lib/exam/others";
import { hiddenBatteries } from "@/lib/wt/visibility";
import { listPapersForAdmin } from "@/lib/wt/db";
import { ExamTabs } from "./ExamTabs";
import { HallPapersAdminView } from "./HallPapersAdminView";
import { PapersAdminView } from "./PapersAdminView";

/** Forty seconds for this page's actions, as the admin layout allows; the default is fifteen. */
export const maxDuration = 40;

export default async function TestPapersPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; saved?: string; exam?: string }>;
}) {
  // On the page itself, not only in the layout, which a request can skip.
  const who = await requireEditor("/admin/papers");
  const [papers, { error, saved, exam }, hidden] = await Promise.all([
    listPapersForAdmin(),
    searchParams,
    hiddenBatteries(),
  ]);
  // One tab an exam. ALP's tab holds ALP's papers only: every paper there was before another exam came.
  const alp = papers.filter((p) => isAlpKind(p.category));
  const others = OTHER_EXAMS.map((other) => ({ exam: other, papers: papers.filter((p) => !isAlpKind(p.category) && examOfKind(p.category) === other.id) }));
  const open = others.find((other) => other.exam.id === otherExam(exam)?.id);
  return (
    <>
      <ExamTabs current={open ? open.exam.id : "alp"} alp={alp.length} others={others.map((other) => ({ id: other.exam.id, name: other.exam.short, count: other.papers.length }))} />
      {open ? (
        <HallPapersAdminView exam={open.exam} papers={open.papers} error={error} saved={saved} />
      ) : (
        <PapersAdminView papers={alp} hidden={hidden} isAdmin={who.role === "admin"} error={error} saved={saved} />
      )}
    </>
  );
}
