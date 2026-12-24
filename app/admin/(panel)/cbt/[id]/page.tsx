import { notFound } from "next/navigation";
import { requireEditor } from "@/lib/auth";
import { loadTestForAdmin, type CbtAdminTest } from "@/lib/cbt/admin-store";
import { buildSnapshot } from "@/lib/cbt/snapshot";
import { AdminNotice } from "@/components/admin/AdminNotice";
import { CbtEditorView } from "@/components/cbt/admin/CbtEditorView";

/** Forty seconds for this page's actions (a sheet of two hundred questions, a publish), as the admin layout allows; the default is fifteen. */
export const maxDuration = 40;

export default async function CbtEditorPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ edit?: string | string[] }> }) {
  const [{ id }, { edit }] = await Promise.all([params, searchParams]);
  // On the page itself, not only in the layout, which a request can skip.
  const who = await requireEditor(`/admin/cbt/${id}`);

  let loaded: CbtAdminTest | null = null;
  let error: string | undefined;
  try {
    loaded = await loadTestForAdmin(id);
  } catch (e) {
    error = e instanceof Error ? e.message : String(e);
  }
  if (error) return <AdminNotice error={error} />;
  if (!loaded) notFound();

  // What stops the draft going out, worked out here on the server from the saved questions: the same check publishing makes.
  const { problems, warnings } = buildSnapshot(loaded.drafts, loaded.test.sections);
  return (
    <CbtEditorView
      test={loaded.test}
      drafts={loaded.drafts}
      problems={problems}
      warnings={warnings}
      unpublishedChanges={loaded.unpublishedChanges}
      isAdmin={who.role === "admin"}
      topics={loaded.topics}
      answersChanged={loaded.answersChanged}
      // The review page sends the setter here with one question to open.
      editId={typeof edit === "string" && loaded.drafts.some((q) => q.id === edit) ? edit : null}
    />
  );
}
