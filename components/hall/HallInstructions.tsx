import type { HallShape } from "@/lib/exam/types";
import { otherKind, otherTest } from "@/lib/exam/others";
import { instructionsFor } from "@/lib/hall/instructions";
import { STRIP_EXAMPLE_ANSWERS, drawNameOf, drawable, exampleOf, paragraphOf, solutionOf, type DrawName } from "@/lib/hall/inserts";
import { fillInstruction, instructionCounts, type HallPaper, type HallQuestion, type InstructionCounts } from "@/lib/hall/paper";
import { shapeModule } from "@/lib/hall/shapes";
import type { KindSettings, Stimulus } from "@/lib/hall/types";
import type { OptionValue } from "@/lib/wt/types";
import { HallOptions } from "./HallOptions";
import { QuestionBody } from "./shapes";
import { DigitsQuestion } from "./shapes/DigitsQuestion";
import { OrderingQuestion } from "./shapes/OrderingQuestion";
import { Table1Drawing, Table2Drawing } from "./shapes/OrderingReference";
import { OrderingSolution } from "./shapes/OrderingSolution";
import { StripExample } from "./shapes/StripExample";

/** How much larger than a question the hall draws the worked examples of Test 4 on its instruction screen. Those of Test 2 it draws smaller. */
const EXAMPLE_SCALE = 1.3;

/** A worked example as a question, so that the same drawings and the same radios draw it. It belongs to no paper. */
function exampleQuestion(name: string, stimulus: Stimulus, options: OptionValue[]): HallQuestion {
  return { id: `instructions-${name}`, tableIndex: 0, prompt: { en: "", hi: "" }, options, answer: "", working: { en: "", hi: "" }, stimulus };
}

/**
 * A worked example: the drawing of a question with its radios beside it, the right choice chosen and nothing to
 * click. Null when this kind has no such example, or the example has no single right answer.
 */
function exampleDrawing(shape: HallShape, name: "example1" | "example2", settings: KindSettings): React.ReactElement | null {
  if (shape === "strip") {
    const question = exampleQuestion(name, { v: 1, t: "strip" }, [1, 2, 3, 4, 5]);
    return (
      <div className="flex flex-wrap items-center gap-x-[10px] gap-y-2">
        <StripExample name={name} />
        <HallOptions question={question} chosen={STRIP_EXAMPLE_ANSWERS[name]} />
      </div>
    );
  }

  const example = exampleOf(shape, name);
  if (!example) return null;
  // The right choice is worked out like any other key. Under a Table 1 the owner changed there may be none: then nothing is drawn.
  const right = shapeModule(shape).key(example.stimulus, settings);
  if (right === null) return null;
  const question = exampleQuestion(name, example.stimulus, example.options);
  return (
    <div className="flex flex-wrap items-center gap-x-[10px] gap-y-2">
      {example.stimulus.t === "ordering" ? (
        <OrderingQuestion stimulus={example.stimulus} captions={name === "example1"} scale={EXAMPLE_SCALE} />
      ) : example.stimulus.t === "digits" ? (
        <DigitsQuestion stimulus={example.stimulus} small />
      ) : (
        <QuestionBody shape={shape} question={question} settings={settings} />
      )}
      <HallOptions question={question} chosen={right} />
    </div>
  );
}

/**
 * What the portal draws in the place of a draw mark; null when there is nothing to show. These are plain
 * functions and not components, so that "nothing" really leaves nothing on the screen, not an empty box.
 */
function drawingOf(shape: HallShape, name: DrawName, settings: KindSettings): React.ReactElement | null {
  if (name === "example1" || name === "example2") return exampleDrawing(shape, name, settings);
  if (name === "table1") return <Table1Drawing table1={settings.table1} />;
  if (name === "table2") return <Table2Drawing />;
  const solution = solutionOf(shape, name === "solution1" ? "example1" : "example2", settings);
  return solution ? <OrderingSolution solution={solution} /> : null;
}

/** A picture of a paragraph, as ALP's instruction screen shows one: its width is a share of the column. */
function Picture({ image, widthPct }: { image: string; widthPct?: number }): React.ReactElement {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={image} alt="" className="mt-2 h-auto" style={{ width: `${widthPct ?? 100}%` }} draggable={false} />;
}

/** "1. ...", "2) ...", "(3) ...", "A) ...": a paragraph that is a point of a list stands closer to the one before and is set in a little. */
const POINT = /^(\(?\d{1,2}[.)]|[A-Z]\))\s/;

/** True for a text that is mostly Hindi: it has more Devanagari letters than Latin ones. */
function isHindi(text: string): boolean {
  return (text.match(/[\u0900-\u097f]/g)?.length ?? 0) > (text.match(/[A-Za-z]/g)?.length ?? 0);
}

/** "1 minute", "2 minutes". */
function minutesWords(minutes: number): string {
  return `${minutes} ${minutes === 1 ? "minute" : "minutes"}`;
}

