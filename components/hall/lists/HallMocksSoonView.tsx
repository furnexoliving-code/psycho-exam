import Link from "@/components/Link";
import { StudentHeader } from "@/components/StudentHeader";
import { BTN_GO, EmptyState, PAGE, PageBand, WRAP } from "@/components/student/ui";
import type { ExamSpec } from "@/lib/exam/types";

/**
 * The Full Mocks page of a student whose test series is of another exam
 * than ALP (Station Master), while that series holds no Full Mock. ALP's
 * page speaks of ALP's mock (five tests, a score out of 30) and of a
 * package to buy for it; neither is true here, so this says only what is.
 */
export function HallMocksSoonView({ profile, exam }: { profile: { full_name: string; photoUrl: string | null }; exam: ExamSpec }) {
  return (
    <div className={PAGE}>
      <StudentHeader name={profile.full_name || "Candidate"} photoUrl={profile.photoUrl} active="mocks" />
      <PageBand emoji="🏁" eyebrow={`${exam.name} · ${exam.hindi}`} title="Full Mock Tests" hindi="पूर्ण मॉक टेस्ट" text={<p>All the tests of the {exam.short} aptitude test in one sitting, in the hall's order.</p>} />
      <main className={`${WRAP} flex-1 py-5 sm:py-6`}>
        <EmptyState emoji="🗓️" title="No Full Mock here yet" hindi="अभी कोई फुल मॉक नहीं है" text="Full Mocks of this test series will show here when the institute opens them. Until then, practise the tests one paper at a time.">
          <Link href="/practice" className={BTN_GO}>
            Go to practice
          </Link>
        </EmptyState>
      </main>
    </div>
  );
}
