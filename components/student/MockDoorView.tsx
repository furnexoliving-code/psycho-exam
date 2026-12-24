import type { ReactNode } from "react";
import Link from "@/components/Link";
import { StudentHeader } from "@/components/StudentHeader";
import { BTN_GO, BTN_LINE, CARD, PAGE, PageBand, Pill, Stat, StatRow, WRAP } from "@/components/student/ui";
import { formatDateTime } from "@/lib/format-time";
import type { ExamSettings } from "@/lib/settings";
import { BATTERIES, hallPosition } from "@/lib/wt/categories";
import { mockMinutes, type MockPaper, type MockResult, type MockStatus, type MockStep, type MockTest } from "@/lib/wt/mock";

/**
 * The page of one Full Mock before it starts, drawn from what
 * app/mock/[slug]/page.tsx has already loaded and checked. This file reads
 * nothing and decides nothing about who may sit: every value below is
 * handed in by that page under the name it has there.
 */
export interface MockDoorInput {
  slug: string;
  profile: { full_name: string; photoUrl: string | null };
  mock: MockTest;
  /** The mock's papers, Test 1 first. */
  papers: MockPaper[];
  /** How many times this student has finished the mock. */
  used: number;
  /** The student's newest scorecard of this mock, if any. */
  latest: MockResult | null;
  /** False when the student's packages do not cover this mock. */
  inPackage: boolean;
  /**
   * Where the pages read the test series, why the mock is shut for this
   * student (said in place of the Full Mock package line): the package
   * that opens it, the day it opens, or that it is not in their series.
   */
  shut?: { title: string; hindi: string; href: string; link: string };
  status: MockStatus;
  exam: ExamSettings;
  /** The sitting the student has open, when it is on this mock. */
  inThis: MockStep | null;
  /** The sitting the student has open, when it is on another mock. */
  inOther: MockStep | null;
  /** True when every attempt of this mock is used. */
  spent: boolean;
  /** Why Start was refused, as the address carries it. */
  error?: string;
  /** Set when the student has just left the mock. */
  left?: string;
  /** What the "Leave this mock" form calls: the page hands in its own server action. */
  leaveAction: (formData: FormData) => void | Promise<void>;
}

/**
 * Only the look. On a phone the button that starts or continues the mock
 * stays in view at the foot of the screen while the rules are read: it is
 * the last thing on a long page, and was two screens down.
 */
const IN_VIEW = "max-sm:sticky max-sm:bottom-3 max-sm:z-10";

/** A note in place of the button, when the mock cannot be started from here. */
const NOTE = "rounded-2xl border px-4 py-3 text-[13.5px] leading-relaxed";

