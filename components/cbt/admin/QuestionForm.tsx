"use client";

import { useActionState, useEffect, useState } from "react";
import type { SaveState } from "@/lib/admin-result";
import { ImageUpload } from "@/components/admin/ImageUpload";
import { RichText } from "@/components/cbt/RichText";
import { isPictureAddress } from "@/lib/cbt/import";
import { MAX_TOPIC, OPTION_LETTERS } from "@/lib/cbt/rules";
import { pick } from "@/lib/cbt/score";
import type { CbtQuestionDraft, CbtSection, Lang } from "@/lib/cbt/types";
import { saveQuestion } from "@/app/admin/(panel)/cbt/actions";

const field = "w-full rounded border border-gray-400 px-3 py-2 text-[13px]";
const label = "mb-1 block text-[12px] font-semibold text-gray-700";

/** What the form holds while it is typed in. The answer is -1 until one is chosen. */
interface Fields {
  section: string;
  qEn: string;
  qHi: string;
  optionsEn: string[];
  optionsHi: string[];
  answer: number;
  explainEn: string;
  explainHi: string;
  image: string;
  topic: string;
}

function emptyFields(section: string, topic = ""): Fields {
  return { section, qEn: "", qHi: "", optionsEn: ["", "", "", ""], optionsHi: ["", "", "", ""], answer: -1, explainEn: "", explainHi: "", image: "", topic };
}

function fieldsOf(q: CbtQuestionDraft): Fields {
  return { section: q.section, qEn: q.qEn, qHi: q.qHi, optionsEn: [...q.optionsEn], optionsHi: [...q.optionsHi], answer: q.answer, explainEn: q.explainEn, explainHi: q.explainHi, image: q.image ?? "", topic: q.topic };
}

/**
 * The form for one question: a new one, or the one picked in the list.
 *
 * Every field is kept here as it is typed, for two reasons. The preview
 * under the form is drawn from it, so the setter sees x^2 and H_2O as a
 * student will before saving. And a save the server refuses leaves the
 * typing where it was, to be put right, not to be typed again.
 */
