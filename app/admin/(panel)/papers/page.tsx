import { requireEditor } from "@/lib/auth";
import { isAlpKind } from "@/lib/exam";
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
  // One tab an exam. ALP's tab holds ALP's papers only: every paper there was before Station Master.
  const alp = papers.filter((p) => isAlpKind(p.category));
  const asm = papers.filter((p) => !isAlpKind(p.category));
  return (
    <>
      <ExamTabs current={exam === "asm" ? "asm" : "alp"} alp={alp.length} asm={asm.length} />
      {exam === "asm" ? (
        <HallPapersAdminView papers={asm} error={error} saved={saved} />
      ) : (
        <PapersAdminView papers={alp} hidden={hidden} isAdmin={who.role === "admin"} error={error} saved={saved} />
      )}
    </>
  );
}
