import { MAX_QUESTIONS, MAX_TEXT, MAX_TOPIC, OPTION_LETTERS } from "./rules";
import { problemsOf } from "./snapshot";
import type { CbtQuestionInput, CbtSection } from "./types";

/**
 * Questions typed in a spreadsheet and brought into a test in one go.
 *
 * The test setter copies the rows out of Excel or Google Sheets and pastes
 * them, or picks a .csv file. The first row holds the headings; every row
 * under it is one question. Nothing here touches the network or the
 * database, so the panel runs the same check in the browser, before
 * anything is sent, and the server runs it again before anything is saved.
 */

/** The headings, in the order the template has them. */
export const IMPORT_COLUMNS = [
  "section",
  "topic",
  "question_en",
  "question_hi",
  "a_en",
  "b_en",
  "c_en",
  "d_en",
  "a_hi",
  "b_hi",
  "c_hi",
  "d_hi",
  "answer",
  "explanation_en",
  "explanation_hi",
  "image",
] as const;

export type ImportColumn = (typeof IMPORT_COLUMNS)[number];

export interface ImportResult {
  /** The questions that are fit to save, in the sheet's order. */
  rows: CbtQuestionInput[];
  /** What must be put right first, one line each, naming the row as the sheet numbers it. */
  errors: string[];
  /** What the test setter should know but may ignore. */
  notes: string[];
}

/**
 * More text than any real sheet of questions holds. A paste past this is
 * refused here rather than by the server's limit on one request, which
 * says nothing a person can act on.
 */
export const MAX_IMPORT_CHARS = 600000;

const EN_OPTIONS: ImportColumn[] = ["a_en", "b_en", "c_en", "d_en"];
const HI_OPTIONS: ImportColumn[] = ["a_hi", "b_hi", "c_hi", "d_hi"];

/** The other names a heading may go by. People name their columns their own way. */
const OTHER_NAMES: Record<ImportColumn, string[]> = {
  section: [],
  topic: ["chapter", "topic_name", "sub_topic", "subtopic"],
  question_en: ["question", "english", "question_english"],
  question_hi: ["hindi", "question_hindi"],
  a_en: ["a", "option_a", "option_a_en", "a_english", "option_a_english"],
  b_en: ["b", "option_b", "option_b_en", "b_english", "option_b_english"],
  c_en: ["c", "option_c", "option_c_en", "c_english", "option_c_english"],
  d_en: ["d", "option_d", "option_d_en", "d_english", "option_d_english"],
  a_hi: ["option_a_hi", "a_hindi", "option_a_hindi"],
  b_hi: ["option_b_hi", "b_hindi", "option_b_hindi"],
  c_hi: ["option_c_hi", "c_hindi", "option_c_hindi"],
  d_hi: ["option_d_hi", "d_hindi", "option_d_hindi"],
  answer: ["correct", "right", "correct_answer", "right_answer"],
  explanation_en: ["explanation", "solution", "explanation_english", "solution_en"],
  explanation_hi: ["explanation_hindi", "solution_hi", "solution_hindi"],
  image: ["image_url", "picture"],
};

/** A heading as it is compared: small letters and digits only, so "Question EN" and "question_en" are one. */
function plain(heading: string): string {
  return heading.toLowerCase().replace(/[^a-z0-9]/g, "");
}

const KNOWN = new Map<string, ImportColumn>();
for (const column of IMPORT_COLUMNS) {
  KNOWN.set(plain(column), column);
  for (const name of OTHER_NAMES[column]) KNOWN.set(plain(name), column);
}

