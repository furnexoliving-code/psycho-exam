import { notFound } from "next/navigation";
import { requireEditor } from "@/lib/auth";
import { loadReview, type ReviewLoad } from "@/lib/cbt/review";
import { AdminNotice } from "@/components/admin/AdminNotice";
import { CbtReviewSetup, CbtReviewView } from "@/components/cbt/admin/review/CbtReviewView";

/** Marking a test's attempts again walks them a stretch at a time; each stretch may take this long. */
export const maxDuration = 40;

export const metadata = { title: "Review a CBT test" };

export default async function CbtReviewPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  // On the page itself, not only in the layout, which a request can skip.
  await requireEditor(`/admin/cbt/${id}/review`);

  let loaded: ReviewLoad | null = null;
  let error: string | undefined;
  try {
    loaded = await loadReview(id);
  } catch (e) {
    error = e instanceof Error ? e.message : String(e);
  }
  if (error || !loaded) return <AdminNotice error={error ?? "The review could not be read"} />;
  if (loaded.state === "missing") notFound();
  if (loaded.state === "setup") return <CbtReviewSetup id={id} />;
  if (loaded.state === "draft") return <CbtReviewSetup id={id} test={loaded.test} />;
  return <CbtReviewView data={loaded.data} />;
}
