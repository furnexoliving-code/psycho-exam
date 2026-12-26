import type { HallShape } from "@/lib/exam/types";
import { otherKind, otherTest } from "@/lib/exam/others";
import type { HallPaper, HallQuestion } from "@/lib/hall/paper";
import { shapeModule } from "@/lib/hall/shapes";
import { groupOf } from "@/lib/hall/types";
import type { Bilingual, OptionValue } from "@/lib/wt/types";
import { QuestionRow } from "./shapes";
import { OrderingReference } from "./shapes/OrderingReference";
import { studyPicture } from "./shapes/MemoryReference";
import { mapPicture } from "./shapes/RouteReference";

/** What became of one question: right, wrong, not answered, or answered where no key is known to check it against. */
type Verdict = "right" | "wrong" | "blank" | "open";

interface Row {
  question: HallQuestion;
  number: number;
  choice: OptionValue | null;
  /** The right answer, when `keys` holds one for this question. */
  key: OptionValue | null;
  /** True when `keys` names the question at all, with an answer or with none yet. */
  listed: boolean;
  verdict: Verdict;
}

/**
 * The sentence under the counts of a test that is not marked, in both
 * languages. It says nothing about saving: the admin's preview shows this
 * same review and saves nothing, so the page round it says what was kept.
 */
export const NOT_MARKED: Bilingual = {
  en: "This test has no right or wrong answers, so it is not marked.",
  hi: "इस परीक्षण में सही या गलत उत्तर नहीं होते, इसलिए इसमें अंक नहीं दिए जाते।",
};

/** 3 and "3" are the same answer, so a value that came back as text still matches. */
function sameAnswer(a: OptionValue, b: OptionValue): boolean {
  return String(a) === String(b);
}

/** One number of the summary with its name. */
function Count({ label, value, tone }: { label: string; value: number; tone: "green" | "red" | "grey" | "plain" | "amber" }): React.ReactElement {
  const look = {
    green: "border-[#b7dfc4] bg-[#e6f4ea] text-[#0d652d]",
    red: "border-[#f2bdb8] bg-[#fce8e6] text-[#a50e0e]",
    grey: "border-[#d9dde0] bg-[#f3f5f6] text-[#3c4043]",
    amber: "border-[#f1d48a] bg-[#fef7e0] text-[#7a5200]",
    plain: "border-[#d9dde0] bg-white text-[#201f1d]",
  }[tone];
  return (
    <div className={`min-w-[104px] rounded-lg border px-3 py-2 ${look}`}>
      <p className="text-[22px] font-bold leading-none">{value}</p>
      <p className="mt-1 text-[12px] font-semibold leading-tight">{label}</p>
    </div>
  );
}

/** The small word in front of the line under a question. */
function Badge({ verdict, scored }: { verdict: Verdict; scored: boolean }): React.ReactElement {
  const [words, look] = !scored
    ? verdict === "blank"
      ? ["Not answered", "bg-[#f3f5f6] text-[#3c4043]"]
      : ["Answered", "bg-[#e8f0fe] text-[#174ea6]"]
    : verdict === "right"
      ? ["Right", "bg-[#e6f4ea] text-[#0d652d]"]
      : verdict === "wrong"
        ? ["Wrong", "bg-[#fce8e6] text-[#a50e0e]"]
        : verdict === "blank"
          ? ["Not answered", "bg-[#f3f5f6] text-[#3c4043]"]
          : ["Not checked", "bg-[#fef7e0] text-[#7a5200]"];
  return <span className={`mr-2 inline-block rounded px-2 py-[3px] text-[12px] font-bold leading-none ${look}`}>{words}</span>;
}

/** The line under a question, in plain words. */
function said(row: Row, scored: boolean): string {
  const chose = row.choice === null ? "" : `You chose ${row.choice}.`;
  if (!scored) return chose;
  if (row.verdict === "right") return chose;
  // Wrong by the server's own marking while the paper keeps its key back: the choice, and no more.
  if (row.verdict === "wrong") return row.key === null ? chose : `${chose} The right answer is ${row.key}.`;
  if (row.verdict === "blank") return row.key === null ? "" : `The right answer is ${row.key}.`;
  // Answered, and nothing to check it against. A question the list of keys does not name says no more than the choice.
  return row.listed ? `${chose} This question has no answer key yet, so it could not be checked.` : chose;
}

