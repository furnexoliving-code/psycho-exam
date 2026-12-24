import type { ReactNode } from "react";
import Link from "@/components/Link";
import { StudentHeader } from "@/components/StudentHeader";
import { STATUSES, STATUS_LABEL, type Status } from "@/components/cbt/exam/sheet";
import { BlockTitle, BTN_GO, CARD, LINK_GO, PAGE, PageBand, Pill, Stat, StatRow, WRAP } from "@/components/student/ui";
import { brand } from "@/lib/fonts/brand";
import { formatDateTime } from "@/lib/format-time";
import { MAX_ATTEMPTS, RANK_MIN } from "@/lib/cbt/rules";
import { negativeLabel, pick } from "@/lib/cbt/score";
import type { CbtIntroProps, CbtPastAttempt } from "@/lib/cbt/types";

/**
 * The page before a CBT practice test starts: what the test holds, how the
 * exam screen works, the student's earlier attempts, and the one button
 * that leads in. Opening the exam page starts the clock, so nothing here
 * opens it by itself: the button is a plain link the student presses.
 *
 * The instructions describe the portal's own exam screen
 * (components/cbt/CbtExam.tsx), in English and in Hindi side by side;
 * change them when that screen changes.
 */

/** A number as it is written: a true minus sign, not a hyphen, before one below zero. */
function written(value: number): string {
  return String(value).replace("-", "−");
}

/** The name of a button on the exam screen, set apart so it reads as the thing to press. */
function Key({ children }: { children: ReactNode }) {
  return <span className="whitespace-nowrap rounded-md bg-brand-mist px-1.5 py-0.5 text-[12.5px] font-bold text-brand-navy ring-1 ring-brand-line">{children}</span>;
}

/**
 * The five states a question can be in, drawn as the exam screen's own
 * palette draws them (LOOK and Tick in components/cbt/exam/QuestionPalette.tsx):
 * the same colour and the same outline for each, so what a student learns
 * here is what they meet there. The English words are the exam screen's own.
 */
const SAMPLE: Record<Status, { look: string; hi: string }> = {
  notVisited: { look: "rounded-[4px] border border-[#aab1bb] bg-palette-notVisited text-[#1c2430]", hi: "अभी नहीं देखा" },
  notAnswered: { look: "rounded-b-[14px] rounded-t-[3px] bg-palette-notAnswered text-white", hi: "उत्तर नहीं दिया" },
  answered: { look: "rounded-b-[3px] rounded-t-[14px] bg-palette-answered text-[#04220a]", hi: "उत्तर दिया" },
  review: { look: "rounded-full bg-palette-review text-white", hi: "समीक्षा के लिए चिह्नित" },
  reviewAnswered: { look: "rounded-full bg-palette-reviewAnswered text-white", hi: "उत्तर दिया और समीक्षा के लिए चिह्नित" },
};

function PaletteLegend() {
  return (
    <ul className="mt-3 flex flex-wrap gap-2">
      {STATUSES.map((status, i) => (
        <li key={status} className="flex items-center gap-2.5 rounded-xl border border-brand-line bg-white px-2.5 py-1.5">
          <span className={`relative flex h-[30px] w-[30px] shrink-0 items-center justify-center text-[13px] font-bold tabular-nums ${SAMPLE[status].look}`} aria-hidden="true">
            {i + 1}
            {/* The same purple disc as "marked": the small green tick says this one has an answer too. */}
            {status === "reviewAnswered" && (
              <span className="absolute -bottom-[3px] -right-[3px] flex h-[16px] w-[16px] items-center justify-center rounded-full border-[1.5px] border-white bg-palette-answered">
                <svg viewBox="0 0 12 12" className="h-[9px] w-[9px]" fill="none" stroke="#04220a" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M2.2 6.4l2.4 2.4 5.2-5.6" />
                </svg>
              </span>
            )}
          </span>
          <span className="min-w-0 leading-tight">
            <span className="block text-[12.5px] font-bold text-brand-ink">{STATUS_LABEL[status]}</span>
            <span className="block text-[11.5px] text-gray-500" lang="hi">
              {SAMPLE[status].hi}
            </span>
          </span>
        </li>
      ))}
    </ul>
  );
}