export function QuestionForm({
  testId,
  sections,
  topics,
  draft,
  number,
  onSaved,
  onCancel,
}: {
  testId: string;
  sections: CbtSection[];
  /** The topics this test's questions already carry, to pick from; null where the database does not keep topics yet. */
  topics: string[] | null;
  /** The question being changed; null to add one. */
  draft: CbtQuestionDraft | null;
  /** The number the question has, or will get, in the list. */
  number: number;
  /** Called once a changed question is saved: the list closes the form and shows the outcome. */
  onSaved: (result: SaveState) => void;
  onCancel: () => void;
}) {
  const [fields, setFields] = useState<Fields>(() => (draft ? fieldsOf(draft) : emptyFields(sections[0]?.key ?? "")));
  const set = (change: Partial<Fields>) => setFields((now) => ({ ...now, ...change }));

  const [state, formAction, pending] = useActionState(async (prev: SaveState | null, formData: FormData) => {
    const result = await saveQuestion(prev, formData);
    if (result.ok && draft) onSaved(result);
    // After adding one, the form is ready for the next in the same section and topic: questions are typed a topic at a time.
    else if (result.ok) setFields((now) => emptyFields(now.section, now.topic.replace(/\s+/g, " ").trim()));
    return result;
  }, null);
  // The browser empties a form once its action is done: the section's list goes back to its first choice and the
  // right answer's tick is taken off, whatever this component holds (the boxes of text are spared). Drawing the
  // form once more puts back what it holds: the section kept for the next question, and after a save the server
  // refused, the section and the answer as they were chosen.
  const [, redraw] = useState(0);
  useEffect(() => {
    if (state) redraw((n) => n + 1);
  }, [state]);

  // A question whose section the test no longer has still shows it, so the setter sees what to change.
  const strayed = sections.length > 0 && fields.section !== "" && !sections.some((s) => s.key === fields.section);

  return (
    <form action={formAction} className="mt-5 rounded border border-indigo-200 bg-indigo-50/60 p-4">
      <input type="hidden" name="test_id" value={testId} />
      <input type="hidden" name="id" value={draft?.id ?? ""} />

      <div className="flex flex-wrap items-center gap-3">
        <h3 className="text-[13px] font-bold uppercase tracking-wide text-gray-600">{draft ? `Change question ${number}` : `4 · Add question ${number}`}</h3>
        {draft && (
          <button type="button" onClick={onCancel} className="text-[12px] font-semibold text-rrb-banner hover:underline">
            Cancel, and add a new question instead
          </button>
        )}
      </div>

      <div className={sections.length > 0 || topics ? "mt-3 grid gap-4 sm:grid-cols-2" : "hidden"}>
        {sections.length > 0 && (
          <label className="block">
            <span className={label}>Section</span>
            <select name="section" value={fields.section} onChange={(e) => set({ section: e.target.value })} className={`${field} bg-white`}>
              {sections.map((s) => (
                <option key={s.key} value={s.key}>
                  {s.en || s.key}
                  {s.hi ? ` / ${s.hi}` : ""}
                </option>
              ))}
              {strayed && <option value={fields.section}>{fields.section} (not a section of this test: choose another)</option>}
            </select>
          </label>
        )}
        {topics && (
          <label className="block">
            <span className={label}>Topic (optional): what the question is about</span>
            <input
              name="topic"
              value={fields.topic}
              onChange={(e) => set({ topic: e.target.value })}
              maxLength={MAX_TOPIC}
              list={`topics-${testId}`}
              placeholder="Percentage, Blood Relations, Ohm's Law…"
              autoComplete="off"
              className={`${field} bg-white`}
            />
            <datalist id={`topics-${testId}`}>
              {topics.map((t) => (
                <option key={t} value={t} />
              ))}
            </datalist>
            <span className="mt-1 block text-[11px] text-gray-500">
              Students see it with their result, and the review page shows which topics went badly. Spell a topic the same way each time; the box offers the ones already used.
            </span>
          </label>
        )}
      </div>

      <div className="mt-3 grid gap-4 lg:grid-cols-2">
        <Side
          lang="en"
          question={fields.qEn}
          options={fields.optionsEn}
          explanation={fields.explainEn}
          onQuestion={(qEn) => set({ qEn })}
          onOptions={(optionsEn) => set({ optionsEn })}
          onExplanation={(explainEn) => set({ explainEn })}
        />
        <Side
          lang="hi"
          question={fields.qHi}
          options={fields.optionsHi}
          explanation={fields.explainHi}
          onQuestion={(qHi) => set({ qHi })}
          onOptions={(optionsHi) => set({ optionsHi })}
          onExplanation={(explainHi) => set({ explainHi })}
        />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <fieldset>
          <legend className={label}>The right answer</legend>
          <div className="flex flex-wrap gap-2">
            {OPTION_LETTERS.map((letter, i) => (
              <label
                key={letter}
                className={`flex cursor-pointer items-center gap-2 rounded border px-4 py-2 text-[14px] font-bold ${fields.answer === i ? "border-green-600 bg-green-50 text-green-800" : "border-gray-400 bg-white text-gray-800"}`}
              >
                <input type="radio" name="answer" value={i} required checked={fields.answer === i} onChange={() => set({ answer: i })} className="h-4 w-4" />
                {letter}
              </label>
            ))}
          </div>
        </fieldset>

        <div>
          <label className="block">
            <span className={label}>Picture under the question (only when it needs one)</span>
            <input name="image" value={fields.image} onChange={(e) => set({ image: e.target.value })} placeholder="https://…/picture.png" maxLength={500} className={`${field} bg-white`} />
          </label>
          <div className="mt-2">
            <ImageUpload onUploaded={(url) => set({ image: url })} label="Upload a picture…" hint="or paste its web address above" />
          </div>
        </div>
      </div>

      <p className="mt-3 text-[11px] text-gray-600">
        Powers and chemical formulas: type <code className="rounded bg-white px-1">x^2</code> for x<sup>2</sup> and <code className="rounded bg-white px-1">H_2O</code> for H<sub>2</sub>O. For more than
        one character use braces: <code className="rounded bg-white px-1">x^&#123;10&#125;</code>, <code className="rounded bg-white px-1">a_&#123;n+1&#125;</code>. A new line in a box is a new line on screen.
      </p>

      <div className="mt-3 rounded border border-dashed border-gray-400 bg-white p-3">
        <p className="text-[12px] font-bold text-gray-700">As a student will see it</p>
        <div className="mt-2 grid gap-3 lg:grid-cols-2">
          <Preview lang="en" fields={fields} />
          <Preview lang="hi" fields={fields} />
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button type="submit" disabled={pending} className="rounded bg-indigo-800 px-6 py-2 text-sm font-semibold text-white hover:bg-indigo-900 disabled:opacity-60">
          {pending ? "Saving…" : draft ? `Save question ${number}` : "Add this question"}
        </button>
        {state && (
          <span role={state.ok ? "status" : "alert"} className={`text-[13px] font-semibold ${state.ok ? "text-green-700" : "text-red-700"}`}>
            {state.ok ? `✓ ${state.message}. The form is ready for the next one.` : `✕ Not saved — ${state.message}`}
          </span>
        )}
      </div>
    </form>
  );
}