export function parseImport(text: string, sections: CbtSection[]): ImportResult {
  const errors: string[] = [];
  const notes: string[] = [];
  const result = (rows: CbtQuestionInput[]): ImportResult => ({ rows, errors, notes });

  // Excel puts an invisible mark at the start of a file it saves; it is not part of the first heading.
  const source = (typeof text === "string" ? text : "").replace(/^\uFEFF/, "");
  const list = Array.isArray(sections) ? sections : [];
  if (!source.trim()) {
    errors.push("There is nothing to check yet. Paste the rows from your sheet, with the row of headings first.");
    return result([]);
  }
  if (source.length > MAX_IMPORT_CHARS) {
    errors.push("This is too much text for one go. Bring the questions in two or three parts.");
    return result([]);
  }

  const separator = delimiterOf(source);
  const { records, openQuoteRow } = cut(source, separator);
  const headerAt = records.findIndex((cells) => cells.some((cell) => cell.trim() !== ""));
  if (headerAt < 0) {
    errors.push("There is nothing to check yet. Paste the rows from your sheet, with the row of headings first.");
    return result([]);
  }

  // Which cell of a row holds which column. The first column of a name wins.
  const where = new Map<ImportColumn, number>();
  const unknown: string[] = [];
  records[headerAt].forEach((heading, i) => {
    const column = KNOWN.get(plain(heading));
    if (column && !where.has(column)) where.set(column, i);
    else if (!column && heading.trim()) unknown.push(heading.trim());
  });

  const missing = missingHeadings(where, list.length > 0);
  if (missing.length > 0) {
    errors.push(`Row ${headerAt + 1} must hold the headings, and these are missing: ${missing.join("; ")}. Download the template to see every heading.`);
    return result([]);
  }
  if (unknown.length > 0) {
    notes.push(`${unknown.length === 1 ? "This heading is" : "These headings are"} not known, so ${unknown.length === 1 ? "its column is" : "their columns are"} left out: ${unknown.map((h) => `"${short(h)}"`).join(", ")}.`);
  }
  if (openQuoteRow !== null) {
    errors.push(`Row ${openQuoteRow}: a quotation mark (") is opened in this row and never closed, so the rows after it ran together. Close it, or remove it.`);
  }

  const known = new Set(list.map((s) => s.key));
  const width = records[headerAt].length;
  // A comma typed inside a cell without quotes pushes every later cell one
  // place along, and the answer is then read from the wrong column. A tab
  // cannot be typed into a cell, so a pasted sheet has no such row: a cell
  // past its headings is a stray note there, and is left alone.
  const strict = separator !== "\t";
  const rows: CbtQuestionInput[] = [];
  let examples = 0;

  for (let r = headerAt + 1; r < records.length; r++) {
    const cells = records[r].map(clean);
    if (cells.every((cell) => cell === "")) continue;
    const at = (column: ImportColumn): string => {
      const i = where.get(column);
      return i === undefined ? "" : (cells[i] ?? "");
    };

    const typedAnswer = at("answer");
    const answer = answerIndex(typedAnswer);
    const input: CbtQuestionInput = {
      section: sectionKey(at("section"), list),
      qEn: at("question_en"),
      qHi: at("question_hi"),
      optionsEn: EN_OPTIONS.map(at),
      optionsHi: HI_OPTIONS.map(at),
      answer: answer < 0 ? 0 : answer,
      explainEn: at("explanation_en"),
      explainHi: at("explanation_hi"),
      image: at("image") || null,
      topic: tidyTopic(at("topic")),
    };

    const lines = inputProblems(input, known);
    if (typedAnswer === "") lines.push("the answer is empty (type A, B, C or D)");
    else if (answer < 0) lines.push(`the answer "${short(typedAnswer)}" is not A, B, C or D`);
    // A spreadsheet pads every row to the headings' width, so a longer row is always a shifted one, even when the extra cell is empty.
    if (strict && cells.length > width) {
      lines.push(`it has more cells than the row of headings; a comma inside a cell needs quotation marks round the whole cell ("...")`);
    }

    if (lines.length > 0) {
      for (const line of lines) errors.push(`Row ${r + 1}: ${line}`);
      continue;
    }
    if (/^example\s*:/i.test(input.qEn) || input.qHi.startsWith("उदाहरण:")) examples += 1;
    rows.push(input);
  }

  if (rows.length === 0 && errors.length === 0) errors.push("There are headings but no questions under them.");
  if (rows.length > MAX_QUESTIONS) errors.push(`A test may hold at most ${MAX_QUESTIONS} questions; this sheet has ${rows.length}.`);
  if (examples > 0) notes.push(`${examples} row${examples === 1 ? " looks" : "s look"} like the template's example. Remove ${examples === 1 ? "it" : "them"} from your sheet unless ${examples === 1 ? "it is a real question" : "they are real questions"}.`);
  return result(rows);
}