/** What kind of attempt an earlier one was: the ranked one, one that came in late, or practice. */
function AttemptPill({ attempt }: { attempt: CbtPastAttempt }) {
  if (attempt.late)
    return (
      <Pill tone="amber">
        <span aria-hidden="true">⏰</span> After time
      </Pill>
    );
  if (attempt.ranked)
    return (
      <Pill tone="green">
        <span aria-hidden="true">🏅</span> Ranked
      </Pill>
    );
  return <Pill tone="gray">Practice attempt</Pill>;
}

export function CbtIntroView({ student, test, locked, resume, attemptsLeft, past, notice, shut }: CbtIntroProps) {
  const title = pick("en", test.titleEn, test.titleHi);
  const hindi = test.titleHi.trim() !== title.trim() ? test.titleHi.trim() : "";
  const noteEn = test.noteEn.trim();
  const noteHi = test.noteHi.trim() !== noteEn ? test.noteHi.trim() : "";
  const neg = negativeLabel(test);
  const door = `/cbt/${encodeURIComponent(test.slug)}`;
  const group = test.group.trim();
  // One of four, in this order: a paid test without a package never offers a start, whatever else is true.
  const state: "locked" | "used" | "resume" | "start" = locked ? "locked" : attemptsLeft <= 0 && !resume ? "used" : resume ? "resume" : "start";
  // A first sitting reads how the screen works and finds Start under it, as in the hall. Anyone else (a test that is
  // running, locked or used up, or a student who has sat this one before) gets the card with the button first.
  const actionFirst = state !== "start" || past.length > 0;

  const points: { en: ReactNode; hi: ReactNode; more?: ReactNode }[] = [
    {
      en: (
        <>
          The <b>clock</b> at the top counts down. When it reaches zero, the test is submitted by itself.
        </>
      ),
      hi: (
        <>
          ऊपर दी गई <b>घड़ी</b> उल्टी चलती है। समय शून्य होते ही टेस्ट अपने आप जमा (सबमिट) हो जाता है।
        </>
      ),
    },
    {
      en: (
        <>
          <Key>View in</Key> switches every question between English and Hindi. You can change it at any time.
        </>
      ),
      hi: (
        <>
          <Key>View in</Key> से हर प्रश्न अंग्रेज़ी या हिन्दी में बदल जाता है। इसे आप किसी भी समय बदल सकते हैं।
        </>
      ),
    },
    {
      en: (
        <>
          The <b>question palette</b> shows the status of every question, and a tap on a number opens that question. On a phone it opens with the <Key>Palette</Key> button.
        </>
      ),
      hi: (
        <>
          <b>प्रश्न पैलेट</b> हर प्रश्न की स्थिति दिखाता है, और किसी संख्या पर टैप करने से वह प्रश्न खुल जाता है। फ़ोन पर यह <Key>Palette</Key> बटन से खुलता है।
        </>
      ),
      more: <PaletteLegend />,
    },
    {
      en: (
        <>
          <Key>Save &amp; Next</Key> keeps your answer and moves to the next question. <Key>Clear Response</Key> removes your answer. <Key>Mark for Review &amp; Next</Key> flags the question so that you can come back to it. An
          answered question that is marked for review <b>is counted</b>.
        </>
      ),
      hi: (
        <>
          <Key>Save &amp; Next</Key> आपका उत्तर सुरक्षित करके अगले प्रश्न पर ले जाता है। <Key>Clear Response</Key> आपका उत्तर हटा देता है। <Key>Mark for Review &amp; Next</Key> प्रश्न को चिह्नित कर देता है, ताकि आप बाद में उस पर लौट सकें। जिस प्रश्न
          का उत्तर देकर उसे समीक्षा के लिए चिह्नित किया गया है, वह <b>गिना जाता है</b>।
        </>
      ),
    },
    {
      en: (
        <>
          Press <Key>Submit</Key> when you have finished. A summary of your answers is shown first. Once the test is submitted, no answer can be changed.
        </>
      ),
      hi: (
        <>
          टेस्ट पूरा होने पर <Key>Submit</Key> दबाएँ। पहले आपके उत्तरों का सारांश दिखता है। टेस्ट जमा हो जाने के बाद कोई उत्तर बदला नहीं जा सकता।
        </>
      ),
    },
    {
      en: neg ? (
        <>
          Marking in this test: <b>+{test.marksRight}</b> for a right answer, <b>−{neg}</b> for a wrong answer, and <b>0</b> for a question left unanswered.
        </>
      ) : (
        <>
          Marking in this test: <b>+{test.marksRight}</b> for a right answer. There is no negative marking: a wrong answer and a question left unanswered both get <b>0</b>.
        </>
      ),
      hi: neg ? (
        <>
          इस टेस्ट में अंकन: सही उत्तर पर <b>+{test.marksRight}</b>, गलत उत्तर पर <b>−{neg}</b>, और छोड़े गए प्रश्न पर <b>0</b>।
        </>
      ) : (
        <>
          इस टेस्ट में अंकन: सही उत्तर पर <b>+{test.marksRight}</b>। नकारात्मक अंकन नहीं है: गलत उत्तर और छोड़े गए प्रश्न, दोनों पर <b>0</b>।
        </>
      ),
    },
    {
      en: (
        <>
          Your answers are kept <b>on this device</b> while the test runs. Finish the test on the same phone or computer you start it on.
        </>
      ),
      hi: (
        <>
          टेस्ट के दौरान आपके उत्तर <b>इसी डिवाइस</b> पर सुरक्षित रहते हैं। इसलिए टेस्ट उसी फ़ोन या कंप्यूटर पर पूरा करें जिस पर आपने शुरू किया है।
        </>
      ),
    },
    {
      en: (
        <>
          You may sit this test up to <b>{MAX_ATTEMPTS} times</b>. Only your first attempt finished in time is ranked, and a rank shows once {RANK_MIN} students are ranked on the test.
        </>
      ),
      hi: (
        <>
          यह टेस्ट आप अधिकतम <b>{MAX_ATTEMPTS} बार</b> दे सकते हैं। रैंक केवल आपके पहले, समय पर पूरे किए गए प्रयास की बनती है, और वह तब दिखती है जब इस टेस्ट में {RANK_MIN} विद्यार्थियों की रैंक बन चुकी हो।
        </>
      ),
    },
  ];

  // The card that carries the button. Written out per state instead of on top of CARD: a dashed grey border and a gold one would each fight CARD's own.
  const frame = state === "used" ? "rounded-2xl border border-dashed border-gray-300 bg-gray-50" : state === "locked" ? CARD : "overflow-hidden rounded-2xl border border-brand-gold bg-white shadow-soft";
  const action = (
    <section className={frame} aria-labelledby="cbt-action">
      {(state === "start" || state === "resume") && <div className="h-1 bg-gradient-to-r from-brand-gold to-brand-flame" aria-hidden="true" />}
      <div className="p-4 sm:p-6">
        {state === "locked" && shut && (
          <>
            <ActionTitle emoji="🔒" title={shut.title} hindi={shut.hindi} />
            <p className="mt-1.5 text-[13.5px] leading-relaxed text-gray-700">{shut.text}</p>
          </>
        )}
        {state === "locked" && !shut && (
          <>
            <ActionTitle emoji="🔒" title="This test comes with any package" hindi="यह टेस्ट किसी भी पैकेज के साथ मिलता है" />
            <p className="mt-1.5 text-[13.5px] leading-relaxed text-gray-700">It opens for you as soon as you hold any package of the portal.</p>
            <p className="text-[13px] leading-relaxed text-gray-500" lang="hi">
              पोर्टल का कोई भी पैकेज लेते ही यह टेस्ट आपके लिए खुल जाता है।
            </p>
          </>
        )}
        {state === "used" && (
          <>
            <ActionTitle emoji="🏁" title="No attempts left for this test" hindi="इस टेस्ट के लिए कोई प्रयास शेष नहीं" muted />
            <p className="mt-1.5 text-[13.5px] leading-relaxed text-gray-600">
              A test can be taken up to {MAX_ATTEMPTS} times. {past.length > 0 ? "Your results stay open below. " : ""}Pick another practice set to keep going.
            </p>
            <p className="text-[13px] leading-relaxed text-gray-500" lang="hi">
              एक टेस्ट अधिकतम {MAX_ATTEMPTS} बार दिया जा सकता है। {past.length > 0 ? "आपके परिणाम नीचे खुले रहेंगे। " : ""}अभ्यास जारी रखने के लिए कोई दूसरा सेट चुनें।
            </p>
          </>
        )}
        {state === "resume" && (
          <>
            <ActionTitle emoji="⏳" title="Your test is running" hindi="आपका टेस्ट चल रहा है" />
            <p className="mt-1.5 text-[13.5px] leading-relaxed text-gray-700">
              <b>The clock did not stop when you left the test.</b> Go back in and finish it.
            </p>
            <p className="text-[13px] leading-relaxed text-gray-500" lang="hi">
              <b>टेस्ट से बाहर आने पर घड़ी रुकी नहीं है।</b> वापस जाकर टेस्ट पूरा करें।
            </p>
          </>
        )}
        {state === "start" && (
          <>
            <ActionTitle emoji="🚀" title="Ready to start?" hindi="शुरू करने के लिए तैयार?" />
            <p className="mt-1.5 text-[13.5px] leading-relaxed text-gray-700">
              <b>The clock starts the moment the test opens.</b> Press Start only when you can sit for the full {test.durationMin} minutes.
            </p>
            <p className="text-[13px] leading-relaxed text-gray-500" lang="hi">
              <b>टेस्ट खुलते ही घड़ी शुरू हो जाती है।</b> Start तभी दबाएँ जब आप पूरे {test.durationMin} मिनट बैठ सकें।
            </p>
          </>
        )}
        {state !== "used" && (
          <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-4">
            {state === "locked" ? (
              <Link href={shut?.href ?? "/packages"} className={BTN_GO}>
                {shut?.link ?? "See packages"} <span aria-hidden="true">→</span>
              </Link>
            ) : (
              <Link href={`${door}/exam`} className={`${BTN_GO} sm:px-8`}>
                {state === "resume" ? "Resume test" : "Start test"} <span aria-hidden="true">→</span>
              </Link>
            )}
            {state === "start" && (
              <p className="text-center text-[12.5px] text-gray-500 sm:text-left">
                {attemptsLeft} {attemptsLeft === 1 ? "attempt" : "attempts"} left
              </p>
            )}
          </div>
        )}
      </div>
    </section>
  );

  return (
    <div className={`${brand.variable} ${PAGE}`}>
      <StudentHeader name={student.name} photoUrl={student.photoUrl} active="cbt" />
      <PageBand
        emoji="📝"
        eyebrow={group ? `CBT practice · ${group}` : "CBT practice"}
        title={title}
        // A test's title is a long one: its Hindi goes on a line of its own under it, not beside it.
        text={
          (hindi || noteEn || noteHi) && (
            <>
              {hindi && (
                <p className="text-[15px] font-medium leading-snug text-blue-200 sm:text-[17px]" lang="hi">
                  {hindi}
                </p>
              )}
              {noteEn && <p className={hindi ? "mt-2" : ""}>{noteEn}</p>}
              {noteHi && (
                <p className={`text-[13px] text-blue-200 ${hindi && !noteEn ? "mt-2" : ""}`} lang="hi">
                  {noteHi}
                </p>
              )}
            </>
          )
        }
      >
        <StatRow count={4}>
          <Stat emoji="📝" value={test.questionCount} label="Questions" hindi="प्रश्न" />
          <Stat emoji="⏱️" value={test.durationMin} label="Minutes" hindi="मिनट" tone="teal" />
          <Stat emoji="✅" value={`+${test.marksRight}`} label="For a right answer" hindi="सही उत्तर पर" tone="green" />
          <Stat emoji="❌" value={neg ? `−${neg}` : "0"} label="For a wrong answer" hindi="गलत उत्तर पर" tone="red" />
        </StatRow>
      </PageBand>

      <main className={`${WRAP} flex-1 space-y-5 py-6 sm:py-8`}>
        {notice === "full" && (
          <Notice tone="amber" emoji="✋" text={`You have used all ${MAX_ATTEMPTS} attempts of this test.`} hindi={`आप इस टेस्ट के सभी ${MAX_ATTEMPTS} प्रयास कर चुके हैं।`} />
        )}
        {notice === "error" && <Notice tone="red" emoji="⚠️" text="The test could not be started. Please try again in a minute." hindi="टेस्ट शुरू नहीं हो सका। कृपया एक मिनट बाद फिर कोशिश करें।" />}

        {actionFirst && action}

        {past.length > 0 && (
          <section aria-labelledby="cbt-past">
            <BlockTitle id="cbt-past" emoji="🗂️" title="Your attempts" hindi="आपके प्रयास" count={past.length} />
            <ul className={`${CARD} mt-3 divide-y divide-brand-line`}>
              {past.map((a) => (
                <li key={a.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-2.5 sm:px-5">
                  <div className="min-w-0 flex-1">
                    <p className="text-[13.5px] font-bold text-brand-ink">{formatDateTime(a.at)}</p>
                    <div className="mt-1">
                      <AttemptPill attempt={a} />
                    </div>
                  </div>
                  <p className="tabular-nums text-brand-ink">
                    <span className="text-[18px] font-extrabold">{written(a.score)}</span>
                    <span className="text-[12.5px] font-semibold text-gray-500"> / {a.maxScore}</span>
                  </p>
                  <Link href={`${door}/result?a=${encodeURIComponent(a.id)}`} className={`${LINK_GO} max-md:min-h-[44px]`}>
                    Result <span aria-hidden="true">→</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        {test.sections.length > 0 && (
          <section className={`${CARD} p-4 sm:p-6`} aria-labelledby="cbt-sections">
            <BlockTitle id="cbt-sections" emoji="🧩" title="Sections" hindi="खंड" count={test.sections.length} />
            <ol className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {test.sections.map((s, i) => {
                const en = pick("en", s.en, s.hi) || s.key;
                return (
                  <li key={s.key} className="flex items-center gap-3 rounded-xl bg-brand-mist px-3 py-2.5 ring-1 ring-brand-line">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white text-[12.5px] font-extrabold text-brand-navy ring-1 ring-brand-line" aria-hidden="true">
                      {i + 1}
                    </span>
                    <span className="min-w-0 leading-snug">
                      <span className="block text-[13.5px] font-bold text-brand-ink">{en}</span>
                      {s.hi.trim() && s.hi.trim() !== en.trim() && (
                        <span className="block text-[12.5px] text-gray-500" lang="hi">
                          {s.hi}
                        </span>
                      )}
                    </span>
                  </li>
                );
              })}
            </ol>
          </section>
        )}

        <section className={`${CARD} p-4 sm:p-6`} aria-labelledby="cbt-instructions">
          <BlockTitle id="cbt-instructions" emoji="📋" title="Instructions" hindi="निर्देश" />
          <ol className="mt-3 divide-y divide-brand-line">
            {points.map((p, i) => (
              <li key={i} className="flex gap-3 py-3.5 last:pb-0">
                <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-navy text-[11.5px] font-extrabold text-white" aria-hidden="true">
                  {i + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="grid gap-x-8 gap-y-1.5 md:grid-cols-2">
                    <p className="text-[14px] leading-relaxed text-brand-ink">{p.en}</p>
                    <p className="text-[13.5px] leading-relaxed text-gray-600" lang="hi">
                      {p.hi}
                    </p>
                  </div>
                  {p.more}
                </div>
              </li>
            ))}
          </ol>
        </section>

        {!actionFirst && action}

        <p>
          <Link href="/cbt" className={`${LINK_GO} min-h-[44px]`}>
            <span aria-hidden="true">←</span> All CBT-2 tests
          </Link>
        </p>
      </main>
    </div>
  );
}

/** The heading of the action card: what state the test is in for this student. */
function ActionTitle({ emoji, title, hindi, muted = false }: { emoji: string; title: string; hindi: string; muted?: boolean }) {
  return (
    <h2 id="cbt-action" className={`text-[17px] font-extrabold leading-snug tracking-tight sm:text-[19px] ${muted ? "text-gray-600" : "text-brand-ink"}`}>
      <span className="mr-1.5" aria-hidden="true">
        {emoji}
      </span>
      {title}
      <span className="ml-1.5 text-[13px] font-medium text-gray-500" lang="hi">
        / {hindi}
      </span>
    </h2>
  );
}

/** Why the student was sent back here from the exam page. */
function Notice({ tone, emoji, text, hindi }: { tone: "amber" | "red"; emoji: string; text: string; hindi: string }) {
  const look = tone === "red" ? "border-rose-200 bg-rose-50 text-rose-900" : "border-amber-200 bg-amber-50 text-amber-900";
  return (
    <div className={`flex items-start gap-3 rounded-2xl border px-4 py-3 ${look}`} role={tone === "red" ? "alert" : "status"}>
      <span className="text-[20px] leading-none" aria-hidden="true">
        {emoji}
      </span>
      <div className="min-w-0">
        <p className="text-[14px] font-bold leading-snug">{text}</p>
        <p className="mt-0.5 text-[13px] leading-snug opacity-80" lang="hi">
          {hindi}
        </p>
      </div>
    </div>
  );
}