/** One language's half of the form: the question, its four options, the explanation. */
function Side({
  lang,
  question,
  options,
  explanation,
  onQuestion,
  onOptions,
  onExplanation,
}: {
  lang: Lang;
  question: string;
  options: string[];
  explanation: string;
  onQuestion: (value: string) => void;
  onOptions: (value: string[]) => void;
  onExplanation: (value: string) => void;
}) {
  const hindi = lang === "hi";
  return (
    <div className="rounded border border-gray-300 bg-white p-3" lang={hindi ? "hi" : undefined}>
      <p className="text-[12px] font-bold text-gray-900">{hindi ? "Hindi · हिंदी" : "English"}</p>
      <label className="mt-2 block">
        <span className={label}>Question</span>
        <textarea name={`q_${lang}`} rows={3} value={question} onChange={(e) => onQuestion(e.target.value)} className={field} />
      </label>
      {OPTION_LETTERS.map((letter, i) => (
        <label key={letter} className="mt-2 flex items-center gap-2">
          <span className="w-5 shrink-0 text-[13px] font-bold text-gray-700">{letter}</span>
          <input
            name={`option_${lang}_${i}`}
            value={options[i] ?? ""}
            onChange={(e) => onOptions(options.map((old, at) => (at === i ? e.target.value : old)))}
            aria-label={`Option ${letter}, ${hindi ? "Hindi" : "English"}`}
            className={field}
          />
        </label>
      ))}
      <label className="mt-3 block">
        <span className={label}>Explanation, shown with the result (may be left empty)</span>
        <textarea name={`explain_${lang}`} rows={2} value={explanation} onChange={(e) => onExplanation(e.target.value)} className={field} />
      </label>
    </div>
  );
}

/** The question as the test and the result will draw it in one language, the other standing in where this one is empty. */
function Preview({ lang, fields }: { lang: Lang; fields: Fields }) {
  const hindi = lang === "hi";
  const question = pick(lang, fields.qEn, fields.qHi);
  const explanation = pick(lang, fields.explainEn, fields.explainHi);
  const own = hindi ? fields.qHi : fields.qEn;
  return (
    <div className="rounded border border-gray-200 bg-gray-50 p-3" lang={hindi && own.trim() ? "hi" : undefined}>
      <p className="text-[11px] font-bold uppercase tracking-wide text-gray-500">{hindi ? "Reading in Hindi" : "Reading in English"}</p>
      {!question.trim() ? (
        <p className="mt-1 text-[13px] text-gray-400">The question shows here as you type.</p>
      ) : (
        <>
          {!own.trim() && <p className="mt-1 text-[11px] font-semibold text-amber-800">{hindi ? "No Hindi typed: this student gets the English." : "No English typed: this student gets the Hindi."}</p>}
          <p className="mt-1 text-[14px] leading-relaxed text-gray-900">
            <RichText text={question} />
          </p>
        </>
      )}
      {fields.image && isPictureAddress(fields.image) && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={fields.image} alt="" className="mt-2 max-h-40 max-w-full rounded border border-gray-200 bg-white" />
      )}
      <ol className="mt-2 space-y-1">
        {OPTION_LETTERS.map((letter, i) => {
          const option = pick(lang, fields.optionsEn[i] ?? "", fields.optionsHi[i] ?? "");
          const right = fields.answer === i;
          return (
            <li key={letter} className={`flex items-baseline gap-2 rounded border px-2 py-1 text-[13px] ${right ? "border-green-500 bg-green-50" : "border-gray-200 bg-white"}`}>
              <span className="font-bold text-gray-600">{letter}.</span>
              <span className="min-w-0 flex-1 text-gray-900">{option.trim() ? <RichText text={option} /> : <span className="text-gray-400">(empty)</span>}</span>
              {right && <span className="shrink-0 text-[11px] font-bold text-green-700">✓ right answer</span>}
            </li>
          );
        })}
      </ol>
      {explanation.trim() && (
        <p className="mt-2 rounded bg-white px-2 py-1 text-[12px] leading-relaxed text-gray-700">
          <b>Explanation:</b> <RichText text={explanation} />
        </p>
      )}
    </div>
  );
}