/** What a candidate sees after a paper. First one line of counts (right, wrong, not answered, out of how many;
 *  for a test that is not marked: answered, out of how many, and the sentence that it is not marked, in both
 *  languages, with no marks anywhere). Then every question drawn as it was (QuestionRow, nothing clickable) with
 *  the candidate's choice, the right answer where `keys` holds one, and how a computed answer comes about (the
 *  shape's explain). A question whose id is not in `keys` shows no key and no explanation. */
export function HallReview(props: {
  paper: HallPaper; // without keys, as the candidate holds it
  given: Record<string, OptionValue | null | undefined>; // the candidate's choices by question id
  keys: Record<string, OptionValue | "">; // from the editor's page (preview), or from the score route's answer (a real result)
  /** Right or wrong per question as the server marked it. Used for a question `keys` does not name: a paper that keeps its key back still says which answers were right. */
  verdicts?: Record<string, boolean>;
  /** False: the tiles of counts at the top are left out, for a page that prints the server's own counts above this. */
  counts?: boolean;
}): React.ReactElement {
  const { paper, given, keys, verdicts } = props;
  const showCounts = props.counts !== false;
  const kind = otherKind(paper.category);
  const shape: HallShape = kind?.shape ?? "strip";
  // A test that is not marked shows no key and no mark, whatever `keys` holds.
  const scored = otherTest(kind?.test)?.scored ?? true;
  const rules = shapeModule(shape);
  const settings = paper.kindSettings ?? {};
  // Named with their own type: the paper's list is typed as two lists at once, and the plain one would win.
  const questions: HallQuestion[] = paper.questions;

  const rows: Row[] = questions.map((question, i) => {
    const typed = given?.[question.id];
    const choice = typed === undefined || typed === null || typed === "" ? null : typed;
    const listed = scored && !!keys && Object.prototype.hasOwnProperty.call(keys, question.id);
    const stored = listed ? keys[question.id] : "";
    const key = stored === "" || stored === null || stored === undefined ? null : stored;
    const marked = !listed && scored && verdicts && Object.prototype.hasOwnProperty.call(verdicts, question.id) ? verdicts[question.id] : undefined;
    const verdict: Verdict = choice === null ? "blank" : key !== null ? (sameAnswer(choice, key) ? "right" : "wrong") : marked === undefined ? "open" : marked ? "right" : "wrong";
    return { question, number: i + 1, choice, key, listed, verdict };
  });
  const count = (verdict: Verdict) => rows.filter((row) => row.verdict === verdict).length;
  const open = count("open");

  // The questions of one map (of one grid of dots, of one part of the Memory Test) stand together under their picture. Every other test is one list.
  const groupName = shape === "dots" ? "Grid" : shape === "memory" ? "Part" : "Map";
  const maps: { group: number | null; rows: Row[] }[] = [];
  for (const row of rows) {
    const group = groupOf(row.question.stimulus);
    const last = maps[maps.length - 1];
    if (last && last.group === group) last.rows.push(row);
    else maps.push({ group, rows: [row] });
  }

  return (
    <div className="text-[14px] leading-[1.5] text-[#201f1d]">
      {scored ? (
        <>
          {showCounts && (
            <div className="flex flex-wrap gap-2">
              <Count label="Right" value={count("right")} tone="green" />
              <Count label="Wrong" value={count("wrong")} tone="red" />
              <Count label="Not answered" value={count("blank")} tone="grey" />
              {open > 0 && <Count label="Not checked" value={open} tone="amber" />}
              <Count label="Questions in all" value={rows.length} tone="plain" />
            </div>
          )}
          {open > 0 && (
            <p className="mt-2 text-[13px] text-[#5f4300]">
              {open === 1 ? "1 answered question was" : `${open} answered questions were`} not checked, because no answer key is stored for {open === 1 ? "it" : "them"}.
            </p>
          )}
          <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-[#4a4a4a]">
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block h-[13px] w-[22px] rounded-full bg-[#e6f4ea] ring-1 ring-inset ring-[#188038]" aria-hidden="true" />
              The right answer
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block h-[13px] w-[22px] rounded-full bg-[#fce8e6] ring-1 ring-inset ring-[#c5221f]" aria-hidden="true" />
              Your choice, where it was wrong
            </span>
          </p>
        </>
      ) : showCounts ? (
        <>
          <div className="flex flex-wrap gap-2">
            <Count label="Answered" value={rows.length - count("blank")} tone="grey" />
            <Count label="Questions in all" value={rows.length} tone="plain" />
          </div>
          <p className="mt-3 max-w-[760px] text-[15px]">{NOT_MARKED.en}</p>
          <p className="max-w-[760px] text-[15px]" lang="hi">
            {NOT_MARKED.hi}
          </p>
        </>
      ) : null}

      {shape === "ordering" && (
        <details open className="mt-5 rounded-lg border border-[#d9dde0] bg-[#fafbfb] px-3 py-2">
          <summary className="cursor-pointer text-[14px] font-bold text-[#1e2428]">
            Table 1 and Table 2 of this test / <span lang="hi">इस परीक्षण की तालिका 1 और तालिका 2</span>
          </summary>
          <div className="mt-3 overflow-x-auto pb-1">
            <OrderingReference table1={settings.table1} />
          </div>
        </details>
      )}

      {maps.map((map, m) => {
        const picture = map.group === null ? null : mapPicture(paper, map.group);
        // The Memory Test: the map the candidate was given to memorise, beside the one the questions were asked on.
        const study = shape === "memory" && map.group !== null ? studyPicture(paper, map.group) : null;
        return (
          <div key={m}>
            {map.group !== null && (
              <div className="mt-6 border-t border-[#dddddd] pt-4">
                <h3 className="text-[15px] font-bold text-[#1e2428]">
                  {groupName} {shape === "memory" ? m + 1 : map.group}
                </h3>
                {shape === "memory" ? (
                  <div className="mt-2 grid gap-4 lg:grid-cols-2">
                    {[
                      { label: "Memory Screen", hindi: "स्मृति स्क्रीन", src: study },
                      { label: "Test Screen", hindi: "परीक्षण स्क्रीन", src: picture },
                    ].map((shown) => (
                      <figure key={shown.label} className="min-w-0">
                        <figcaption className="text-[13px] font-bold text-[#3c4043]">
                          {shown.label} / <span lang="hi">{shown.hindi}</span>
                        </figcaption>
                        {shown.src ? (
                          <div className="mt-1 overflow-x-auto pb-1">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={shown.src} alt={`${shown.label} of part ${m + 1}`} className="block h-auto w-full min-w-[320px] max-w-[560px] select-none border border-[#d9dde0]" draggable={false} />
                          </div>
                        ) : (
                          <p className="mt-1 text-[13px] italic text-[#6b6b6b]">This part has no {shown.label} picture yet.</p>
                        )}
                      </figure>
                    ))}
                  </div>
                ) : picture ? (
                  <div className="mt-2 overflow-x-auto pb-1">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={picture} alt={`${groupName} ${map.group}`} className={`block h-auto w-full min-w-[420px] select-none ${shape === "dots" ? "max-w-[640px]" : "max-w-[520px]"}`} draggable={false} />
                  </div>
                ) : (
                  <p className="mt-1 text-[13px] italic text-[#6b6b6b]">This {groupName.toLowerCase()} has no picture yet.</p>
                )}
              </div>
            )}

            {map.rows.map((row) => {
              // How a computed answer comes about, only where the key of the question is known here.
              const lines = scored && row.key !== null && rules.explain ? rules.explain(row.question.stimulus, settings) : [];
              const words = said(row, scored);
              return (
                <section key={row.question.id} className={map.group === null ? "mt-6 border-t border-[#dddddd] pt-5" : "mt-5"}>
                  <div className="overflow-x-auto pb-1">
                    <QuestionRow
                      shape={shape}
                      question={row.question}
                      settings={settings}
                      number={row.number}
                      chosen={row.choice}
                      answer={scored && row.listed ? (row.key ?? "") : undefined}
                    />
                  </div>
                  <p className="mt-2 text-[14px]">
                    <Badge verdict={row.verdict} scored={scored} />
                    {words}
                  </p>
                  {lines.length > 0 && (
                    <div className="mt-2 max-w-[860px] rounded-lg border border-[#d9dde0] bg-[#fafbfb] px-3 py-2 text-[13.5px] leading-[1.55] text-[#2b2f32]">
                      <p className="font-bold text-[#1e2428]">
                        How the answer comes about / <span lang="hi">उत्तर कैसे निकलता है</span>
                      </p>
                      <div className="mt-1 grid gap-x-6 gap-y-1 md:grid-cols-2">
                        <div>
                          {lines.map((line, i) => (
                            <p key={i}>{line.en}</p>
                          ))}
                        </div>
                        <div lang="hi">
                          {lines.map((line, i) => (
                            <p key={i}>{line.hi}</p>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}
                </section>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}