/**
 * Everything wrong with one question as typed: the checks publishing makes,
 * and the two fields those leave alone. The import and the question form
 * both ask this, so a question the form would refuse cannot come in by a
 * sheet.
 */
export function inputProblems(q: CbtQuestionInput, knownSections: Set<string>): string[] {
  const out = problemsOf(q, knownSections);
  if (q.explainEn.length > MAX_TEXT || q.explainHi.length > MAX_TEXT) out.push(`the explanation is longer than ${MAX_TEXT} characters`);
  if (q.image && !isPictureAddress(q.image)) out.push("the picture must be a web address that starts with https://");
  if (q.topic.length > MAX_TOPIC) out.push(`the topic is longer than ${MAX_TOPIC} characters (a topic is a few words: "Profit and Loss")`);
  return out;
}

/** A topic as it is kept: one line, one space between its words, so "Profit  and Loss" and "Profit and Loss" are one topic. */
export function tidyTopic(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

/**
 * A picture is given by its address. Only a secure address, or one on the
 * portal itself: a student's browser refuses an http picture on an https
 * page, and anything else is not a picture at all.
 */
export function isPictureAddress(address: string): boolean {
  if (address.length > 500 || /\s/.test(address)) return false;
  return /^https:\/\/[^/]+\/./.test(address) || /^\/[^/]/.test(address);
}

/**
 * A small sheet to start from: the headings and two rows that say they
 * are examples. The topic column is left out where the database does not
 * keep topics yet, so a sheet made from the template can always be brought in.
 */
export function templateCsv(sections: CbtSection[], withTopic = true): string {
  return templateRows(sections, withTopic).map((cells) => cells.map(csvCell).join(",")).join("\r\n") + "\r\n";
}

/** The rows of the template: the headings, then the two examples. The Word template is the same rows in a table. */
export function templateRows(sections: CbtSection[], withTopic = true): string[][] {
  const name = (i: number): string => {
    const s = sections[Math.min(i, sections.length - 1)];
    return s ? s.en || s.key : "";
  };
  const examples: string[][] = [
    [
      name(0),
      "Percentage",
      "Example: What is 15% of 240?",
      "उदाहरण: 240 का 15% कितना है?",
      "24",
      "30",
      "36",
      "48",
      "24",
      "30",
      "36",
      "48",
      "C",
      "15% of 240 = 240 × 15 / 100 = 36.",
      "240 का 15% = 240 × 15 / 100 = 36.",
      "",
    ],
    [
      name(1),
      "Chemical formulas",
      "Example: The chemical formula of water is:",
      "उदाहरण: जल का रासायनिक सूत्र है:",
      "H_2O",
      "CO_2",
      "O_2",
      "H_2O_2",
      "H_2O",
      "CO_2",
      "O_2",
      "H_2O_2",
      "A",
      "Water is two atoms of hydrogen and one of oxygen: H_2O.",
      "जल में हाइड्रोजन के दो और ऑक्सीजन का एक परमाणु होता है: H_2O.",
      "",
    ],
  ];
  const topicAt = IMPORT_COLUMNS.indexOf("topic");
  return [[...IMPORT_COLUMNS] as string[], ...examples].map((cells) => (withTopic ? cells : cells.filter((_, i) => i !== topicAt)));
}

/** A cell as a .csv file holds it: in quotes when it has a comma, a quote or a line break in it. */
function csvCell(value: string): string {
  return /[",\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

/**
 * What separates the cells: a tab when the rows were copied out of a sheet,
 * a comma in a .csv file, a semicolon in a .csv saved by an Excel set to a
 * European region. Read off the row of headings, which holds no free text.
 */
function delimiterOf(source: string): string {
  const header = source.split(/\r?\n|\r/).find((line) => line.trim() !== "") ?? "";
  const count = (mark: string) => header.split(mark).length - 1;
  if (count("\t") > 0) return "\t";
  return count(";") > count(",") ? ";" : ",";
}

/**
 * Cuts the text into rows of cells, the way a spreadsheet writes them: a
 * cell holding the separator, a quote or a line break is wrapped in
 * quotes, with every quote inside it doubled. An empty line is an empty
 * row, kept so the rows after it are numbered as the sheet numbers them.
 */
function cut(source: string, separator: string): { records: string[][]; openQuoteRow: number | null } {
  const records: string[][] = [];
  const ends = (ch: string | undefined) => ch === undefined || ch === separator || ch === "\n" || ch === "\r";
  let openQuoteRow: number | null = null;
  let row: string[] = [];
  let i = 0;

  while (i < source.length) {
    let cell = "";
    if (source[i] === '"') {
      const start = i;
      let closed = false;
      i += 1;
      while (i < source.length) {
        if (source[i] !== '"') cell += source[i++];
        else if (source[i + 1] === '"') {
          cell += '"';
          i += 2;
        } else {
          closed = true;
          i += 1;
          break;
        }
      }
      if (!closed) openQuoteRow = openQuoteRow ?? records.length + 1;
      else if (!ends(source[i])) {
        // Not a wrapped cell after all, only one that starts with a quoted word: "Stop" means halt.
        while (!ends(source[i])) i += 1;
        cell = source.slice(start, i);
      }
    } else {
      const start = i;
      while (!ends(source[i])) i += 1;
      cell = source.slice(start, i);
    }
    row.push(cell);

    if (i >= source.length) break;
    if (source[i] === separator) {
      i += 1;
      // A separator at the very end still has an (empty) cell after it.
      if (i >= source.length) row.push("");
      continue;
    }
    i += source[i] === "\r" && source[i + 1] === "\n" ? 2 : 1;
    records.push(row);
    row = [];
  }
  if (row.length > 0) records.push(row);
  return { records, openQuoteRow };
}

/** A cell as it is kept: no space round it, and a line break inside it as one character. */
function clean(cell: string): string {
  return cell.replace(/\r\n?/g, "\n").trim();
}

/** The headings a sheet cannot do without, in words, for those it lacks. */
function missingHeadings(where: Map<ImportColumn, number>, needsSection: boolean): string[] {
  const out: string[] = [];
  if (needsSection && !where.has("section")) out.push("section");
  if (!where.has("question_en") && !where.has("question_hi")) out.push("question_en (or question_hi)");
  OPTION_LETTERS.forEach((letter, i) => {
    if (!where.has(EN_OPTIONS[i]) && !where.has(HI_OPTIONS[i])) out.push(`${EN_OPTIONS[i]} (option ${letter})`);
  });
  if (!where.has("answer")) out.push("answer");
  return out;
}

/** The section's key, from its key or either of its names as typed. What matches none is handed back as typed, to be named in the error. */
function sectionKey(typed: string, sections: CbtSection[]): string {
  if (sections.length === 0) return "";
  const want = loose(typed);
  if (!want) return "";
  const found = sections.find((s) => [s.key, s.en, s.hi].some((name) => loose(name) === want));
  return found ? found.key : typed;
}

/** A name as it is compared: small letters, one space between words. */
function loose(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, " ");
}

/** 0 to 3 from A to D (either case, with or without brackets) or from 1 to 4; -1 for anything else. */
function answerIndex(typed: string): number {
  const m = /^(?:option\s*)?\(?\s*([a-d1-4])\s*\)?\.?$/i.exec(typed.trim());
  if (!m) return -1;
  const mark = m[1].toUpperCase();
  const byLetter = OPTION_LETTERS.findIndex((letter) => letter === mark);
  return byLetter >= 0 ? byLetter : Number(mark) - 1;
}

/** Enough of a long cell to recognise it in an error line. */
function short(value: string): string {
  const oneLine = value.replace(/\s+/g, " ");
  return oneLine.length > 40 ? `${oneLine.slice(0, 40)}…` : oneLine;
}
