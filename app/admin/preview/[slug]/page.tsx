import Link from "next/link";
import { notFound } from "next/navigation";
import { NoPrint } from "@/components/NoPrint";
import { requireEditor } from "@/lib/auth";
import { asCandidatePaper, loadHallPaperForAdmin } from "@/lib/hall/db";
import { NOT_READY, stationMasterReady } from "@/lib/hall/ready";
import { photoUrlOf } from "@/lib/photo";
import { PreviewRun } from "./PreviewRun";

export const metadata = { title: "Preview of a paper" };

/**
 * The editor's preview of a Station Master paper: the student's own screen,
 * run in this browser alone. No sitting is opened, nothing is sent to the
 * server while it runs, and nothing of it is stored there. When the run is
 * over the screen asks the server once, for the keys of the result.
 *
 * It stands outside the panel's frame so that the screen is the student's,
 * which also means no layout guards it: the page checks the editor itself.
 */
export default async function HallPreviewPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const who = await requireEditor(`/admin/preview/${slug}`);
  const back = `/admin/papers/${slug}`;

  if (!(await stationMasterReady())) {
    return <Shut title="Station Master is not ready on this database" text={NOT_READY} href="/admin/papers" link="Back to the papers" />;
  }
  const found = await loadHallPaperForAdmin(slug);
  if (!found) notFound();
  if (found.paper.questions.length === 0) {
    return (
      <Shut
        title="This paper has no question yet"
        text={found.rows.length > 0 ? "None of its questions can be shown as they are stored. Repair them on the paper's page, then open the preview again." : "Add its questions on the paper's page, then open the preview again."}
        href={back}
        link="Back to the paper"
      />
    );
  }

  // No key leaves the server with this page: the screen gets the paper as a
  // student's browser would, and asks for the keys by itself when the run is
  // over (see previewKeys). So what an editor checks here is what a student
  // will get, down to what the browser holds while the questions are open.
  const leftOut = found.rows.length - found.paper.questions.length;

  return (
    <NoPrint>
      <PreviewRun
        paper={asCandidatePaper(found.paper)}
        slug={slug}
        // Its own corner of the browser's store, so a preview never meets a real sitting of the same paper.
        owner={`preview:${who.id}`}
        candidateName={who.full_name || "Candidate"}
        photoUrl={photoUrlOf(who)}
        backHref={back}
        note={leftOut > 0 ? `${leftOut} question${leftOut === 1 ? " is" : "s are"} left out: repair ${leftOut === 1 ? "it" : "them"} on the paper's page` : undefined}
      />
    </NoPrint>
  );
}

/** What the editor reads when there is nothing to preview. */
function Shut({ title, text, href, link }: { title: string; text: string; href: string; link: string }) {
  return (
    <main className="mx-auto max-w-lg px-5 py-16 text-center">
      <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-amber-700">Preview</p>
      <h1 className="mt-2 text-lg font-bold text-gray-900">{title}</h1>
      <p className="mt-2 text-[14px] text-gray-600">{text}</p>
      <Link href={href} className="mt-6 inline-block rounded bg-indigo-800 px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-900">
        {link}
      </Link>
    </main>
  );
}