/**
 * The starting text writes the time as "{minutes} minute(s)", because the
 * sentence does not know the number. The screen does: it prints "1 minute"
 * or "2 minutes", as the hall's own sentence reads. Only the mark followed
 * by that very word is touched, so a sentence the owner typed with a
 * number of his own stays as he typed it.
 */
function filled(text: string, counts: InstructionCounts): string {
  const worded = text.replace(/\{(minutes|studyMin|answerMin|gapMin)\} minute\(s\)/g, (mark: string, name: "minutes" | "studyMin" | "answerMin" | "gapMin") => {
    const value = counts[name];
    return typeof value === "number" ? minutesWords(value) : mark;
  });
  return fillInstruction(worded, counts);
}

/** The body of the instruction screen of one hall paper (A1, A12, A13): the grey bar, the test's title in both
 *  languages, the two count lines, then the stored paragraphs in their order with the portal's own drawings.
 *  It holds no clock and no button: HallExam, the Group Instructions dialog and the admin's page put those
 *  round it. It finds the test (number, titles) from paper.category through the catalogue. */
export function HallInstructions(props: {
  paper: HallPaper; // as a candidate holds it; the examples it draws are the portal's own and need no key of the paper
  bar?: string; // the words of the grey bar; default "Group Instructions"
}): React.ReactElement {
  const { paper, bar = "Group Instructions" } = props;
  const kind = otherKind(paper.category);
  const test = otherTest(kind?.test);
  const shape: HallShape = kind?.shape ?? "strip";
  const settings: KindSettings = paper.kindSettings ?? {};
  const counts = instructionCounts(paper);
  // The sentence about the questions on each map is reworded first when the maps differ in size; then the marks are filled.
  const blocks = instructionsFor(paper.instructions ?? [], counts);
  const known = drawable(shape);

  return (
    <div className="bg-white text-[15px] leading-[1.6] text-[#201f1d]">
      {/* The bar stays in its place while the text under it moves, as in the hall. */}
      <div className="sticky top-0 z-10 bg-[#d7dcdf] px-4 py-[7px] text-center text-[17px] font-bold leading-snug text-[#1d2225] sm:text-[19px]">{bar}</div>
      <div className="px-4 pb-8 pt-4 sm:px-7">
        <div className="max-w-[760px]">
          <h2 className="text-center text-[18px] font-bold leading-snug text-black">{test ? `Test ${test.order}: ${test.title}` : paper.displayName}</h2>
          {test && (
            <p className="text-center text-[18px] font-bold leading-snug text-black" lang="hi">
              {test.hindi}
            </p>
          )}
          <div className="mt-4 grid grid-cols-2 gap-x-6 gap-y-2 text-[14px] text-black">
            <p className="font-bold">No. of questions: {counts.questions}</p>
            <p lang="hi">प्रश्नों की संख्या: {counts.questions}</p>
            <p className="font-bold">Time limit: {minutesWords(counts.minutes)}</p>
            <p lang="hi">समय सीमा: {counts.minutes} मिनट</p>
          </div>
        </div>

        {blocks.map((block, i) => {
          const paragraph = paragraphOf(block);

          if (paragraph.kind === "picture") {
            // A place for a picture shows nothing until the owner has put one there. The words of the mark are never printed.
            if (!paragraph.image) return null;
            return (
              <div key={i} className="mt-4 max-w-[760px]">
                <Picture image={paragraph.image} widthPct={paragraph.imageWidthPct} />
              </div>
            );
          }

          if (paragraph.kind === "draw") {
            const name = drawNameOf(paragraph.name);
            // A mark this kind has no drawing for, and an example without a single right answer, show nothing at all.
            const drawing = name && known.includes(name) ? drawingOf(shape, name, settings) : null;
            if (!drawing) return null;
            // A drawing may be wider than a phone: it scrolls sideways by itself and the words round it stay still.
            return (
              <div key={i} className={`mt-4 overflow-x-auto pb-1 ${name === "table1" || name === "table2" ? "max-w-[712px]" : "max-w-full"}`}>
                {drawing}
              </div>
            );
          }

          const en = filled(paragraph.en, counts);
          const hi = filled(paragraph.hi, counts);
          if (!en && !hi && !paragraph.image) return null;
          const point = paragraph.style === "plain" && POINT.test(en || hi);
          const look =
            paragraph.style === "heading"
              ? "mt-6 text-[18px] font-bold leading-snug text-black"
              : paragraph.style === "note"
                ? "mt-4 font-bold italic text-black"
                : point
                  ? "mt-1.5 pl-5"
                  : "mt-4";
          return (
            <div key={i} className={`max-w-[760px] space-y-1 ${look}`}>
              {/* A paragraph in one language is kept on the English side, whichever language it is in. */}
              {en && <p lang={isHindi(en) ? "hi" : undefined}>{en}</p>}
              {hi && <p lang="hi">{hi}</p>}
              {paragraph.image && <Picture image={paragraph.image} widthPct={paragraph.imageWidthPct} />}
            </div>
          );
        })}
      </div>
    </div>
  );
}