export function MockDoorView({ slug, profile, mock, papers, used, latest, inPackage, shut, status, exam, inThis, inOther, spent, error, left, leaveAction }: MockDoorInput) {
  return (
    <div className={PAGE}>
      <StudentHeader name={profile.full_name || "Candidate"} active="mocks" photoUrl={profile.photoUrl} />
      <PageBand
        emoji="🏁"
        eyebrow={
          <>
            {/* Pulled up into the band's own top padding, so the way back is a full thumb's height without making the band taller. */}
            <Link href="/dashboard" className="-mt-3 flex min-h-[44px] w-fit items-center text-[13px] font-bold normal-case tracking-normal text-blue-100 hover:text-white hover:underline">
              ← Dashboard
            </Link>
            Full Mock · as per RDSO pattern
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
          <Stat
            emoji="⏱️"
            tone="teal"
            value={
              <>
                <span className="mr-1 text-[12px] font-semibold text-gray-500">about</span>
                {mockMinutes(mock, papers)}
              </>
            }
            label="minutes"
          />
          <Stat
            emoji="⏸️"
            tone="violet"
            value={
              <>
                {mock.gapMin}
                <span className="text-[12px] font-semibold text-gray-500"> min</span>
              </>
            }
            label="gap between tests"
          />
          {mock.maxAttempts !== null && (
            <Stat
              emoji="🔁"
              tone="amber"
              value={
                <>
                  {Math.max(0, mock.maxAttempts - used)}
                  <span className="text-[12px] font-semibold text-gray-500"> of {mock.maxAttempts}</span>
                </>
              }
              label="attempts left"
            />
          )}
        </StatRow>
      </PageBand>

      <main className={`${WRAP} flex flex-1 flex-col gap-4 py-5 sm:gap-5 sm:py-6`}>
        {error && (
          <p role="alert" className={`${NOTE} border-rose-200 bg-rose-50 font-semibold text-rose-800`}>
            {error}
          </p>
        )}
        {left && <p className={`${NOTE} border-amber-200 bg-amber-50 text-amber-900`}>You left the mock. Nothing was scored and no attempt was spent.</p>}

        {/* One column; from lg two, the tests and the buttons on the left and the rules, which are longer, on the right. */}
        <div className="grid gap-4 sm:gap-5 lg:grid-cols-2 lg:grid-rows-[auto_1fr] lg:items-start">
          <section className={`${CARD} p-4 sm:p-5`}>
            <CardTitle emoji="📋">
              The five tests, in the hall&apos;s order{" "}
              <span className="text-[13px] font-medium text-gray-500" lang="hi">
                / पाँचों परीक्षण, परीक्षा हॉल के क्रम में
              </span>
            </CardTitle>
            <ol className="mt-2 divide-y divide-brand-line">
              {papers.map((paper, i) => {
                const battery = BATTERIES.find((b) => b.id === paper.battery);
                // By the papers the sitting has finished, not by position.
                const done = inThis ? inThis.done.includes(paper.id) : false;
                const now = inThis ? paper.id === inThis.paper.id : false;
                return (
                  <li key={paper.id} className="flex items-center gap-3 py-3 text-[14px]">
                    <span
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[13px] font-extrabold ${
                        done ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200" : now ? "bg-brand-royal text-white shadow-soft" : "bg-brand-mist text-brand-navy ring-1 ring-brand-line"
                      }`}
                    >
                      {done ? "✓" : i + 1}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-bold text-brand-ink">
                        Test {hallPosition(paper.battery)} · {battery?.title ?? paper.category}
                      </span>
                      <span className="block text-[12.5px] leading-relaxed text-gray-600">
                        {paper.displayName} · {paper.questionCount} questions · {paper.instructionTimeMin} min reading + {paper.timeLimitMin} min test
                      </span>
                    </span>
                    {now && (
                      <Pill tone="navy">
                        <span aria-hidden="true">⏱️</span> On now
                      </Pill>
                    )}
                  </li>
                );
              })}
            </ol>
          </section>

          <section className={`${CARD} p-4 text-[14px] text-gray-700 sm:p-5 lg:row-span-2`}>
            <CardTitle emoji="📜">
              How it runs{" "}
              <span className="text-[13px] font-medium text-gray-500" lang="hi">
                / यह कैसे चलेगा
              </span>
            </CardTitle>
            <ul className="mt-3 list-disc space-y-3 pl-5 leading-relaxed marker:text-brand-saffron">
              <li>
                Start opens the general instructions and the declaration, as in the hall; the first test begins when you press &ldquo;I am ready to begin&rdquo;.
                <span className="mt-0.5 block text-[13px] text-gray-500" lang="hi">
                  Start दबाने पर पहले सामान्य निर्देश और घोषणा आएगी, परीक्षा हॉल की तरह; &ldquo;I am ready to begin&rdquo; दबाने पर पहला परीक्षण शुरू होगा।
                </span>
              </li>
              <li>
                Each test opens with its own instruction screen and its own clock, exactly as in the hall.
                <span className="mt-0.5 block text-[13px] text-gray-500" lang="hi">
                  हर परीक्षण की अपनी निर्देश स्क्रीन और अपनी घड़ी होगी, बिल्कुल परीक्षा हॉल की तरह।
                </span>
              </li>
              <li>
                After you submit a test there is a {mock.gapMin}-minute break with the Exam Summary, then the next test opens by itself. There is no way back to a finished test.
                <span className="mt-0.5 block text-[13px] text-gray-500" lang="hi">
                  एक परीक्षण जमा करने के बाद {mock.gapMin} मिनट का अंतराल होगा, फिर अगला परीक्षण स्वतः खुलेगा। पूरे हो चुके परीक्षण पर वापस नहीं जा सकते।
                </span>
              </li>
              <li>
                Your scorecard comes at the end: every test&apos;s T-score, a score out of 30, and whether every battery cleared T {mock.cutOffT}. Aim for T {exam.targetT} in each.
                <span className="mt-0.5 block text-[13px] text-gray-500" lang="hi">
                  स्कोरकार्ड अंत में मिलेगा: हर परीक्षण का T-स्कोर, 30 में से अंक, और हर बैटरी में T {mock.cutOffT} पार हुआ या नहीं। हर बैटरी में T {exam.targetT} का लक्ष्य रखें।
                </span>
              </li>
              <li>
                If the browser closes mid-way, sign in again and press Continue: the mock picks up where the clock says.
                <span className="mt-0.5 block text-[13px] text-gray-500" lang="hi">
                  बीच में ब्राउज़र बंद हो जाए तो दोबारा साइन इन करके Continue दबाएँ: मॉक घड़ी के अनुसार वहीं से चलेगा।
                </span>
              </li>
            </ul>
          </section>

          {/* On a phone this box steps aside, so each button below takes a row of its own and the first one can stay in view. */}
          <div className="flex flex-wrap items-center gap-3 max-sm:contents">
            {inThis ? (
              <>
                <Link href={`/test/${inThis.paper.slug}`} className={`${BTN_GO} ${IN_VIEW}`}>
                  Continue · Test {inThis.step + 1} of {inThis.papers.length} ▶
                </Link>
                <form action={leaveAction}>
                  <input type="hidden" name="slug" value={slug} />
                  <button type="submit" className={`${BTN_LINE} max-sm:w-full`}>
                    Leave this mock
                  </button>
                </form>
              </>
            ) : inOther ? (
              <p className={`${NOTE} border-amber-200 bg-amber-50 text-amber-900`}>
                You are in the middle of <b>{inOther.mock.name}</b>.{" "}
                <Link href={`/mock/${inOther.mock.slug}`} className="py-3.5 font-bold underline underline-offset-2">
                  Finish it first
                </Link>
                .
              </p>
            ) : status === "live" && !spent && !inPackage && shut ? (
              <p className={`${NOTE} border-amber-200 bg-amber-50 text-amber-900`}>
                <span aria-hidden="true">🔒</span> {shut.title}{" "}
                <Link href={shut.href} className="py-3.5 font-bold underline underline-offset-2">
                  {shut.link}
                </Link>
                .
                <span className="mt-0.5 block text-[13px]" lang="hi">
                  {shut.hindi}
                </span>
              </p>
            ) : status === "live" && !spent && !inPackage ? (
              <p className={`${NOTE} border-amber-200 bg-amber-50 text-amber-900`}>
                <span aria-hidden="true">🔒</span> This Full Mock is part of the <b>Full Mock package</b>.{" "}
                <Link href="/packages#full" className="py-3.5 font-bold underline underline-offset-2">
                  See packages and prices
                </Link>
                .
                <span className="mt-0.5 block text-[13px]" lang="hi">
                  यह फुल मॉक फुल मॉक पैकेज में है। पैकेज और कीमत देखें।
                </span>
              </p>
            ) : status === "live" && !spent ? (
              <>
                <Link href={`/mock/${slug}/begin`} className={`${BTN_GO} ${IN_VIEW}`}>
                  Start Full Mock ▶
                </Link>
                {/* A good wish and nothing more: it sits after the buttons, whatever follows it here. */}
                <span className="order-last text-[13px] font-semibold text-gray-600 max-sm:text-center">
                  <span aria-hidden="true">🍀</span> All the best!{" "}
                  <span className="font-medium text-gray-500" lang="hi">
                    / शुभकामनाएँ!
                  </span>
                </span>
              </>
            ) : (
              <p className={`${NOTE} border-brand-line bg-white text-gray-700`}>
                {spent ? "You have used every attempt of this mock." : status === "scheduled" ? `This mock opens ${mock.opensAt ? formatDateTime(mock.opensAt) : "later"}.` : "This mock is over."}
              </p>
            )}
            {latest && (
              <Link href={`/mock/${slug}/result`} className={BTN_LINE}>
                My last scorecard →
              </Link>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}

/**
 * The heading of a card: an emoji in a soft square and the title beside
 * it. The shared BlockTitle lets a long title drop under its emoji on a
 * phone; this one keeps the two side by side and wraps the title instead.
 */
function CardTitle({ emoji, children }: { emoji: string; children: ReactNode }) {
  return (
    <div className="flex items-start gap-3">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-mist text-[18px] ring-1 ring-brand-line" aria-hidden="true">
        {emoji}
      </span>
      <h2 className="min-w-0 flex-1 self-center text-[17px] font-extrabold leading-snug tracking-tight text-brand-ink sm:text-[19px]">{children}</h2>
    </div>
  );
}
