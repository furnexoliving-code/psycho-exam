import Link from "@/components/Link";
import { StudentHeader } from "@/components/StudentHeader";
import { BTN_GO, BTN_LINE, BlockTitle, CARD, PAGE, PageBand, Pill, Stat, StatRow, WRAP } from "@/components/student/ui";
import { otherTest } from "@/lib/exam/others";
import type { ExamSpec } from "@/lib/exam/types";
import { formatDateTime } from "@/lib/format-time";
import { mockMinutes, type MockPaper, type MockResult, type MockStatus, type MockStep, type MockTest } from "@/lib/wt/mock";

/**
 * The page of one Full Mock of an exam other than ALP (Station Master)
 * before it starts: its tests, how it runs, and the way in. It reads
 * nothing and decides nothing about who may sit; app/mock/[slug]/page.tsx
 * has loaded and checked every value. ALP's door is another component.
 */
export function HallMockDoorView({
  slug,
  exam,
  profile,
  mock,
  papers,
  used,
  latest,
  open,
  shut,
  status,
  inThis,
  inOther,
  spent,
  error,
  left,
  leaveAction,
}: {
  slug: string;
  exam: ExamSpec;
  profile: { full_name: string; photoUrl: string | null };
  mock: MockTest;
  papers: MockPaper[];
  used: number;
  latest: MockResult | null;
  /** The student's packages (or the series' free mark) open this mock. */
  open: boolean;
  /** Why it is shut for this student: the package that opens it, the day it opens, or that it is not in their series. */
  shut?: { title: string; hindi: string; href: string; link: string };
  status: MockStatus;
  inThis: MockStep | null;
  inOther: MockStep | null;
  spent: boolean;
  error?: string;
  left?: string;
  leaveAction: (formData: FormData) => void | Promise<void>;
}) {
  const note = "rounded-2xl border px-4 py-3 text-[13.5px] leading-relaxed";
  const marked = papers.filter((p) => otherTest(p.battery)?.scored !== false).length;
  const unmarked = papers.map((p) => otherTest(p.battery)).filter((t) => t && !t.scored);

  return (
    <div className={PAGE}>
      <StudentHeader name={profile.full_name || "Candidate"} active="mocks" photoUrl={profile.photoUrl} />
      <PageBand
        emoji="🏁"
        eyebrow={
          <>
            <Link href="/mocks" className="-mt-3 flex min-h-[44px] w-fit items-center text-[13px] font-bold normal-case tracking-normal text-blue-100 hover:text-white hover:underline">
              ← Full Mocks
            </Link>
            Full Mock · {exam.name}
          </>
        }
        title={mock.name}
        text={
          (mock.opensAt || mock.closesAt) && (
            <>
              <span aria-hidden="true">🗓️</span> {mock.opensAt && <>Opens {formatDateTime(mock.opensAt)}</>}
              {mock.opensAt && mock.closesAt && " · "}
              {mock.closesAt && <>Closes {formatDateTime(mock.closesAt)}</>}
            </>
          )
        }
      >
        <StatRow count={mock.maxAttempts !== null ? 4 : 3}>
          <Stat emoji="📝" value={papers.length} label="tests" />
          <Stat emoji="⏱️" tone="teal" value={mockMinutes(mock, papers)} label="minutes, about" />
          <Stat emoji="⏸️" tone="violet" value={mock.gapMin} label="min break between tests" />
          {mock.maxAttempts !== null && <Stat emoji="🔁" tone="amber" value={Math.max(0, mock.maxAttempts - used)} of={mock.maxAttempts} label="attempts left" />}
        </StatRow>
      </PageBand>

      <main className={`${WRAP} flex flex-1 flex-col gap-4 py-5 sm:gap-5 sm:py-6`}>
        {error && (
          <p role="alert" className={`${note} border-rose-200 bg-rose-50 font-semibold text-rose-800`}>
            {error}
          </p>
        )}
        {left && <p className={`${note} border-amber-200 bg-amber-50 text-amber-900`}>You left the mock. Nothing was scored and no attempt was spent.</p>}

        <div className="grid gap-4 sm:gap-5 lg:grid-cols-2 lg:items-start">
          <section className={`${CARD} p-4 sm:p-5`}>
            <BlockTitle emoji="📋" title={`The ${papers.length} tests, in the hall's order`} hindi="परीक्षण, हॉल के क्रम में" />
            <ol className="mt-2 divide-y divide-brand-line">
              {papers.map((paper, i) => {
                const test = otherTest(paper.battery);
                const done = inThis ? inThis.done.includes(paper.id) : false;
                const now = inThis ? paper.id === inThis.paper.id : false;
                return (
                  <li key={paper.id} className="flex items-center gap-3 py-3 text-[14px]">
                    <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[13px] font-extrabold ${done ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200" : now ? "bg-brand-royal text-white shadow-soft" : "bg-brand-mist text-brand-navy ring-1 ring-brand-line"}`}>
                      {done ? "✓" : (test?.order ?? i + 1)}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-bold text-brand-ink">
                        Test {test?.order ?? i + 1} · {test?.title ?? paper.displayName}
                        {test && !test.scored && <span className="ml-2 rounded-full bg-gray-100 px-2 py-0.5 align-middle text-[10.5px] font-bold text-gray-600">Not marked</span>}
                      </span>
                      <span className="block text-[12.5px] leading-relaxed text-gray-600">
                        {paper.questionCount} questions · {paper.instructionTimeMin} min instructions + {paper.timeLimitMin} min test
                      </span>
                    </span>
                    {now && <Pill tone="navy">⏱️ On now</Pill>}
                  </li>
                );
              })}
            </ol>
          </section>

          <section className={`${CARD} p-4 text-[14px] text-gray-700 sm:p-5`}>
            <BlockTitle emoji="📜" title="How it runs" hindi="यह कैसे चलेगा" />
            <ul className="mt-3 list-disc space-y-3 pl-5 leading-relaxed marker:text-brand-saffron">
              <li>
                Start opens the general instructions and the declaration, as in the hall; the first test begins when you press &ldquo;I am ready to begin&rdquo;.
                <span className="mt-0.5 block text-[13px] text-gray-500" lang="hi">
                  Start दबाने पर पहले सामान्य निर्देश और घोषणा आएगी; &ldquo;I am ready to begin&rdquo; दबाते ही पहला परीक्षण शुरू होगा।
                </span>
              </li>
              <li>
                Before each test its instruction screen stays for its full time, then the test opens by itself. A test ends only when its clock reaches zero; it cannot be submitted early.
                <span className="mt-0.5 block text-[13px] text-gray-500" lang="hi">
                  हर परीक्षण से पहले उसकी निर्देश स्क्रीन पूरे समय तक रहेगी, फिर परीक्षण स्वतः खुलेगा। परीक्षण घड़ी के शून्य होने पर ही समाप्त होगा।
                </span>
              </li>
              <li>
                After each test there is a {mock.gapMin}-minute break with the Exam Summary, then the next test opens by itself. There is no way back to a finished test.
                <span className="mt-0.5 block text-[13px] text-gray-500" lang="hi">
                  हर परीक्षण के बाद {mock.gapMin} मिनट का अंतराल होगा, फिर अगला परीक्षण स्वतः खुलेगा। पूरे हो चुके परीक्षण में वापस नहीं जा सकते।
                </span>
              </li>
              <li>
                Your scorecard comes at the end: the T-score of each of the {marked} marked tests, and whether each reached T {mock.cutOffT}.
                {unmarked.length > 0 && <> The {unmarked.map((t) => t?.title).join(", ")} is taken and saved; it is not marked.</>}
                <span className="mt-0.5 block text-[13px] text-gray-500" lang="hi">
                  स्कोरकार्ड अंत में मिलेगा: हर अंक वाले परीक्षण का टी-स्कोर, और हर एक में T {mock.cutOffT} आया या नहीं।
                </span>
              </li>
              <li>
                If the browser closes mid-way, sign in again and press Continue: the mock picks up where the clock says.
                <span className="mt-0.5 block text-[13px] text-gray-500" lang="hi">
                  बीच में ब्राउज़र बंद हो जाए तो दोबारा साइन इन करके Continue दबाएँ।
                </span>
              </li>
            </ul>
          </section>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {inThis ? (
            <>
              <Link href={`/test/${inThis.paper.slug}`} className={`${BTN_GO} max-sm:sticky max-sm:bottom-3 max-sm:z-10 max-sm:w-full`}>
                Continue · Test {inThis.step + 1} of {inThis.papers.length} ▶
              </Link>
              <form action={leaveAction} className="max-sm:w-full">
                <input type="hidden" name="slug" value={slug} />
                <button type="submit" className={`${BTN_LINE} max-sm:w-full`}>
                  Leave this mock
                </button>
              </form>
            </>
          ) : inOther ? (
            <p className={`${note} border-amber-200 bg-amber-50 text-amber-900`}>
              You are in the middle of <b>{inOther.mock.name}</b>.{" "}
              <Link href={`/mock/${inOther.mock.slug}`} className="py-3.5 font-bold underline underline-offset-2">
                Finish it first
              </Link>
              .
            </p>
          ) : status === "live" && !spent && !open ? (
            <p className={`${note} border-amber-200 bg-amber-50 text-amber-900`}>
              <span aria-hidden="true">🔒</span> {shut?.title ?? "This Full Mock opens with a package."}{" "}
              <Link href={shut?.href ?? "/packages"} className="py-3.5 font-bold underline underline-offset-2">
                {shut?.link ?? "See packages and prices"}
              </Link>
              .
              {shut?.hindi && (
                <span className="mt-0.5 block text-[13px]" lang="hi">
                  {shut.hindi}
                </span>
              )}
            </p>
          ) : status === "live" && !spent ? (
            <>
              <Link href={`/mock/${slug}/begin`} className={`${BTN_GO} max-sm:sticky max-sm:bottom-3 max-sm:z-10 max-sm:w-full`}>
                Start Full Mock ▶
              </Link>
              <span className="order-last text-[13px] font-semibold text-gray-600 max-sm:w-full max-sm:text-center">
                <span aria-hidden="true">🍀</span> All the best!{" "}
                <span className="font-medium text-gray-500" lang="hi">
                  / शुभकामनाएँ!
                </span>
              </span>
            </>
          ) : (
            <p className={`${note} border-brand-line bg-white text-gray-700`}>{spent ? "You have used every attempt of this mock." : status === "scheduled" ? `This mock opens ${mock.opensAt ? formatDateTime(mock.opensAt) : "later"}.` : "This mock is over."}</p>
          )}
          {latest && (
            <Link href={`/mock/${slug}/result`} className={`${BTN_LINE} max-sm:w-full`}>
              My last scorecard →
            </Link>
          )}
        </div>
      </main>
    </div>
  );
}
