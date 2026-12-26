/**
 * Checks the rules of the shapes of a hall question (lib/hall/shapes),
 * the starting instruction texts (lib/hall/instructions.ts) and the lines
 * of such a text that the screen draws instead of printing
 * (lib/hall/inserts.ts).
 *
 * The answers of Tests 2 and 4 are worked out by the portal, so a mistake
 * here would mark a whole paper wrongly. Every vector below was worked out
 * by hand from the official sample paper: the four rows of Test 2, the two
 * solved examples of Test 4, and its two "main" questions, whose results
 * are not among their answer figures and which the form must refuse.
 *
 *   node scripts/verify-hall-shapes.mjs
 */
import { execSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const out = mkdtempSync(join(tmpdir(), "ts-"));
// The compiled copies are thrown away however the script ends.
process.on("exit", () => rmSync(out, { recursive: true, force: true }));

const TSC = `--outDir "${out}" --rootDir . --module commonjs --target ES2022 --strict --skipLibCheck`;

// What this script is about. index.ts pulls in the five shapes, the hall's types and Table 2.
execSync(`npx tsc lib/hall/shapes/index.ts lib/hall/instructions.ts lib/hall/inserts.ts lib/wt/parse-instructions.ts ${TSC}`, { cwd: root, stdio: "inherit" });

// Two neighbours the shapes must agree with. They are checked against when they are there and compile.
const neighbours = ["lib/hall/paper.ts", "lib/exam/asm.ts", "lib/exam/sc.ts", "lib/exam/metro.ts"].filter((file) => existsSync(join(root, file)));
let neighboursCompiled = neighbours.length > 0;
if (neighboursCompiled) {
  try {
    execSync(`npx tsc ${neighbours.join(" ")} ${TSC}`, { cwd: root, stdio: "pipe" });
  } catch {
    neighboursCompiled = false;
  }
}

const require = createRequire(import.meta.url);
const lib = (file) => require(join(out, "lib", file));
const optional = (file) => (neighboursCompiled && existsSync(join(out, "lib", file)) ? lib(file) : null);

const shapes = lib("hall/shapes/index.js");
const { digits } = lib("hall/shapes/digits.js");
const { ordering } = lib("hall/shapes/ordering.js");
const { route } = lib("hall/shapes/route.js");
const { statement } = lib("hall/shapes/statement.js");
const { strip } = lib("hall/shapes/strip.js");
const { dots } = lib("hall/shapes/dots.js");
const { yesno } = lib("hall/shapes/yesno.js");
const { memory } = lib("hall/shapes/memory.js");
const figures = lib("hall/figures.js");
const { OFFICIAL_TABLE1 } = lib("hall/types.js");
const instructions = lib("hall/instructions.js");
const inserts = lib("hall/inserts.js");
const editor = lib("wt/parse-instructions.js");
const paper = optional("hall/paper.js");
const catalogue = optional("exam/asm.js");
const sectionController = optional("exam/sc.js");

let passed = 0;
let failed = 0;
const check = (ok, label, detail = "") => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${label}${detail ? `  (${detail})` : ""}`);
  if (ok) passed += 1;
  else failed += 1;
};
const show = (value) => (value === undefined ? "undefined" : JSON.stringify(value));
const same = (a, b) => show(a) === show(b);
/** The first thing of a list as a detail to print, or nothing when the list is empty. */
const firstBad = (list) => (list.length > 0 ? show(list[0]) : "");
/** The sentences of a paste's problems, in order. */
const said = (read) => read.problems.map((problem) => problem.message);
/** The first sentence of a list, or "" when the list is empty: a check that finds nothing fails in words. */
const firstOf = (sentences) => sentences[0] ?? "";
/** A question as the database would hold it after a save: the key the server worked out, or the one that was typed. */
const stored = (rules, question, settings = {}, position = 0) => ({
  position,
  options: question.options,
  answer: rules.computed ? rules.key(question.stimulus, settings) : (question.typedAnswer ?? ""),
  imageUrl: question.imageUrl,
  stimulus: question.stimulus,
  promptEn: question.promptEn,
  promptHi: question.promptHi,
});

const SHAPES = ["strip", "digits", "route", "ordering", "statement"];
const MODULES = { strip, digits, route, ordering, statement };

// ---------------------------------------------------------------------------
// 1. The five modules and what each says about itself.
// ---------------------------------------------------------------------------

check(
  SHAPES.every((shape) => shapes.shapeModule(shape) === MODULES[shape] && MODULES[shape].shape === shape),
  "shapeModule gives the module of each of the five shapes",
);
{
  const manners = (m) => `${m.layout} ${m.paging} ${m.computed ? "computed" : "typed"} ${m.scored ? "marked" : "not marked"}`;
  check(manners(strip) === "S all typed marked", "Test 1 (strip): one column, one page, typed key, marked", manners(strip));
  check(manners(digits) === "S all computed marked", "Test 2 (digits): one column, one page, computed key, marked", manners(digits));
  check(manners(route) === "D group typed marked", "Test 3 (route): two panes, one map a page, typed key, marked", manners(route));
  check(manners(ordering) === "D all computed marked", "Test 4 (ordering): two panes, one page, computed key, marked", manners(ordering));
  check(manners(statement) === "S all typed not marked", "Test 5 (statement): one column, one page, no key, not marked", manners(statement));
  check(
    typeof digits.explain === "function" && typeof ordering.explain === "function" && !strip.explain && !route.explain && !statement.explain,
    "only the two shapes the portal can solve explain their answer",
  );
}

// ---------------------------------------------------------------------------
// 2. Test 2, Selective Attention: the four rows of the official sample.
// ---------------------------------------------------------------------------

const ROWS = [
  { line: "26142654262432642641426326426324262142624524212624 | 25 37 19 23 28", sum: 23, letter: "D" },
  { line: "42624243262432426124252624232426241262526324214261 | 18 26 34 29 25", sum: 26, letter: "B" },
  { line: "16421463245642321616216121461242632124625124614261 | 40 28 37 31 34", sum: 31, letter: "D" },
  { line: "24324124434216241434142314162632145212326421462342 | 32 35 39 26 29", sum: 35, letter: "B" },
];
{
  const read = digits.parse(ROWS.map((row) => row.line).join("\n"), {});
  check(read.problems.length === 0 && read.questions.length === 4, "Test 2: the four official rows are read without a problem", show(said(read)));
  ROWS.forEach((row, i) => {
    const question = read.questions[i];
    const key = digits.key(question.stimulus, {});
    const summary = shapes.digitsSummary(question.stimulus, {});
    check(key === row.letter, `Test 2 row ${i + 1}: the odd digits add up to ${row.sum}, answer ${row.letter}`, `key ${show(key)}`);
    check(summary === `50 digits · odd digits add up to ${row.sum} · answer ${row.letter}`, `Test 2 row ${i + 1}: the line under the box`, summary);
  });

  const sample = read.questions[0];
  check(
    same(sample, {
      promptEn: "",
      promptHi: "",
      options: ["A", "B", "C", "D", "E"],
      stimulus: { v: 1, t: "digits", digits: "26142654262432642641426326426324262142624524212624", cells: [25, 37, 19, 23, 28] },
      imageUrl: null,
      typedAnswer: null,
    }),
    "Test 2: a row is stored as the plan says (digits, five cells, choices A to E, no typed answer)",
    show(sample),
  );
  check(
    same(digits.explain(sample.stimulus, {}), [
      { en: "The sum of odd numbers is 23 hence the answer will be 'D'.", hi: "विषम संख्याओं का योग 23 है। अतः सही उत्तर विकल्प D होगा।" },
    ]),
    "Test 2: the review line is in the official wording, in both languages",
  );

  const good = stored(digits, sample);
  check(same(digits.check(good, {}), []), "Test 2: a stored row with the right key is in order");
  check(
    same(digits.check({ ...good, answer: "A" }, {}), ["the stored answer is A, but the odd digits give D. Save the question again."]),
    "Test 2: a stored key that is not the one the row gives is caught",
    show(digits.check({ ...good, answer: "A" }, {})),
  );
  check(same(digits.check({ ...good, answer: "" }, {}), ["the answer has not been worked out yet. Save the question again."]), "Test 2: a row without a stored key is caught");
  check(digits.check({ ...good, options: ["A", "B", "C", "D"] }, {}).length === 1, "Test 2: a row whose choices are not A to E is caught");

  // Spaces inside the row and commas between the numbers are only a way of typing.
  const spaced = digits.parse("26142 65426 24326 42641 42632 64263 24262 14262 45242 12624 | 25, 37, 19, 23, 28", {});
  check(same(spaced.questions, [sample]) && spaced.problems.length === 0, "Test 2: spaces inside the row and commas between the numbers give the same question");
}

// Test 2: the sentences of the form, on the lines the plan names.
{
  const paste = [
    ROWS[0].line, // 1
    "# a line that starts with # is a note and is passed over", // 2
    "26142654272432642641426326426324262142624524212624 | 25 37 19 23 28", // 3: a 7
    "", // 4
    "135 | 26 9 26 1 2", // 5: 26 twice
    "264264264264264264264264264264264264264264264264 | 1 2 3 4 0", // 6: 48 digits, no odd digit, sum 0
  ].join("\n");
  const read = digits.parse(paste, {});
  check(
    same(read.problems, [
      { line: 3, message: 'Line 3: only the digits 1 to 6 may be used. Found "7".' },
      { line: 5, message: "Line 5: two of A to E are both 26. They must be five different numbers." },
    ]),
    "Test 2: a wrong digit and a number given twice are said with their line",
    show(said(read)),
  );
  check(read.questions.length === 2, "Test 2: a line with a problem makes no question, the others do", String(read.questions.length));
  check(
    same(shapes.digitsNotes(paste), [{ line: 6, message: "Line 6 has 48 digits; the other rows have 50." }]),
    "Test 2: a row of another length gets a note, and the note is not a problem",
    show(shapes.digitsNotes(paste)),
  );
  check(same(shapes.digitsNotes(ROWS[0].line), []), "Test 2: one row alone gets no note");
  check(
    same(shapes.digitsNotes("264264 | 1 2 3 4 0", [50, 50, 50]), [{ line: 1, message: "Line 1 has 6 digits; the other rows have 50." }]),
    "Test 2: a new row is compared with the rows the paper already holds",
  );

  const one = (line) => said(digits.parse(`\n\n${line}`, {}));
  check(same(one("2614 | 25 37 19 23"), ["Line 3: five numbers are needed after the bar, for A to E. Found 4."]), "Test 2: four numbers after the bar", show(one("2614 | 25 37 19 23")));
  check(
    same(one("16421463245642321616216121461242632124625124614261 | 40 28 37 30 34"), ["Line 3: the odd digits add up to 31, but none of A to E is 31."]),
    "Test 2: no cell holds the sum",
  );
  check(same(one("2614 25 37 19 23 28"), ["Line 3: a bar | is needed between the row of digits and the five numbers."]), "Test 2: a line without a bar");
  check(same(one("2614 | 25 37 | 19 23 28"), ["Line 3: only one bar | may be used, between the row of digits and the five numbers."]), "Test 2: a line with two bars");
  check(same(one(" | 25 37 19 23 28"), ["Line 3: the row of digits is missing before the bar."]), "Test 2: a line without a row");
  check(
    same(one("135 | 9 2 3 4 x"), ['Line 3: "x" cannot be one of the five numbers. Use whole numbers, parted by spaces or commas.']),
    "Test 2: something that is not a number among the five",
  );
  check(one("2a14 | 1 2 3").length === 2, "Test 2: two things wrong on one line are both said", show(one("2a14 | 1 2 3")));
  check(same(one("2614 | 25 37 19 23 28 5"), ["Line 3: five numbers are needed after the bar, for A to E. Found 6."]), "Test 2: six numbers after the bar");

  // The key itself, asked directly about data no form would make.
  const keyOf = (row, cells) => digits.key({ v: 1, t: "digits", digits: row, cells }, {});
  check(keyOf("135", [9, 1, 2, 3, 4]) === "A" && keyOf("135", [1, 2, 3, 4, 9]) === "E", "Test 2: the key is the letter of the cell that holds the sum, first or last");
  check(keyOf("135", [9, 9, 1, 2, 3]) === null, "Test 2: no key when two cells hold the sum");
  check(keyOf("135", [8, 1, 2, 3, 4]) === null, "Test 2: no key when no cell holds the sum");
  check(keyOf("1357", [16, 9, 1, 2, 3]) === null && keyOf("", [0, 1, 2, 3, 4]) === null, "Test 2: no key for a row with a digit outside 1 to 6, or for no row");
  check(keyOf("135", [9, 1, 2, 3]) === null && keyOf("135", [9, 1, 2, 3, 4, 5]) === null, "Test 2: no key unless there are exactly five cells");
  check(keyOf("246246", [0, 1, 2, 3, 4]) === "A" && keyOf("222223", [3, 13, 2, 5, 6]) === "A", "Test 2: even digits are never added");
}

// ---------------------------------------------------------------------------
// 3. Test 4, Information Ordering: the official examples and "main" questions.
// ---------------------------------------------------------------------------

const BOXES = [
  { line: "6 | XXX -XX XX- X-X | 8 6 2 7 3", figure: 6, marks: "XXX-XXXX-X-X", totals: [8, 4, 5, 3], result: 3, answer: 5 },
  { line: "4 | X-X X-X XXX XX- | 3 8 2 7 4", figure: 4, marks: "X-XX-XXXXXX-", totals: [8, 9, 13, 8], result: 8, answer: 2 },
];
const REFUSED = [
  { line: "3 | X-X XXX X-X X-X | 5 9 3 7 6", figure: 3, marks: "X-XXXXX-XX-X", totals: [7, 5, 10, 8], result: 8 },
  { line: "6 | XX- XXX X-X X-X | 3 8 2 7 10", figure: 6, marks: "XX-XXXX-XX-X", totals: [5, 3, 8, 6], result: 6 },
];
{
  check(same(OFFICIAL_TABLE1, { A: [1, -2, 3], B: [2, -3, -1], C: [2, -1, 3], D: [-3, -2, 1] }), "Test 4: the official Table 1 is the one the vectors were worked out with");

  const read = ordering.parse(BOXES.map((box) => box.line).join("\n"), {});
  check(read.problems.length === 0 && read.questions.length === 2, "Test 4: the two official examples are read without a problem", show(said(read)));
  BOXES.forEach((box, i) => {
    const run = shapes.runBoxes(box.figure, box.marks, OFFICIAL_TABLE1);
    check(same(run, { final: box.result, steps: box.totals }), `Test 4 example ${i + 1}: running totals ${box.totals.join(", ")}, result ${box.result}`, show(run));
    const question = read.questions[i];
    check(ordering.key(question.stimulus, {}) === box.answer, `Test 4 example ${i + 1}: result ${box.result} is choice ${box.answer}`, show(ordering.key(question.stimulus, {})));
    check(question.stimulus.marks === box.marks && question.stimulus.figure === box.figure, `Test 4 example ${i + 1}: the places are stored as twelve characters`, question.stimulus.marks);
  });

  const example = read.questions[0];
  check(
    same(example, { promptEn: "", promptHi: "", options: [1, 2, 3, 4, 5], stimulus: { v: 1, t: "ordering", figure: 6, marks: "XXX-XXXX-X-X", row: [8, 6, 2, 7, 3] }, imageUrl: null, typedAnswer: null }),
    "Test 4: a question is stored as the plan says (figure, twelve places, five answer figures, choices 1 to 5)",
    show(example),
  );
  check(
    shapes.orderingSummary(example.stimulus, {}) === "6 -> A 8 -> B 4 -> C 5 -> D 3 · result figure 3 · answer 5",
    "Test 4: the line under the box",
    shapes.orderingSummary(example.stimulus, {}),
  );
  {
    const review = ordering.explain(example.stimulus, {});
    check(
      same(
        review.map((step) => step.en),
        [
          "Test figure: figure 6 of Table 2, so the value is 6.",
          "Process box A: 6 + 1 = 7, 7 - 2 = 5, 5 + 3 = 8.",
          "Process box B: 8 - 3 = 5, 5 - 1 = 4.",
          "Process box C: 4 + 2 = 6, 6 - 1 = 5.",
          "Process box D: 5 - 3 = 2, 2 + 1 = 3.",
          "The result is 3. Figure 3 of Table 2 is answer figure 5.",
          "Hence Answer is 5",
        ],
      ),
      "Test 4: the review gives the sums of the official solved example, box by box",
      show(review.map((step) => step.en)),
    );
    check(review.every((step) => step.hi.trim() !== "" && step.hi !== step.en), "Test 4: every line of the review has its Hindi");
    check(same(review[review.length - 1], { en: "Hence Answer is 5", hi: "अत: उत्तर 5 है ।" }), "Test 4: the review ends with the closing sentence of the official solved example, on a line of its own");
    const second = ordering.explain(read.questions[1].stimulus, {});
    check(second[3]?.en === "Process box C: 9 + 2 = 11, 11 - 1 = 10, 10 + 3 = 13.", "Test 4 example 2: the total passes 13 in between, as in the official solution", second[3]?.en);
    check(same(second[second.length - 1], { en: "Hence Answer is 2", hi: "अत: उत्तर 2 है ।" }), "Test 4 example 2: the review ends with \"Hence Answer is 2\"");
    // A box without any X keeps the value, and the review says so instead of leaving the box out.
    const still = ordering.explain({ v: 1, t: "ordering", figure: 5, marks: "---X--------", row: [7, 1, 2, 3, 4] }, {});
    check(
      same(still.map((step) => step.en), ["Test figure: figure 5 of Table 2, so the value is 5.", "Process box A: no X, so the value stays 5.", "Process box B: 5 + 2 = 7.", "Process box C: no X, so the value stays 7.", "Process box D: no X, so the value stays 7.", "The result is 7. Figure 7 of Table 2 is answer figure 1.", "Hence Answer is 1"]),
      "Test 4: a box without an X is named in the review with the value it keeps",
      show(still.map((step) => step.en)),
    );
    // Under another Table 1 the same example is solved with that table, or not at all when it then has no answer.
    const other = { table1: { A: [1, -2, 3], B: [2, -3, -1], C: [2, -1, 3], D: [-3, -2, 6] } };
    check(ordering.explain(example.stimulus, other).some((step) => step.en === "Process box D: 5 - 3 = 2, 2 + 6 = 8.") && ordering.explain(example.stimulus, other).at(-1)?.en === "Hence Answer is 1", "Test 4: the review is worked out under the paper's own Table 1");
    check(same(ordering.explain(example.stimulus, { table1: { A: [1, -2, 3], B: [2, -3, -1], C: [2, -1, 3], D: [-3, -2, 2] } }), []), "Test 4: an example that has no answer under the paper's Table 1 gets no review");
    check(same(digits.explain({ v: 1, t: "digits", digits: "135", cells: [8, 1, 2, 3, 4] }, {}), []) && same(ordering.explain({ v: 1, t: "strip" }, {}), []) && same(digits.explain({ v: 1, t: "strip" }, {}), []), "a question without an answer, or of another shape, gets no review");
  }

  // The two "main" questions of the official sample: their results are not among their answer figures.
  REFUSED.forEach((box, i) => {
    const run = shapes.runBoxes(box.figure, box.marks, OFFICIAL_TABLE1);
    check(same(run, { final: box.result, steps: box.totals }), `Test 4 main question ${i + 1}: running totals ${box.totals.join(", ")}, result ${box.result}`, show(run));
    const refused = ordering.parse(box.line, {});
    const stated = `the result is figure ${box.result}, and none of the five answer figures is ${box.result}.`;
    check(
      refused.questions.length === 0 && same(refused.problems, [{ line: 1, message: `Line 1: ${stated}` }]),
      `Test 4 main question ${i + 1} is refused: "${stated}"`,
      show(said(refused)),
    );
    // Should such a question ever be in the database, it is refused there as well, with the same words.
    const row = { position: 0, options: [1, 2, 3, 4, 5], answer: 1, imageUrl: null, stimulus: { v: 1, t: "ordering", figure: box.figure, marks: box.marks, row: box.line.split("|")[2].trim().split(" ").map(Number) } };
    check(same(ordering.check(row, {}), [stated]) && ordering.key(row.stimulus, {}) === null, `Test 4 main question ${i + 1}: stored, it has no key and the check says the same`, show(ordering.check(row, {})));
  });

  const good = stored(ordering, example);
  check(good.answer === 5 && same(ordering.check(good, {}), []), "Test 4: a stored question with the right key is in order");
  check(
    same(ordering.check({ ...good, answer: 2 }, {}), ["the stored answer is 2, but Table 1 gives 5. Save the question again."]),
    "Test 4: a stored key that is not the one Table 1 gives is caught",
    show(ordering.check({ ...good, answer: 2 }, {})),
  );

  // Table 1 is a setting of the paper: another table, another answer.
  {
    const other = { table1: { A: [1, -2, 3], B: [2, -3, -1], C: [2, -1, 3], D: [-3, -2, 6] } };
    const run = shapes.runBoxes(6, "XXX-XXXX-X-X", other.table1);
    check(run.final === 8 && ordering.key(example.stimulus, other) === 1, "Test 4: with another Table 1 the same question has another key", `${show(run)} key ${show(ordering.key(example.stimulus, other))}`);
    check(ordering.check(good, other).length === 1, "Test 4: a key worked out with the old table is caught after the table changes", show(ordering.check(good, other)));
    const broken = { table1: { A: [1, -2, 3], B: [2, -3, -1], C: [2, -1, 3] } };
    const sentence = 'Table 1 of this paper is not complete. Open "Settings of this test" and save Table 1 again.';
    check(
      same(ordering.parse(BOXES[0].line, broken), { questions: [], problems: [{ message: sentence }] }) && ordering.key(example.stimulus, broken) === null && same(ordering.check(good, broken), [sentence]),
      "Test 4: with a Table 1 that is not whole no key is worked out, and the reason is said",
    );
    check(same(shapes.checkQuestions("ordering", [good, good, good], broken), [sentence]) && shapes.NO_TABLE === sentence, "Test 4: and the paper's check says it once, not once for every question");
    // Each of these is wrong only in a place the first example does not use (B has no X at Level-1, D none at Level-2).
    for (const table1 of [{ A: [1, -2, 3], B: [2.5, -3, -1], C: [2, -1, 3], D: [-3, -2, 1] }, { A: [1, -2, 3], B: [2, -3, -1], C: [2, -1, 3], D: [-3, null, 1] }, { A: [1, -2, 3], B: ["2", -3, -1], C: [2, -1, 3], D: [-3, -2, 1] }, { A: [1, -2, 3], B: [2, -3, -1], C: [2, -1, 3], D: [-3, -2, 1, 0] }, [], "A"]) {
      check(ordering.key(example.stimulus, { table1 }) === null, `Test 4: no key from a Table 1 like ${show(table1)}`);
    }
  }
}

// Test 4: the sentences of the form, on the lines the plan names.
{
  const two = (line) => said(ordering.parse(`${BOXES[0].line}\n${line}`, {}));
  check(same(two("14 | XXX -XX XX- X-X | 8 6 2 7 3"), ['Line 2: the test figure must be a number from 1 to 12. Found "14".']), "Test 4: a test figure that is not 1 to 12", show(two("14 | XXX -XX XX- X-X | 8 6 2 7 3")));
  check(same(two("6 | XXX -XX XX X-X | 8 6 2 7 3"), ['Line 2: box C needs three places, each X or -. Found "XX".']), "Test 4: a box with two places", show(two("6 | XXX -XX XX X-X | 8 6 2 7 3")));
  check(same(two("6 | XXX -XX XX- X-X | 8 6 2 7"), ["Line 2: five answer figures are needed, each from 1 to 12. Found 4."]), "Test 4: four answer figures");
  check(same(two("6 | XXX -XX XX- X-X | 8 6 7 7 3"), ["Line 2: figure 7 is among the answer figures twice."]), "Test 4: an answer figure given twice");
  check(
    same(said(ordering.parse(`\n\n\n12 | --- X-- --- --- | 1 2 3 4 5`, {})), ["Line 4: the result is 14, which is not a figure of Table 2 (1 to 12)."]),
    "Test 4: a result that is not a figure of Table 2",
    show(said(ordering.parse(`\n\n\n12 | --- X-- --- --- | 1 2 3 4 5`, {}))),
  );
  check(same(two("6 | XXX -XX XX- X-X | 8 6 2 7 13"), ['Line 2: "13" is not an answer figure. Five are needed, each from 1 to 12.']), "Test 4: an answer figure that is not 1 to 12");
  check(same(two("6 | XXX -XX XX- X-X X-X | 8 6 2 7 3"), ["Line 2: there are four boxes, A to D, with three places each. Found 5 groups."]), "Test 4: five boxes");
  check(two("6 XXX -XX XX- X-X 8 6 2 7 3").length === 1 && firstOf(two("6 XXX -XX XX- X-X 8 6 2 7 3")).startsWith("Line 2: three parts are needed"), "Test 4: a line without its two bars");
  check(two("0 | XXX -XX | 8 6").length === 3, "Test 4: three things wrong on one line are all said", show(two("0 | XXX -XX | 8 6")));
  const typed = ordering.parse("6 | xxx-xxxx-x-x | 8,6,2,7,3", {});
  check(
    typed.problems.length === 0 && typed.questions[0].stimulus.marks === "XXX-XXXX-X-X" && same(typed.questions[0].stimulus.row, [8, 6, 2, 7, 3]),
    "Test 4: small x, no space between the boxes and commas between the figures give the same question",
  );
}

// ---------------------------------------------------------------------------
// 4. Table 2: the twelve figures, by the rule of the plan.
// ---------------------------------------------------------------------------

{
  const NAMES = [
    "small empty square", "big empty square", "small filled square", "big filled square",
    "small empty circle", "big empty circle", "small filled circle", "big filled circle",
    "small empty triangle", "big empty triangle", "small filled triangle", "big filled triangle",
  ];
  for (let n = 1; n <= 12; n++) {
    const figure = figures.figureOf(n);
    const byRule = {
      n,
      form: ["square", "circle", "triangle"][Math.floor((n - 1) / 4)],
      size: (n - 1) % 2 === 1 ? "big" : "small",
      fill: (n - 1) % 4 >= 2 ? "filled" : "empty",
    };
    const named = figure ? `${figure.size} ${figure.fill} ${figure.form}` : "none";
    check(same(figure, byRule) && named === NAMES[n - 1], `Table 2: figure ${n} is a ${NAMES[n - 1]}`, named);
  }
  check(figures.figureOf(0) === null && figures.figureOf(13) === null && figures.FIGURE_COUNT === 12, "Table 2 has twelve figures and no others");
}

// ---------------------------------------------------------------------------
// 5. Test 5, Personality: eight parts, and never a key.
// ---------------------------------------------------------------------------

const STATEMENTS = [
  "I like to plan my day. | Yes | Sometimes | No | मुझे अपने दिन की योजना बनाना पसंद है। | हाँ | कभी-कभी | नहीं",
  "I like to watch team games. | Yes | Occasionally | no. | मैं टीम वाले खेलों को देखना पसंद करता हूं। | हाँ | कभी  कभी | नहीं",
  "I prefer people who: | are reserved, | (are) in between, | make friends quickly | मैं ऐसे लोगों को पसंद करता हूं जो | गम्भीर  हों | दोनों के बीच के हों | जल्दी दोस्त बना लेते हों",
];
{
  const read = statement.parse(STATEMENTS.join("\n"), {});
  check(read.problems.length === 0 && read.questions.length === 3, "Test 5: three statements are read without a problem", show(said(read)));
  check(
    same(read.questions[0], {
      promptEn: "I like to plan my day.",
      promptHi: "मुझे अपने दिन की योजना बनाना पसंद है।",
      options: ["A", "B", "C"],
      stimulus: { v: 1, t: "statement", en: ["Yes", "Sometimes", "No"], hi: ["हाँ", "कभी-कभी", "नहीं"] },
      imageUrl: null,
      typedAnswer: null,
    }),
    "Test 5: a statement is stored as the plan says (two prompts, three choices in each language, choices A B C)",
    show(read.questions[0]),
  );

  const three = (line) => said(statement.parse(`${STATEMENTS[0]}\n\n${line}`, {}));
  const six = three("I like tea. | Yes | Sometimes | No | मुझे चाय पसंद है। | हाँ");
  check(
    same(six, ["Line 3 has 6 parts. It needs 8: the statement and A, B, C in English, then the same four in Hindi."]),
    "Test 5: a line of 6 parts is refused",
    show(six),
  );
  check(statement.parse("I like tea. | Yes | Sometimes | No | मुझे चाय पसंद है। | हाँ", {}).questions.length === 0, "Test 5: and it makes no question");
  const empty = three("I like tea. | Yes | Sometimes | No | मुझे चाय पसंद है। | हाँ |  | नहीं");
  check(same(empty, ["Line 3: choice B in Hindi is empty."]), "Test 5: an empty choice is named", show(empty));
  check(same(three(" | Yes | Sometimes | No | मुझे चाय पसंद है। | हाँ | कभी-कभी | नहीं"), ["Line 3: the statement in English is empty."]), "Test 5: an empty statement is named");
  check(firstOf(three("I like tea. | Yes | Sometimes | No | मुझे चाय पसंद है। | हाँ | कभी-कभी | नहीं | extra")).startsWith("Line 3 has 9 parts."), "Test 5: a line of 9 parts is refused");

  // A row copied from a spreadsheet: eight columns parted by tabs. A bar typed after the last part ends the line.
  const tabs = statement.parse(STATEMENTS[0].split(" | ").join("\t"), {});
  check(same(tabs.questions, [read.questions[0]]) && tabs.problems.length === 0, "Test 5: a spreadsheet row with eight columns gives the same statement");
  check(same(statement.parse(`${STATEMENTS[0]} |`, {}).questions, [read.questions[0]]), "Test 5: a bar after the last part does not start a ninth part");

  // No key, from any module, for any statement.
  const none = read.questions.every((question) => SHAPES.every((shape) => MODULES[shape].key(question.stimulus, {}) === null));
  check(none, "no module returns a key for a statement");
  check(
    SHAPES.every((shape) => statement.key(MODULES[shape].parse(shape === "digits" ? ROWS[0].line : shape === "ordering" ? BOXES[0].line : "", {}).questions[0]?.stimulus ?? { v: 1, t: "strip" }, {}) === null),
    "the Personality module returns no key, whatever it is asked",
  );
  check(read.questions.every((question) => question.typedAnswer === null), "Test 5: no answer can be typed for a statement");

  const row = stored(statement, read.questions[0]);
  check(row.answer === "" && same(statement.check(row, {}), []), "Test 5: a stored statement has the answer \"\" and is in order");
  check(statement.check({ ...row, answer: "A" }, {}).length === 1, "Test 5: a stored statement that carries an answer is caught", show(statement.check({ ...row, answer: "A" }, {})));
  check(same(statement.check({ ...row, promptHi: " " }, {}), ["the statement in Hindi is empty."]), "Test 5: a stored statement with an empty Hindi side is caught");
}

// ---------------------------------------------------------------------------
// 6. Test 3, Spatial Scanning: maps as pictures, routes as typed lines.
// ---------------------------------------------------------------------------

const MAP1 = "https://pictures.example/map-1.png";
const MAP2 = "https://pictures.example/map-2.png";
{
  const box = route.parse("E-R = 2\nA-Y = 1", {});
  check(
    same(box, {
      questions: [
        { promptEn: "E to R -", promptHi: "E to R -", options: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], stimulus: { v: 1, t: "route", group: 1, from: "E", to: "R" }, imageUrl: null, typedAnswer: 2 },
        { promptEn: "A to Y -", promptHi: "A to Y -", options: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], stimulus: { v: 1, t: "route", group: 1, from: "A", to: "Y" }, imageUrl: null, typedAnswer: 1 },
      ],
      problems: [],
    }),
    "Test 3: the two routes of a box are stored as the plan says (the line \"E to R -\", houses 1 to 10, the typed house)",
    show(box),
  );

  const text = [shapes.mapHeader(1, MAP1), "E-R = 2", "A-Y = 1", shapes.mapHeader(2, MAP2, 12), "B-T = 12", "c to k = 7", "D K 3"].join("\n");
  const read = route.parse(text, {});
  check(read.problems.length === 0 && read.questions.length === 5, "Test 3: two maps with their routes are read without a problem", show(said(read)));
  check(
    read.questions.slice(0, 2).every((question) => question.stimulus.group === 1 && question.imageUrl === MAP1 && question.options.length === 10) &&
      read.questions.slice(2).every((question) => question.stimulus.group === 2 && question.imageUrl === MAP2 && question.options.length === 12),
    "Test 3: every question of a map carries the map's number, its picture and its houses",
  );
  check(
    same(read.questions.slice(2).map((question) => `${question.promptEn} ${question.typedAnswer}`), ["B to T - 12", "C to K - 7", "D to K - 3"]),
    "Test 3: \"B-T = 12\", \"c to k = 7\" and \"D K 3\" are the same way of typing a route",
  );
  check(read.questions.every((question) => route.key(question.stimulus, {}) === null), "Test 3: a route on a picture has no computed key");
  {
    const edge = route.parse([shapes.mapHeader(1, MAP1, 10), "A-B = 10", "C-D = 11", "E-F = 1", "G-H = 0", shapes.mapHeader(2, MAP2, 2), "A-B = 2", "C-D = 3"].join("\n"), {});
    check(
      same(said(edge), ["Map 1, line 2: house 11 is not on the map (houses are 1 to 10).", "Map 1, line 4: house 0 is not on the map (houses are 1 to 10).", "Map 2, line 2: house 3 is not on the map (houses are 1 to 2)."]) &&
        same(edge.questions.map((question) => `${question.stimulus.group} ${question.promptEn} ${question.typedAnswer} of ${question.options.length}`), ["1 A to B - 10 of 10", "1 E to F - 1 of 10", "2 A to B - 2 of 2"]),
      "Test 3: the first and the last house of a map are taken, the one before and the one after are not",
      show(said(edge)),
    );
    check(firstOf(said(route.parse([shapes.mapHeader(1, MAP1, 1), "A-B = 1"].join("\n"), {}))) === 'Map 1: the number of houses must be from 2 to 12. Found "1".' && route.parse([shapes.mapHeader(1, MAP1, 12), "A-B = 12"].join("\n"), {}).problems.length === 0, "Test 3: a map has from 2 to 12 houses");
  }

  // The sentences of the form, with the map and the line of its box.
  const bad = [
    shapes.mapHeader(1, MAP1), // line 1
    "E-R = 2", // box line 1
    "A-Y = 12", // box line 2: house 12 on a map of 10
    shapes.mapHeader(2, null), // no picture
    "E-R", // box line 1: no house
    shapes.mapHeader(3, MAP2),
    "E-E = 3", // box line 1: same letter
    shapes.mapHeader(4, MAP2), // no route at all
  ].join("\n");
  const wrong = said(route.parse(bad, {}));
  check(wrong.includes("Map 2 has no picture."), 'Test 3: "Map 2 has no picture."', show(wrong));
  check(wrong.includes("Map 4 has no route. Type at least one."), 'Test 3: "Map 4 has no route. Type at least one."');
  check(wrong.includes("Map 2, line 1: write two letters and a house number, like E-R = 2."), 'Test 3: "Map 2, line 1: write two letters and a house number, like E-R = 2."');
  check(wrong.includes('Map 3, line 1: "E-E" starts and ends at the same letter.'), 'Test 3: "Map 3, line 1: "E-E" starts and ends at the same letter."');
  check(wrong.includes("Map 1, line 2: house 12 is not on the map (houses are 1 to 10)."), 'Test 3: "Map 1, line 2: house 12 is not on the map (houses are 1 to 10)."');
  check(wrong.length === 5, "Test 3: and nothing else is said about that text", String(wrong.length));
  check(
    same(said(route.parse([shapes.mapHeader(1, null), "", "A-Y = 1"].join("\n"), {})), ["Map 1 has no picture."]) && route.parse([shapes.mapHeader(1, null), "A-Y = 1"].join("\n"), {}).questions.length === 0,
    "Test 3: a map without a picture makes no question, and its routes are not blamed for it",
  );
  check(
    same(said(route.parse([shapes.mapHeader(2, MAP2), "", "# the second line of the box is this note", "E-R = 0"].join("\n"), {})), ["Map 2, line 3: house 0 is not on the map (houses are 1 to 10)."]),
    "Test 3: the line of a box is counted as the admin sees it, empty lines and notes too",
  );
  check(same(said(route.parse([shapes.mapHeader(1, MAP1), "E-R = 2", shapes.mapHeader(1, MAP1), "A-Y = 1"].join("\n"), {})), ["Map 1 is in the text twice."]), "Test 3: a map given twice is caught");
  check(same(said(route.parse([shapes.mapHeader(1, MAP1), "E-R = 2", "E-R = 3"].join("\n"), {})), ["Map 1, line 2: the route E-R is already on this map."]), "Test 3: a route given twice on a map is caught");
  check(same(said(route.parse([shapes.mapHeader(1, MAP1, 13), "E-R = 2"].join("\n"), {})), ['Map 1: the number of houses must be from 2 to 12. Found "13".']), "Test 3: a map with 13 houses is refused");
  check(same(said(route.parse([shapes.mapHeader(1, "map-1.png"), "E-R = 2"].join("\n"), {})), ["Map 1: the address of the picture is not a link. It must start with https://."]), "Test 3: a picture that is not a link is refused");
  check(firstOf(said(route.parse("Map one | x | 10\nE-R = 2", {}))).startsWith('Line 1: a map starts with a line like "Map 2 |'), "Test 3: a map line that cannot be read is said so");
  check(same(said(route.parse("\nE-R = 2\nE-5 = 2", {})), ["Line 3: write two letters and a house number, like E-R = 2."]), "Test 3: in a box that names no map the sentence gives the line of the box");
  {
    const above = route.parse(["# saved routes", "E-R = 2", "A-Y", shapes.mapHeader(1, MAP1), "B-T = 3"].join("\n"), {});
    check(
      same(said(above), ["Line 2: this route stands above the first map. Every route belongs under the line of its map.", "Line 3: write two letters and a house number, like E-R = 2."]) && same(above.questions.map((question) => question.promptEn), ["B to T -"]),
      "Test 3: in a text that names its maps, a route above the first map belongs to none and is refused",
      show(said(above)),
    );
    check(above.problems.every((problem, i) => i === 0 || above.problems[i - 1].line <= problem.line), "Test 3: the problems come in the order of their lines");
  }

  const row = stored(route, read.questions[0]);
  check(row.answer === 2 && same(route.check(row, {}), []), "Test 3: a stored route with its typed house is in order");
  check(same(route.check({ ...row, answer: "" }, {}), [shapes.NO_ANSWER]), "Test 3: a stored route without a house has no answer yet");
  check(same(route.check({ ...row, answer: 11 }, {}), ["house 11 is not on the map (houses are 1 to 10)."]), "Test 3: a stored house that is not on the map is caught");
  check(same(route.check({ ...row, imageUrl: null }, {}), ["map 1 has no picture."]), "Test 3: a stored route whose map has no picture is caught");
  check(same(route.check({ ...row, imageUrl: "http://pictures.example/map.png" }, {}), ["the address of the picture of map 1 is not a link."]), "Test 3: a stored picture that is not an https link is caught");
  check(same(route.check({ ...row, stimulus: { ...row.stimulus, to: "e" } }, {}), ["the route needs two letters from A to Z."]) && same(route.check({ ...row, stimulus: { ...row.stimulus, to: "E" } }, {}), ['"E-E" starts and ends at the same letter.']), "Test 3: a stored route with a wrong letter is caught");
  check(route.check({ ...row, stimulus: { ...row.stimulus, group: 0 } }, {}).length === 1 && route.line({ ...row, stimulus: { ...row.stimulus, group: 0 } }) === null, "Test 3: a stored route on map 0 is damaged data");
  check(same(route.check({ ...row, options: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13] }, {}), ["the choices must be the house numbers 1, 2, 3 and so on, from 2 to 12 of them. Add the route again."]), "Test 3: a stored route with 13 houses is caught");
  check(same(route.check({ ...row, imageUrl: null, stimulus: { ...row.stimulus, grid: { cols: 8, rows: 7, barriers: [], houses: [] } } }, {}), []), "Test 3: a map kept as data (a later phase) needs no picture");
  check(
    same(shapes.checkMaps([row, { ...stored(route, read.questions[1]), imageUrl: MAP2 }]), ["Map 1: its questions do not all show the same picture."]) &&
      same(shapes.checkMaps(read.questions.map((question) => stored(route, question))), []),
    "Test 3: two questions of one map that show different pictures are caught",
  );
  {
    const other = stored(route, read.questions[1]);
    check(
      same(shapes.checkQuestions("route", [row, { ...other, imageUrl: MAP2, answer: "" }], {}), ["Question 2 has no answer yet.", "Map 1: its questions do not all show the same picture."]),
      "Test 3: the paper's check lists what is wrong with a question, then what is wrong with a map",
      show(shapes.checkQuestions("route", [row, { ...other, imageUrl: MAP2, answer: "" }], {})),
    );
    check(same(shapes.checkMaps([row, { ...other, options: [1, 2, 3] }]), ["Map 1: its questions do not all have the same number of houses."]), "Test 3: two questions of one map with different numbers of houses are caught");
    const onTwo = stored(route, read.questions[2]);
    check(
      same(shapes.checkMaps([row, onTwo, other]), ["Map 1: its questions do not stand together in the list. Move them next to one another."]) && same(shapes.checkMaps([onTwo, row, other]), []),
      "Test 3: a map whose questions do not stand together is caught (the screen leaves a map for good)",
      show(shapes.checkMaps([row, onTwo, other])),
    );
    check(same(shapes.checkMaps([row, other, { ...row, answer: 3 }]), ["Map 1: the route E-R is asked twice."]) && same(shapes.checkMaps([row, { ...onTwo, stimulus: { ...onTwo.stimulus, from: "E", to: "R" } }]), []), "Test 3: a route asked twice on one map is caught, and the same letters on another map are not");
    check(same(shapes.checkMaps([row, { ...row, stimulus: null }, other]), []), "Test 3: a damaged question between two of a map does not part them");
  }
}

// ---------------------------------------------------------------------------
// 7. Test 1, Intelligence: pictures, and a typed key.
// ---------------------------------------------------------------------------

{
  const text = [shapes.stripLine("https://pictures.example/1.png", 3), shapes.stripLine("https://pictures.example/2.png"), shapes.stripLine("https://pictures.example/10.png", 6, 6)].join("\n");
  const read = strip.parse(text, {});
  check(
    same(read, {
      questions: [
        { promptEn: "", promptHi: "", options: [1, 2, 3, 4, 5], stimulus: { v: 1, t: "strip" }, imageUrl: "https://pictures.example/1.png", typedAnswer: 3 },
        { promptEn: "", promptHi: "", options: [1, 2, 3, 4, 5], stimulus: { v: 1, t: "strip" }, imageUrl: "https://pictures.example/2.png", typedAnswer: null },
        { promptEn: "", promptHi: "", options: [1, 2, 3, 4, 5, 6], stimulus: { v: 1, t: "strip" }, imageUrl: "https://pictures.example/10.png", typedAnswer: 6 },
      ],
      problems: [],
    }),
    "Test 1: a picture is stored as the plan says (the picture, choices 1 to 5, the typed answer or none yet)",
    show(read),
  );
  check(read.questions.every((question) => strip.key(question.stimulus, {}) === null), "Test 1: a picture has no computed key");
  check(read.questions.every((question) => strip.line(stored(strip, question)) === null), "Test 1: a picture has no typed line");

  const wrong = said(strip.parse(["notes.pdf | 7 | 5", "https://pictures.example/3.png | 7 | 5", "https://pictures.example/3.png | 2 | 9", "https://pictures.example/3.png | 2 | 5 | 1"].join("\n"), {}));
  check(
    same(wrong, [
      "Line 1: the address of the picture is missing or is not a link. It must start with https://.",
      "Line 1: answer 7 is not one of the choices 1 to 5.",
      "Line 2: answer 7 is not one of the choices 1 to 5.",
      'Line 3: the number of choices must be from 2 to 6. Found "9".',
      "Line 4: a picture line has three parts at most: the address of the picture, the answer and the number of choices.",
    ]),
    "Test 1: what is wrong with a picture line is said with its line",
    show(wrong),
  );

  {
    const one = (line) => strip.parse(line, {});
    const P = "https://pictures.example/1.png";
    check(one(`${P} | 5 | 5`).questions[0]?.typedAnswer === 5 && same(said(one(`${P} | 6 | 5`)), ["Line 1: answer 6 is not one of the choices 1 to 5."]) && same(said(one(`${P} | 0 | 5`)), ["Line 1: answer 0 is not one of the choices 1 to 5."]), "Test 1: the last choice is an answer, the one after it and 0 are not");
    check(
      one(`${P} | 2 | 2`).questions[0]?.options.length === 2 && one(`${P} | 6 | 6`).questions[0]?.options.length === 6 && same(said(one(`${P} | 1 | 1`)), ['Line 1: the number of choices must be from 2 to 6. Found "1".']) && same(said(one(`${P} | 1 | 7`)), ['Line 1: the number of choices must be from 2 to 6. Found "7".']),
      "Test 1: a picture has from 2 to 6 choices",
    );
    check(same(one(P).questions, one(`${P} |  | 5`).questions) && one(P).questions[0]?.typedAnswer === null && one(P).questions[0]?.options.length === 5, "Test 1: the address alone is a question with 5 choices and no answer yet");
    check(same(said(one(`${P} | b | 5`)), ["Line 1: answer b is not one of the choices 1 to 5."]), "Test 1: a letter is not an answer of a picture");
  }

  // The answer key box and the sentences the plan gives for it.
  const fourteen = Array.from({ length: 14 }, () => ({ options: [1, 2, 3, 4, 5] }));
  check(
    same(shapes.readKey("3 1 5 2 4 1 2 3 4 5 1 2", fourteen), { answers: [], problems: [{ message: "The key has 12 answers but there are 14 questions." }] }),
    'Test 1: "The key has 12 answers but there are 14 questions."',
    show(shapes.readKey("3 1 5 2 4 1 2 3 4 5 1 2", fourteen)),
  );
  check(
    same(shapes.readKey("3 1 7 2 4", fourteen.slice(0, 5)), { answers: [], problems: [{ message: "Answer 7 is not one of the choices 1 to 5 (question 3)." }] }),
    'Test 1: "Answer 7 is not one of the choices 1 to 5 (question 3)."',
  );
  check(same(shapes.readKey("3, 1 5\n2 4", fourteen.slice(0, 5)), { answers: [3, 1, 5, 2, 4], problems: [] }), "Test 1: a good key is read whole, whatever parts its answers");
  check(same(shapes.readKey("b", [{ options: ["A", "B", "C"] }]), { answers: ["B"], problems: [] }), "the key box reads letters as well");
  check(same(shapes.readKey("", fourteen).problems, [{ message: "The key has 0 answers but there are 14 questions." }]) && same(shapes.readKey("3 1", [fourteen[0]]).problems, [{ message: "The key has 2 answers but there is 1 question." }]), "the key box counts in plain words (0 answers, 1 question)");
  check(same(shapes.readKey("3 1", [fourteen[0], { options: [] }]), { answers: [], problems: [{ message: "Question 2 has no choices to pick from. Delete it and add it again." }] }), "the key box says so when a question has no choices at all");
  check(same(shapes.readKey("3.0 1", fourteen.slice(0, 2)).answers, []) && same(shapes.readKey("03 1", fourteen.slice(0, 2)).answers, [3, 1]), "the key box takes whole numbers only");

  const rows = read.questions.map((question, i) => stored(strip, question, {}, i * 3));
  check(same(strip.check(rows[0], {}), []) && same(strip.check(rows[1], {}), [shapes.NO_ANSWER]), "Test 1: a picture without a typed answer has no answer yet");
  check(same(strip.check({ ...rows[0], answer: 7 }, {}), ["answer 7 is not one of the choices 1 to 5."]), "Test 1: a stored answer that is not a choice is caught");
  check(same(strip.check({ ...rows[0], imageUrl: null }, {}), ["the picture is missing."]), "Test 1: a stored question without its picture is caught");
  {
    // The stored position starts at 0 and has gaps; the fourth question on the screen here is stored at 9.
    const paper = [rows[0], rows[2], { ...rows[0], position: 7 }, { ...rows[1], position: 9 }];
    check(
      same(shapes.checkQuestions("strip", paper, {}), ["Question 4 has no answer yet."]),
      'Test 1: "Question 4 has no answer yet.", counted by the place on the screen and not by the stored position',
      show(shapes.checkQuestions("strip", paper, {})),
    );
    check(
      same(shapes.checkQuestions("strip", [{ ...rows[0], answer: 9 }, { ...rows[1], imageUrl: null }], {}), ["Question 1: answer 9 is not one of the choices 1 to 5.", "Question 2: the picture is missing.", "Question 2 has no answer yet."]),
      "Test 1: everything wrong with a paper comes as one list, question by question",
    );
  }

  check(shapes.pictureProblem({ name: "notes.pdf", type: "application/pdf", size: 2000 }) === '"notes.pdf" is not a picture. Use PNG, JPG or WEBP up to 5 MB.', 'Test 1: "notes.pdf" is not a picture. Use PNG, JPG or WEBP up to 5 MB.');
  check(
    shapes.pictureProblem({ name: "1.png", type: "image/png", size: 2000 }) === null && shapes.pictureProblem({ name: "2.JPG", size: 2000 }) === null && shapes.pictureProblem({ name: "3.webp", type: "image/webp", size: 5 * 1024 * 1024 }) === null,
    "Test 1: PNG, JPG and WEBP up to 5 MB are taken",
  );
  check(shapes.pictureProblem({ name: "big.png", type: "image/png", size: 5 * 1024 * 1024 + 1 }) === '"big.png" is larger than 5 MB. Use PNG, JPG or WEBP up to 5 MB.', "Test 1: a picture over 5 MB is refused in words");
  check(shapes.isPictureAddress("https://pictures.example/1.png") && !shapes.isPictureAddress("javascript:alert(1)") && !shapes.isPictureAddress("https://a b") && !shapes.isPictureAddress(null), "only a web address can be a question's picture");
  check(
    !shapes.isPictureAddress("http://pictures.example/1.png") && !shapes.isPictureAddress("//pictures.example/1.png") && !shapes.isPictureAddress("data:image/png;base64,AAAA") && !shapes.isPictureAddress(`https://pictures.example/${"a".repeat(2000)}`),
    "and only an https one of at most 2000 characters, the rule ALP's pictures follow",
  );
  {
    // Plain http is taken only where the portal's own picture store is a plain http address of this machine.
    const kept = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const local = "http://127.0.0.1:54399/storage/v1/object/public/watch-diagrams/1.png";
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://project.supabase.example";
    check(!shapes.isPictureAddress(local) && !shapes.isPictureAddress("http://localhost:54399/a.png") && shapes.isPictureAddress("https://pictures.example/1.png"), "on a site whose picture store is https, plain http is never taken, not even from this machine");
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    check(!shapes.isPictureAddress(local), "nor where the picture store is not named at all");
    process.env.NEXT_PUBLIC_SUPABASE_URL = "http://127.0.0.1.pictures.example";
    check(!shapes.isPictureAddress(local), "nor where the store only looks like this machine");
    process.env.NEXT_PUBLIC_SUPABASE_URL = "http://127.0.0.1:54399";
    check(
      shapes.isPictureAddress(local) && shapes.isPictureAddress("http://localhost:54399/a.png") && !shapes.isPictureAddress("http://127.0.0.1.pictures.example/1.png") && !shapes.isPictureAddress("http://localhost.pictures.example/1.png") && !shapes.isPictureAddress("http://pictures.example/1.png"),
      "plain http is taken from the developer's own machine, where the picture store runs there too, and from nowhere else",
    );
    if (kept === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    else process.env.NEXT_PUBLIC_SUPABASE_URL = kept;
  }
}

// ---------------------------------------------------------------------------
// 8. Round trip: the line of a stored question, read again, is the same question.
// ---------------------------------------------------------------------------

{
  const trips = [
    { shape: "digits", text: ROWS.map((row) => row.line).join("\n") },
    { shape: "ordering", text: [...BOXES.map((box) => box.line), "1 | X-- --- --- --- | 5 4 3 2 1", "12 | --- --- --- --- | 12 1 2 3 4"].join("\n") },
    { shape: "statement", text: STATEMENTS.join("\n") },
  ];
  for (const { shape, text } of trips) {
    const rules = MODULES[shape];
    const questions = rules.parse(text, {}).questions;
    const again = questions.map((question, i) => rules.parse(rules.line(stored(rules, question, {}, i)), {}));
    const bad = questions.filter((question, i) => !same(again[i], { questions: [question], problems: [] }));
    check(questions.length >= 3 && bad.length === 0, `round trip, ${shape}: the line of each of ${questions.length} stored questions is read back as the same question`, bad.length ? show(bad[0]) : "");
    // Every line together is the box of "Edit all": the whole set comes back in the same order.
    const whole = rules.parse(questions.map((question, i) => rules.line(stored(rules, question, {}, i))).join("\n"), {});
    check(same(whole, { questions, problems: [] }), `round trip, ${shape}: all the lines together give the same set in the same order`);
  }
  check(trips[0].text.split("\n").every((typed, i) => digits.line(stored(digits, digits.parse(typed, {}).questions[0])) === ROWS[i].line), "round trip, digits: the line written back is the line that was typed");
  check(ordering.line(stored(ordering, ordering.parse(BOXES[0].line, {}).questions[0])) === BOXES[0].line, "round trip, ordering: the line written back is the line that was typed");
  check(statement.line(stored(statement, statement.parse(STATEMENTS[0], {}).questions[0])) === STATEMENTS[0], "round trip, statement: the line written back is the line that was typed");

  // Routes. The line is the route alone: which map it is on, the map's picture and its houses are not part of it.
  // Typed in a box that names no map (map 1, no picture yet, 10 houses), a route comes back whole from its line.
  const box = route.parse("E-R = 2\nA-Y = 1\nB-T = 10", {}).questions;
  const boxRows = box.map((question, i) => stored(route, question, {}, i));
  const badBox = box.filter((question, i) => !same(route.parse(route.line(boxRows[i]), {}), { questions: [question], problems: [] }));
  check(box.length === 3 && badBox.length === 0, "round trip, route: the line of each of 3 stored routes is read back as the same question", firstBad(badBox));
  check(same(route.parse(boxRows.map((row) => route.line(row)).join("\n"), {}), { questions: box, problems: [] }), "round trip, route: all the lines together give the same set in the same order");

  // On a map with a picture the map's own line goes in front, and the question is whole again.
  const text = [shapes.mapHeader(1, MAP1), "E-R = 2", "A-Y = 1", shapes.mapHeader(2, MAP2, 12), "B-T = 12", "C-K = 7"].join("\n");
  const questions = route.parse(text, {}).questions;
  const rows = questions.map((question, i) => stored(route, question, {}, i));
  check(same(rows.map((row) => route.line(row)), ["E-R = 2", "A-Y = 1", "B-T = 12", "C-K = 7"]), "round trip, route: the line of a stored route is the route as typed, without its map");
  const withMap = rows.filter((row, i) => !same(route.parse(`${shapes.mapHeader(row.stimulus.group, row.imageUrl, row.options.length)}\n${route.line(row)}`, {}), { questions: [questions[i]], problems: [] }));
  check(rows.length >= 3 && withMap.length === 0, `round trip, route: with its map's line in front, each of ${rows.length} stored routes on a picture is read back as the same question`, firstBad(withMap));
  check(shapes.routesText(rows) === text && same(route.parse(shapes.routesText(rows), {}), { questions, problems: [] }), "round trip, route: the whole paper written as text is read back as the same questions");
  check(route.parse(route.line({ ...rows[0], answer: "" }), {}).problems.length === 1, "round trip, route: a route without its house is written without one, and reading it asks for the house");
}

// ---------------------------------------------------------------------------
// 9. Whatever is typed, parse answers; and every problem is in plain words with its place.
// ---------------------------------------------------------------------------

{
  const junk = [undefined, null, 0, 42, {}, [], true, "", "   ", "\n\n\n", "|", "||||||||||", "\t\t\t", "# only a note", "Map", "map |", "Map 0 | x | y", "x".repeat(20000), "१२३ | ४ ५ ६ ७ ८", "6 | XXX | ", "\u0000\u0001\u0002", "a\r\nb\rc\nd", "9999999999999999999999 | 1 2 3 4 5", "Map 2 | https://pictures.example/m.png | 10\n\n\n"];
  const settingsList = [{}, undefined, null, { table1: null }, { table1: "x" }, { table1: {} }, { practice: {} }];
  let threw = "";
  let odd = "";
  for (const shape of SHAPES) {
    for (const text of junk) {
      for (const settings of settingsList) {
        try {
          const read = MODULES[shape].parse(text, settings);
          if (!Array.isArray(read.questions) || !Array.isArray(read.problems)) odd = `${shape} ${show(text)}`;
          if (read.problems.some((problem) => typeof problem.message !== "string" || problem.message.trim() === "")) odd = `${shape} ${show(text)}`;
        } catch (error) {
          threw = `${shape} with ${show(text)?.slice(0, 40)} and ${show(settings)}: ${error.message}`;
        }
      }
    }
  }
  check(threw === "", `parse never throws (${SHAPES.length * junk.length * settingsList.length} odd inputs)`, threw);
  check(odd === "", "parse always answers with a list of questions and a list of problems in words", odd);

  // The same for the questions the checks may be handed out of the database.
  const rows = [
    { position: 0, options: [], answer: "", imageUrl: null, stimulus: null },
    { position: 0, options: [1, 2], answer: 9, imageUrl: "x", stimulus: { v: 1, t: "strip" } },
    { position: 0, options: ["A"], answer: "Z", imageUrl: null, stimulus: { v: 1, t: "digits", digits: "", cells: [] } },
    { position: 0, options: [], answer: "", imageUrl: null, stimulus: { v: 1, t: "digits", digits: "129", cells: [1, 1, 1, 1, 1] } },
    { position: 0, options: [], answer: "", imageUrl: null, stimulus: { v: 1, t: "route", group: 1, from: "", to: "" } },
    { position: 0, options: [], answer: "", imageUrl: null, stimulus: { v: 1, t: "ordering", figure: 99, marks: "", row: [] } },
    { position: 0, options: [], answer: "", imageUrl: null, stimulus: { v: 1, t: "ordering", figure: 6, marks: "xxx-xxxx-x-x", row: [8, 6, 2, 7, 3] } },
    { position: 0, options: [], answer: "", imageUrl: null, stimulus: { v: 1, t: "statement", en: ["", "", ""], hi: ["", "", ""] } },
  ];
  threw = "";
  let silent = "";
  for (const shape of SHAPES) {
    for (const row of rows) {
      for (const settings of settingsList) {
        try {
          const found = MODULES[shape].check(row, settings);
          if (!Array.isArray(found) || found.length === 0) silent = `${shape} ${show(row)}`;
          MODULES[shape].key(row.stimulus ?? { v: 1, t: "strip" }, settings);
          MODULES[shape].line({ ...row, promptEn: "", promptHi: "" });
          MODULES[shape].explain?.(row.stimulus ?? { v: 1, t: "strip" }, settings);
        } catch (error) {
          threw = `${shape} with ${show(row)}: ${error.message}`;
        }
      }
    }
  }
  check(threw === "", "check, key, line and explain never throw on a damaged question", threw);
  check(silent === "", "check finds something wrong with every damaged question", silent);
  const damaged = SHAPES.map((shape) => MODULES[shape].check(rows[0], {})[0]);
  check(new Set(damaged).size === 1 && damaged[0] === "the data of this question is missing or damaged. Delete the question and add it again.", "a question without its data is told the same way by all five", show(damaged));
  check(ordering.key(rows[6].stimulus, {}) === null, "Test 4: stored places are taken exactly (a small x in the database is not a cross)");

  // Every problem of a typed line names its place, and no sentence holds a long dash.
  const samples = [
    digits.parse("7 | 1\n\n135 | 9 9 1 2 3", {}),
    ordering.parse("14 | XX | 1\n6 | XXX -XX XX- X-X | 8 6 2 7", {}),
    statement.parse("a|b\n\na|b|c|d|e|f|g|", {}),
    strip.parse("x\nhttps://pictures.example/1.png | 9", {}),
    route.parse("E-R\nMap 3 |  | 10\nE-E = 1", {}),
  ].flatMap((read) => read.problems);
  check(samples.length >= 10 && samples.every((problem) => Number.isInteger(problem.line) && /^(Line \d+|Map \d+)/.test(problem.message)), "every problem of a typed line carries its line and starts with its place", firstBad(samples.filter((problem) => !/^(Line \d+|Map \d+)/.test(problem.message))));
  check(samples.every((problem) => !/[\u2013\u2014]/.test(problem.message)), "no sentence holds a long dash");
}

// What every box shares: empty lines and lines that start with # make no question, and are still counted.
{
  const good = { strip: shapes.stripLine("https://pictures.example/1.png", 3), digits: ROWS[0].line, route: "E-R = 2", ordering: BOXES[0].line, statement: STATEMENTS[0] };
  for (const shape of SHAPES) {
    const alone = MODULES[shape].parse(good[shape], {});
    // Pasted from a Windows program: lines end with a carriage return and a line feed.
    const read = MODULES[shape].parse(["", "# a note", `  ${good[shape]}  `, " \t ", `#${good[shape]}`, "x"].join("\r\n"), {});
    check(
      alone.questions.length === 1 && same(read.questions, alone.questions) && read.problems.length >= 1 && read.problems.every((problem) => problem.line === 6 && problem.message.startsWith("Line 6")),
      `${shape}: empty lines and lines that start with # make no question, and are still counted`,
      show(said(read)),
    );
  }
}

// ---------------------------------------------------------------------------
// 10. The helpers the forms and "Check this paper" use.
// ---------------------------------------------------------------------------

{
  const lines = shapes.readLines("digits", `${ROWS[0].line}\n\n# note\n2614 | 25 37 19 23\n${ROWS[1].line}`, {});
  check(
    same(lines.map((line) => [line.line, line.question !== null, line.summary, line.problems]), [
      [1, true, "50 digits · odd digits add up to 23 · answer D", []],
      [4, false, "", ["Line 4: five numbers are needed after the bar, for A to E. Found 4."]],
      [5, true, "50 digits · odd digits add up to 26 · answer B", []],
    ]),
    "readLines: a box read line by line gives each line its question and working, or what is wrong with it",
    show(lines.map((line) => [line.line, line.question !== null, line.summary, line.problems])),
  );
  check(shapes.readLines("ordering", BOXES[1].line, {})[0]?.summary === "4 -> A 8 -> B 9 -> C 13 -> D 8 · result figure 8 · answer 2", "readLines: the working of a Test 4 line");
  check(same(shapes.readLines("statement", STATEMENTS[0], {})[0]?.question, statement.parse(STATEMENTS[0], {}).questions[0]), "readLines: a statement line gives the statement");

  const rows = ROWS.map((row, i) => stored(digits, digits.parse(row.line, {}).questions[0], {}, i * 2));
  check(same(shapes.checkQuestions("digits", rows, {}), []), "checkQuestions: four good rows are in order");
  check(
    same(shapes.checkQuestions("digits", [rows[0], { ...rows[1], answer: "E" }, rows[2]], {}), ["Question 2: the stored answer is E, but the odd digits give B. Save the question again."]),
    "checkQuestions: a wrong stored key is said with the number of the question on the screen",
  );
}

// ---------------------------------------------------------------------------
// 11. What the shapes make is what the hall's own check of stored data accepts.
// ---------------------------------------------------------------------------

if (paper) {
  const made = {
    strip: strip.parse(shapes.stripLine("https://pictures.example/1.png", 3), {}).questions,
    digits: digits.parse(ROWS.map((row) => row.line).join("\n"), {}).questions,
    route: route.parse([shapes.mapHeader(1, MAP1), "E-R = 2", "A-Y = 1"].join("\n"), {}).questions,
    ordering: ordering.parse(BOXES.map((box) => box.line).join("\n"), {}).questions,
    statement: statement.parse(STATEMENTS.join("\n"), {}).questions,
  };
  for (const shape of SHAPES) {
    check(made[shape].length > 0 && made[shape].every((question) => paper.isStimulus(question.stimulus, shape)), `what the ${shape} rules make passes isStimulus of lib/hall/paper.ts`);
  }
} else {
  console.log("SKIP  lib/hall/paper.ts is not there or does not compile: its checks of stored data were not compared");
}

// ---------------------------------------------------------------------------
// 12. The starting instruction texts.
// ---------------------------------------------------------------------------

const KINDS = ["asm_intelligence", "asm_attention", "asm_spatial", "asm_ordering", "asm_personality"];
/** The shape each kind is drawn with. Written here, and compared with the catalogue below, so no check depends on it compiling. */
const SHAPE_OF = { asm_intelligence: "strip", asm_attention: "digits", asm_spatial: "route", asm_ordering: "ordering", asm_personality: "statement" };
const HINDI = /[\u0900-\u097f]/;
/** What a stored paragraph is: "pair" (English and its Hindi), "one" (one text on both sides), "draw", "picture", or "broken". */
const formOf = (block) => {
  const read = inserts.paragraphOf(block);
  if (read.kind !== "text") return block.en === block.hi ? read.kind : "broken";
  if (block.en === block.hi) return "one";
  return !HINDI.test(block.en) && HINDI.test(block.hi) ? "pair" : "broken";
};
/** The marks a screen fills with the paper's own numbers. The draw and picture marks are another matter: section 13. */
const countMarks = (blocks) => [...new Set(blocks.flatMap((block) => `${block.en} ${block.hi}`.match(/\{(?:questions|minutes|maps|perMap)\}/g) ?? []))].sort();
/** The names of the draw marks of a text, in their order. */
const drawMarks = (blocks) => blocks.map((block) => inserts.paragraphOf(block)).filter((read) => read.kind === "draw").map((read) => read.name);
/** The paragraphs a screen prints as words: everything but the marks that stand alone. */
const printed = (blocks) => blocks.filter((block) => inserts.paragraphOf(block).kind === "text");

{
  const texts = Object.fromEntries(KINDS.map((kind) => [kind, instructions.startingInstructions(kind)]));
  /** True when a paragraph in one language holds exactly this text. */
  const hasOne = (kind, text) => texts[kind].some((block) => block.en === text && block.hi === text);

  check(KINDS.every((kind) => texts[kind].length >= 5), "each of the five tests has a starting instruction text", show(KINDS.map((kind) => texts[kind].length)));
  if (catalogue) {
    const ids = catalogue.ASM.kinds.map((kind) => kind.id);
    check(same([...ids].sort(), [...KINDS].sort()) && ids.every((id) => instructions.startingInstructions(id).length > 0), "every kind of the Station Master catalogue has its text");
    check(catalogue.ASM.kinds.every((kind) => kind.shape === SHAPE_OF[kind.id]), "and each kind is drawn with the shape these checks take it for");
  } else {
    console.log("SKIP  lib/exam/asm.ts is not there or does not compile: the kind ids were not compared with the catalogue");
  }
  check(same(instructions.startingInstructions("watch"), []) && same(instructions.startingInstructions("toString"), []), "a kind that has no starting text gets none");

  // The form of the texts. The hall prints a whole block in one language, or the two languages line after line.
  // So a paragraph is a pair (English and its Hindi), or one text in one language, or a mark standing alone.
  // The instructions editor fills an empty Hindi side with the English, so a one-language paragraph and a
  // mark are stored with the same text on both sides: only then does the text come back from the editor unchanged.
  const all = KINDS.flatMap((kind) => texts[kind]);
  check(all.every((block) => block.en.trim() !== "" && block.hi.trim() !== "" && block.en === block.en.trim() && block.hi === block.hi.trim()), "every paragraph has a text on both sides, as the instructions editor stores it");
  check(all.every((block) => !/[|\n\r\t]/.test(block.en + block.hi)), "no paragraph holds a bar or a line break (the instructions editor keeps one paragraph per line)");
  check(all.every((block) => !/[\u2013\u2014]/.test(block.en + block.hi)), "no paragraph holds a long dash");
  check(all.every((block) => block.image === undefined && Object.keys(block).length === 2), "a paragraph is its two sides and nothing else: pictures are uploaded by the owner");
  check(
    all.every((block) => formOf(block) !== "broken"),
    "every paragraph is English with its Hindi, or one text in one language on both sides, or a mark alone on both sides",
    firstBad(all.filter((block) => formOf(block) === "broken")),
  );
  const forms = KINDS.map((kind) => ["pair", "one", "draw", "picture"].map((form) => texts[kind].filter((block) => formOf(block) === form).length));
  check(
    same(forms, [[5, 9, 2, 0], [5, 4, 2, 0], [3, 18, 0, 1], [11, 24, 8, 0], [17, 6, 0, 0]]),
    "the five texts have the paragraphs that were compared with the hall's (pairs, one-language, drawings, pictures)",
    show(forms),
  );
  check(all.every((block) => !/ {2,}/.test(block.en + block.hi)), "no paragraph holds a doubled space");

  // The editor's own text form: what a paper starts with can be saved again unchanged.
  for (const kind of KINDS) {
    const again = editor.parseInstructionLines(editor.formatInstructionLines(texts[kind]));
    check(same(again, texts[kind]), `${kind}: the starting text goes through the instructions editor unchanged (${texts[kind].length} paragraphs)`);
  }

  // The hall's own order. Tests 1, 2, 3 and 5 give the English block first and the Hindi block under it;
  // Test 4 gives the Hindi points first. Each block starts with its bold heading.
  const HEADINGS = { asm_intelligence: "# Test Instructions:", asm_attention: "# Test instructions", asm_spatial: "# Test instructions", asm_ordering: "# Instructions:", asm_personality: "# Test instructions" };
  const placeOf = (kind, text) => texts[kind].findIndex((block) => block.en === text);
  check(KINDS.every((kind) => placeOf(kind, HEADINGS[kind]) > 0 && placeOf(kind, "# परीक्षण निर्देश:") > 0), "each text has the hall's English heading and its Hindi heading, each on a line of its own");
  check(
    KINDS.every((kind) => (placeOf(kind, HEADINGS[kind]) < placeOf(kind, "# परीक्षण निर्देश:")) === (kind !== "asm_ordering")),
    "the English block stands first, but in Test 4 the Hindi points do, as in the hall",
  );
  check(
    KINDS.every((kind) => texts[kind].every((block) => inserts.paragraphOf(block).kind !== "text" || inserts.paragraphOf(block).style !== "note" || block === texts[kind][0])),
    "the only bold italic note of a text is its first paragraph",
  );
  check(
    KINDS.every((kind) => {
      const first = inserts.paragraphOf(texts[kind][0]);
      return texts[kind][0].en === "! The number of questions and time limit of each test will vary in the actual test." && first.kind === "text" && first.style === "note" && HINDI.test(first.hi) && !first.hi.startsWith("!");
    }),
    "every text opens with the hall's note that the real numbers differ, marked as a note in both languages",
  );

  // The marks the screen fills from the paper (A2).
  check(same(countMarks(texts.asm_intelligence), ["{minutes}", "{questions}"]), "Test 1 names the questions and the minutes with marks", show(countMarks(texts.asm_intelligence)));
  check(same(countMarks(texts.asm_attention), ["{minutes}", "{questions}"]), "Test 2 names the questions and the minutes with marks", show(countMarks(texts.asm_attention)));
  check(same(countMarks(texts.asm_spatial), ["{maps}", "{minutes}", "{perMap}"]), "Test 3 names the maps, the questions on each and the minutes with marks", show(countMarks(texts.asm_spatial)));
  check(same(countMarks(texts.asm_ordering), ["{questions}"]), "Test 4 names the questions with a mark (its text has no sentence about the time)", show(countMarks(texts.asm_ordering)));
  check(same(countMarks(texts.asm_personality), ["{minutes}", "{questions}"]), "Test 5 names the questions and the minutes with marks", show(countMarks(texts.asm_personality)));
  const braces = (block) => `${block.en} ${block.hi}`.match(/\{[^}]*\}/g) ?? [];
  const strangers = all.filter((block) => inserts.paragraphOf(block).kind === "text" && braces(block).some((mark) => !/^\{(questions|minutes|maps|perMap)\}$/.test(mark)));
  check(strangers.length === 0, "a sentence holds no other mark than those four: the draw and picture marks stand alone on their lines", firstBad(strangers));
  // A bare number: one typed into a sentence where the paper's own number belongs. Both ways round, in both languages.
  const BARE = [/\b\d+\s*(questions?|minutes?|grids?)\b/i, /\d+\s*(प्रश्न|मिनट|ग्रिड)/, /\b(consisting of|There are|contains|कुल|जिसमें|में) \d+ (questions|grids|प्रश्न|ग्रिड)/, /(is|सीमा) \d+ (minute|मिनट)/];
  const bare = all.filter((block) => BARE.some((rule) => rule.test(`${block.en} ${block.hi}`)));
  check(bare.length === 0, "no starting text names a bare number of questions, maps or minutes: each stands as a mark", firstBad(bare));
  check(
    texts.asm_intelligence.some((block) => block.en === block.hi && block.en.startsWith("This is a test of intelligence consisting of {questions} questions.")) &&
      texts.asm_intelligence.some((block) => block.en === block.hi && block.en.startsWith("यह एक बुद्धि परीक्षण है जिसमें {questions} प्रश्न हैं,")),
    "Test 1: the hall's first sentence in each language, with the mark in place of its 2",
  );
  check(hasOne("asm_ordering", "2. There are {questions} questions in this test.") && hasOne("asm_ordering", "2. इस परीक्षण में {questions} प्रश्न हैं।"), "Test 4: the hall's second point in each language, with the mark in place of its 2");
  // The English sentence about the time is worded the same way wherever it stands, so the instruction screen
  // can print "1 minute" or "2 minutes" in the place of "{minutes} minute(s)".
  const timed = KINDS.filter((kind) => texts[kind].some((block) => block.en.includes("The time limit for the test is {minutes} minute(s).")));
  check(
    same(timed, ["asm_intelligence", "asm_attention", "asm_spatial", "asm_personality"]) && all.every((block) => HINDI.test(block.en) || !block.en.includes("{minutes}") || block.en.includes("The time limit for the test is {minutes} minute(s).")),
    "the English sentence about the time is the same in the four texts that have one",
    show(timed),
  );

  // The portal's own line under the Personality text.
  const last = texts.asm_personality[texts.asm_personality.length - 1];
  check(
    last.en === "On this portal the Personality Test is for practice of the screen and the pace. Its key is not public, so it is not marked here and does not change your result." && same(last, instructions.NOT_MARKED_HERE) && HINDI.test(last.hi),
    "the Personality text ends with the portal's own line, in both languages",
    last.en,
  );
  check(KINDS.filter((kind) => texts[kind].some((block) => block.en === instructions.NOT_MARKED_HERE.en)).join() === "asm_personality", "and no other test carries that line");

  // A caller may change what it gets without changing what the next caller gets.
  texts.asm_intelligence[0].en = "changed";
  check(instructions.startingInstructions("asm_intelligence")[0].en !== "changed", "startingInstructions gives a fresh copy each time");

  // Test 3: a paper whose maps differ in size has no number for {perMap}; the sentence is then given with the total only.
  const spatial = instructions.startingInstructions("asm_spatial");
  const even = instructions.instructionsFor(spatial, { perMap: 2 });
  const uneven = instructions.instructionsFor(spatial, { perMap: null });
  check(same(even, spatial), "instructionsFor: a paper whose maps are all the same size keeps the hall's sentence");
  check(even !== spatial && even.every((block, i) => block !== spatial[i]) && uneven.every((block, i) => block !== spatial[i]), "instructionsFor: what it gives is a copy, so filling the marks never changes the paragraphs it was given");
  check(same(countMarks(uneven), ["{maps}", "{minutes}", "{questions}"]) && uneven.length === spatial.length, "instructionsFor: a paper whose maps differ gets the sentence with the total only", show(countMarks(uneven)));
  check(same(uneven.map(formOf), spatial.map(formOf)), "instructionsFor: the reworded text keeps the form of every paragraph, so it still goes through the editor");
  const typed = instructions.instructionsFor([{ en: "My own words about {perMap}.", hi: "मेरे अपने शब्द {perMap}।" }], { perMap: null });
  check(same(typed, [{ en: "My own words about {perMap}.", hi: "मेरे अपने शब्द {perMap}।" }]), "instructionsFor: a paragraph the owner wrote himself is never touched");
  // The sentence is found by its words, not by its place: alone in one language, on both sides, or inside a longer paragraph.
  const eachEn = spatial.find((block) => block.en.includes("{perMap}") && !HINDI.test(block.en)).en;
  const eachHi = spatial.find((block) => block.en.includes("{perMap}") && HINDI.test(block.en)).en;
  const totalEn = uneven.find((block) => block.en.includes("in all")).en;
  const totalHi = uneven.find((block) => block.en.includes("{questions}") && HINDI.test(block.en)).en;
  const moved = instructions.instructionsFor(
    [
      { en: eachEn, hi: "" },
      { en: eachHi, hi: eachHi },
      { en: eachEn, hi: eachHi },
      { en: `First this. ${eachEn} Then that.`, hi: `पहले यह। ${eachHi} फिर वह।` },
      { en: eachEn, hi: eachHi, image: "https://pictures.example/map.png", imageWidthPct: 60 },
    ],
    { perMap: null },
  );
  check(
    same(moved, [
      { en: totalEn, hi: "" },
      { en: totalHi, hi: totalHi },
      { en: totalEn, hi: totalHi },
      { en: `First this. ${totalEn} Then that.`, hi: `पहले यह। ${totalHi} फिर वह।` },
      { en: totalEn, hi: totalHi, image: "https://pictures.example/map.png", imageWidthPct: 60 },
    ]),
    "instructionsFor: the sentence is reworded wherever it stands, in one language or both, and a picture stays on its paragraph",
    show(moved.map((block) => `${block.en} ${block.hi}`.match(/\{[^}]*\}/g))),
  );
  check(eachEn !== totalEn && eachHi !== totalHi && !/perMap/.test(totalEn + totalHi) && /\{questions\}/.test(totalEn) && /\{questions\}/.test(totalHi), "instructionsFor: the reworded sentence names the total in both languages and no number for each map");

  if (paper) {
    /** Every side of every printed paragraph, filled from the counts of a paper. */
    const fill = (blocks, counts) => printed(instructions.instructionsFor(blocks, counts)).flatMap((block) => [paper.fillInstruction(block.en, counts), paper.fillInstruction(block.hi, counts)]);
    const counts = { questions: 12, minutes: 8, maps: 3, perMap: 4 };
    const left = KINDS.flatMap((kind) => fill(instructions.startingInstructions(kind), counts)).filter((text) => /[{}]/.test(text));
    check(left.length === 0, "filled from a paper, no mark is left standing in any sentence of the five texts", firstBad(left));
    const filled = fill(spatial, counts);
    check(
      filled.some((text) => text.startsWith("This test contains 3 grids having 4 questions each. After completion of every grid comprising of 4 questions click on the save and next button")) &&
        filled.some((text) => text.startsWith("इस परीक्षण में 3 ग्रिड होंगे और प्रत्येक ग्रिड में 4 प्रश्न होंगें")),
      "Test 3, filled: the hall's sentence with the paper's own numbers, in each language",
      firstBad(filled.filter((text) => /grids|ग्रिड होंगे/.test(text))),
    );
    const mixed = { questions: 7, minutes: 8, maps: 2, perMap: null };
    const filledMixed = fill(spatial, mixed);
    check(
      filledMixed.every((text) => !/[{}]/.test(text)) && filledMixed.some((text) => text.startsWith("This test contains 2 grids having 7 questions in all.")),
      "Test 3, filled for maps of different sizes: still true, and no mark left",
      firstBad(filledMixed.filter((text) => /[{}]|grids/.test(text))),
    );
    const attention = fill(instructions.startingInstructions("asm_attention"), counts);
    check(attention.some((text) => text.includes("There are 12 questions in this test.")) && attention.some((text) => text.includes("इस परीक्षण में कुल 12 प्रश्न हैं")), "Test 2, filled: both languages name the paper's 12 questions");
    check(fill(instructions.startingInstructions("asm_intelligence"), counts).includes("The time limit for the test is 8 minute(s)."), "the sentence about the time, filled, keeps its word: the screen is what chooses minute or minutes");
  } else {
    console.log("SKIP  lib/hall/paper.ts is not there or does not compile: the marks were not filled with fillInstruction");
  }

  // The general instructions of the exam.
  const general = instructions.generalInstructions("asm");
  check(general !== null && same(general.parts.map((part) => part.points.length), [12, 7, 5]), "the general instructions have the hall's three lists of 12, 7 and 5 points", show(general?.parts.map((part) => part.points.length)));
  check(general.title.en === "GENERAL INSTRUCTIONS REGARDING APTITUDE TEST" && same(general.parts.map((part) => part.heading.en), ["Instructions:", "Procedure for solving and answering the questions:", "Before you attempt these tests keep few important things in mind:"]), "with the hall's title and three headings");
  const points = general.parts.flatMap((part) => part.points);
  check(points.every((point) => point.en.trim() !== "" && HINDI.test(point.hi) && !/[\u2013\u2014]/.test(point.en + point.hi) && !/\*\*|\[IMAGE/.test(point.en + point.hi)), "every point has both languages and no leftover marking");
  check(
    same(general.parts[1].points[5].legend, ["Answered", "Not Answered"]) && same(general.parts[1].points[6].legend, ["Answered", "Not Answered", "Not Visited"]) && points.filter((point) => point.legend).length === 2,
    "the two points about the question palette carry its symbols: two for the other tests, three for Test 3",
  );
  check(general.parts[0].points[8].en === "After the completion of every test a rest period of 01 minute will be provided to you to be prepared for the next test.", "one minute of rest between the tests, in the hall's words", general.parts[0].points[8].en);
  check(!/\d/.test(general.parts[1].points[4].en.replace("test number 3", "")) && !/\d/.test(general.parts[1].points[4].hi), "the special point about Test 3 names no number of grids or questions");
  // Three sentences are worded so that they are true on this portal (A15). Every other point is the hall's own.
  check(
    same(general.parts[0].points[0], { en: "This is a practice question paper.", hi: "यह एक अभ्यास प्रश्न पत्र है।" }),
    "the first point calls the paper a practice paper, in both languages",
    show(general.parts[0].points[0]),
  );
  check(
    general.parts[0].points[6].en === "On clicking this icon you will see the instructions of the test that you are attempting.",
    "the point about the instructions icon says what this portal shows",
    general.parts[0].points[6].en,
  );
  check(
    general.parts[1].points[1].en === "Click on the Save button to save your responses. In the actual test your answer will be saved automatically after every click." &&
      general.parts[1].points[1].hi === "अपने उत्तर को सुरक्षित करने के लिए सेव बटन पर क्लिक करें। वास्तविक परीक्षण के समय प्रत्येक क्लिक् के बाद आपका उत्तर अपने आप सुरक्षित (save) हो जायेगा।",
    "the point about saving says how answers are saved here, and how in the actual test",
    general.parts[1].points[1].en,
  );
  const long = instructions.generalInstructions("asm", 5);
  check(long.parts[0].points[8].en.includes("a rest period of 05 minutes") && long.parts[0].points[8].hi.includes("5 मिनट का विश्राम समय"), "a mock with another break names its own minutes");
  const none = instructions.generalInstructions("asm", 0);
  check(same(none.parts.map((part) => part.points.length), [11, 7, 4]) && none.parts.flatMap((part) => part.points).every((point) => !/rest period|विश्राम/.test(point.en + point.hi)), "a mock without a break says nothing about a rest");
  check(instructions.generalInstructions("alp") === null && instructions.generalInstructions("") === null, "an exam without general instructions here gets none");
  check(general.ready.ask.en === "Please tick the check box below to start the exam." && general.ready.agree.en === "I have read and understood the instructions and agree to adhere to them." && HINDI.test(general.ready.ask.hi + general.ready.agree.hi), "the words of the tick box page are there in both languages");

  // The words themselves. Every sentence here was compared, piece by piece, with the text read from the
  // screenshots of the hall; the fingerprint says that not one letter has changed since. When a change is
  // meant: compare the new words with the screenshots again, then put the fingerprint the failing line
  // prints in place of this one.
  const WORDS = "617cec115f6c2cdf6ea2cb4cf00f0ad699642c115c068f0c5590b10e02b93d82";
  const words = createHash("sha256")
    .update(JSON.stringify({ texts: KINDS.map((kind) => instructions.startingInstructions(kind)), uneven, general, long, none }))
    .digest("hex");
  check(words === WORDS, "the words of the five texts and of the general instructions are the ones that were compared with the hall's", words === WORDS ? "" : `they changed: the fingerprint is now ${words}`);
}

// ---------------------------------------------------------------------------
// 13. The lines of an instruction text that are not printed as they stand (lib/hall/inserts.ts).
// ---------------------------------------------------------------------------

{
  const NAMES = ["example1", "example2", "solution1", "solution2", "table1", "table2"];
  const alone = (text) => ({ en: text, hi: text });

  // paragraphOf: what a stored paragraph is.
  check(same(inserts.paragraphOf({ en: "Plain words.", hi: "सादे शब्द।" }), { kind: "text", en: "Plain words.", hi: "सादे शब्द।", style: "plain" }), "paragraphOf: a sentence with its Hindi is a plain text");
  check(same(inserts.paragraphOf(alone("Only one language.")), { kind: "text", en: "Only one language.", hi: "", style: "plain" }), "paragraphOf: the same text on both sides is a paragraph in one language, given once");
  check(same(inserts.paragraphOf({ en: "  Spaces round it.  ", hi: "" }), { kind: "text", en: "Spaces round it.", hi: "", style: "plain" }), "paragraphOf: spaces round a side do not count, and an empty Hindi side stays empty");
  check(
    same(inserts.paragraphOf({ en: "# Test Instructions:", hi: "# परीक्षण निर्देश:" }), { kind: "text", en: "Test Instructions:", hi: "परीक्षण निर्देश:", style: "heading" }),
    "paragraphOf: \"# \" in front makes a heading, and the mark is not part of the words",
  );
  check(same(inserts.paragraphOf(alone("# Table 1/तालिका 1")), { kind: "text", en: "Table 1/तालिका 1", hi: "", style: "heading" }), "paragraphOf: a heading in one language is given once");
  check(same(inserts.paragraphOf({ en: "Example", hi: "# उदाहरण" }), { kind: "text", en: "Example", hi: "उदाहरण", style: "heading" }), "paragraphOf: the mark on one side alone still makes the paragraph a heading");
  check(
    same(inserts.paragraphOf({ en: "! The number of questions will vary.", hi: "! संख्या अलग होगी ।" }), { kind: "text", en: "The number of questions will vary.", hi: "संख्या अलग होगी ।", style: "note" }),
    "paragraphOf: \"! \" in front makes a note",
  );
  check(
    same(inserts.paragraphOf(alone("#1 of the list")), { kind: "text", en: "#1 of the list", hi: "", style: "plain" }) && same(inserts.paragraphOf(alone("!important")), { kind: "text", en: "!important", hi: "", style: "plain" }),
    "paragraphOf: without a space after it, # or ! is an ordinary letter of the sentence",
  );
  check(
    same(inserts.paragraphOf({ en: "A sentence.", hi: "एक वाक्य।", image: "https://pictures.example/a.png", imageWidthPct: 60 }), { kind: "text", en: "A sentence.", hi: "एक वाक्य।", style: "plain", image: "https://pictures.example/a.png", imageWidthPct: 60 }),
    "paragraphOf: a paragraph keeps its own picture and the picture's width",
  );
  check(
    NAMES.every((name) => same(inserts.paragraphOf(alone(`{draw:${name}}`)), { kind: "draw", name })),
    "paragraphOf: each of the six draw marks, alone on its line, is a place for that drawing",
  );
  check(
    same(inserts.paragraphOf(alone("{ Draw : Example 1 }")), { kind: "draw", name: "Example 1" }) && same(inserts.paragraphOf({ en: "{draw:table2}", hi: "" }), { kind: "draw", name: "table2" }),
    "paragraphOf: capitals and spaces inside the mark do not matter, and the English side alone decides",
  );
  check(same(inserts.paragraphOf(alone("{draw:table9}")), { kind: "draw", name: "table9" }) && inserts.drawNameOf("table9") === null, "paragraphOf: an unknown draw name is still a draw mark, with the name as typed, and it names no drawing");
  check(
    same(inserts.paragraphOf(alone("{picture: the example map}")), { kind: "picture", what: "the example map" }) && same(inserts.paragraphOf(alone("{picture}")), { kind: "picture", what: "" }),
    "paragraphOf: a picture mark is a place for a picture, with the words that say what belongs there",
  );
  check(
    same(inserts.paragraphOf({ en: "{picture: the example map}", hi: "{picture: the example map}", image: "https://pictures.example/map.png", imageWidthPct: 60 }), { kind: "picture", what: "the example map", image: "https://pictures.example/map.png", imageWidthPct: 60 }),
    "paragraphOf: a picture mark with its picture carries the picture and its width",
  );
  check(
    same(inserts.paragraphOf({ en: "{draw:example1}", hi: "{draw:example1}", image: "https://pictures.example/own.png" }), { kind: "picture", what: "", image: "https://pictures.example/own.png" }),
    "paragraphOf: a picture the owner put on a draw line is shown in place of the portal's drawing",
  );
  const beside = "Look here {draw:example1} and read on.";
  check(
    same(inserts.paragraphOf(alone(beside)), { kind: "text", en: beside, hi: "", style: "plain" }) && same(inserts.paragraphOf({ en: "Words.", hi: "{draw:example1}" }), { kind: "text", en: "Words.", hi: "{draw:example1}", style: "plain" }),
    "paragraphOf: a mark with other text beside it, or on the Hindi side only, is ordinary text",
  );
  check(
    same(inserts.paragraphOf({}), { kind: "text", en: "", hi: "", style: "plain" }) && same(inserts.paragraphOf(null), { kind: "text", en: "", hi: "", style: "plain" }) && same(inserts.paragraphOf({ en: 5, hi: ["x"] }), { kind: "text", en: "", hi: "", style: "plain" }),
    "paragraphOf: damaged data is an empty paragraph, never an error",
  );

  // drawNameOf: the drawing a typed name means.
  check(
    same(["example1", "Example 1", "example-1", "EXAMPLE_2", "solution 2", "Table1", " table 2 "].map(inserts.drawNameOf), ["example1", "example1", "example1", "example2", "solution2", "table1", "table2"]),
    "drawNameOf: capitals, spaces, hyphens and underscores in a name do not matter",
  );
  check(same(["", "example3", "table", "figure", "example1x", "draw:example1"].map(inserts.drawNameOf), [null, null, null, null, null, null]), "drawNameOf: any other name is no drawing");

  // drawable: what the portal can draw for each shape.
  check(
    same(SHAPES.map((shape) => inserts.drawable(shape)), [["example1", "example2"], ["example1", "example2"], [], ["table1", "table2", "example1", "solution1", "example2", "solution2"], []]),
    "drawable: two examples for Tests 1 and 2, the two tables, two examples and two solutions for Test 4, nothing for Tests 3 and 5",
    show(SHAPES.map((shape) => inserts.drawable(shape))),
  );
  check(same(inserts.drawable("unknown"), []) && same(inserts.drawable(undefined), []), "drawable: a shape that does not exist has nothing");

  // Every draw mark of a starting text can be drawn for its kind, and a kind's text uses every drawing it has.
  for (const kind of KINDS) {
    const shape = SHAPE_OF[kind];
    const marks = drawMarks(instructions.startingInstructions(kind));
    const unknown = marks.filter((name) => !inserts.drawable(shape).includes(inserts.drawNameOf(name)));
    check(unknown.length === 0, `${kind}: every draw mark of the starting text is one the portal can draw for this test (${marks.length} marks)`, firstBad(unknown));
    check(inserts.drawable(shape).every((name) => marks.includes(name)), `${kind}: and the text uses every drawing the test has`);
  }
  check(same(drawMarks(instructions.startingInstructions("asm_intelligence")), ["example1", "example2"]) && same(drawMarks(instructions.startingInstructions("asm_attention")), ["example1", "example2"]), "Tests 1 and 2: the first example, then the second");
  check(
    same(drawMarks(instructions.startingInstructions("asm_ordering")), ["table1", "table2", "table1", "table2", "example1", "solution1", "example2", "solution2"]),
    "Test 4: the two tables after the Hindi points and again after the English points, then each example with its solution",
    show(drawMarks(instructions.startingInstructions("asm_ordering"))),
  );
  const places = instructions.startingInstructions("asm_spatial").map((block) => inserts.paragraphOf(block)).filter((read) => read.kind === "picture");
  check(same(places, [{ kind: "picture", what: "the example map with its two solved routes" }]), "Test 3: one place for a picture, the example map, which the owner uploads", show(places));

  // exampleOf: the worked examples as data. They are questions like any other: valid, and with the key the hall prints.
  check(SHAPES.every((shape) => (inserts.exampleOf(shape, "example1") !== null) === (shape === "digits" || shape === "ordering") && (inserts.exampleOf(shape, "example2") !== null) === (shape === "digits" || shape === "ordering")), "exampleOf: Tests 2 and 4 have their two examples as data; the other shapes have none");
  check(inserts.exampleOf("digits", "example3") === null && inserts.exampleOf("digits", "table1") === null && inserts.exampleOf("unknown", "example1") === null, "exampleOf: any other name, and any other shape, gives nothing");
  const EXPECTED = { digits: { example1: "D", example2: "B" }, ordering: { example1: 5, example2: 2 } };
  const TYPED = { digits: { example1: ROWS[0].line, example2: ROWS[1].line }, ordering: { example1: BOXES[0].line, example2: BOXES[1].line } };
  for (const shape of ["digits", "ordering"]) {
    const rules = MODULES[shape];
    for (const name of ["example1", "example2"]) {
      const example = inserts.exampleOf(shape, name);
      const key = rules.key(example.stimulus, {});
      check(key === EXPECTED[shape][name], `exampleOf: ${shape} ${name} has the answer the hall prints, ${EXPECTED[shape][name]}`, show(key));
      // The example is the question the official line gives, so everything the rules know about a question holds for it.
      const typed = rules.parse(TYPED[shape][name], {});
      check(
        typed.problems.length === 0 && same(example, { stimulus: typed.questions[0].stimulus, options: typed.questions[0].options }),
        `exampleOf: ${shape} ${name} is the question of the hall's own line, read by the rules without a problem`,
        show(example),
      );
      const row = { position: 0, options: example.options, answer: key, imageUrl: null, stimulus: example.stimulus, promptEn: "", promptHi: "" };
      check(same(rules.check(row, {}), []) && rules.line(row) === TYPED[shape][name] && (!paper || paper.isStimulus(example.stimulus, shape)), `exampleOf: ${shape} ${name} passes the checks of a stored question`, show(rules.check(row, {})));
    }
  }
  const taken = inserts.exampleOf("ordering", "example1");
  taken.stimulus.row[0] = 99;
  taken.options.push(6);
  check(same(inserts.exampleOf("ordering", "example1").stimulus.row, [8, 6, 2, 7, 3]) && inserts.exampleOf("ordering", "example1").options.length === 5, "exampleOf: gives a fresh copy each time");
  check(same(inserts.STRIP_EXAMPLE_ANSWERS, { example1: 2, example2: 4 }), "Test 1: the right choices of the two drawn examples are 2 and 4");

  // The sentence under each example names the answer the example has.
  const after = (kind, name) => {
    const blocks = instructions.startingInstructions(kind);
    const at = blocks.findIndex((block) => block.en === `{draw:${name}}`);
    return at < 0 || at + 1 >= blocks.length ? "" : `${blocks[at + 1].en} ${blocks[at + 1].hi}`;
  };
  check(
    after("asm_intelligence", "example1").includes("Therefore answer will be 2.") && after("asm_intelligence", "example2").includes("Therefore answer will be 4.") && after("asm_intelligence", "example1").includes("विकल्प 2") && after("asm_intelligence", "example2").includes("विकल्प 4"),
    "Test 1: the sentence under each example names the choice the drawing shows chosen, in both languages",
  );
  check(
    after("asm_attention", "example1").includes("is 23 hence the answer will be ‘D’") && after("asm_attention", "example2").includes("is 26 hence the answer will be B") && after("asm_attention", "example1").includes("विकल्प D") && after("asm_attention", "example2").includes("विकल्प B"),
    "Test 2: the sentence under each example names the sum and the letter the rules work out, in both languages",
  );
  check(
    printed(instructions.startingInstructions("asm_ordering")).every((block) => !/Hence Answer|अत: उत्तर/.test(block.en + block.hi)),
    "Test 4: no sentence of the text states an answer: the solution drawn for this paper's own Table 1 does",
  );

  // solutionOf: an example of Test 4 solved step by step, under the paper's own Table 1.
  const first = inserts.solutionOf("ordering", "example1", {});
  const second = inserts.solutionOf("ordering", "example2", {});
  check(
    same(first, {
      figure: 6,
      boxes: [
        { box: "A", levels: ["6 + 1 = 7", "7 - 2 = 5", "5 + 3 = 8"] },
        { box: "B", levels: [null, "8 - 3 = 5", "5 - 1 = 4"] },
        { box: "C", levels: ["4 + 2 = 6", "6 - 1 = 5", null] },
        { box: "D", levels: ["5 - 3 = 2", null, "2 + 1 = 3"] },
      ],
      result: 3,
      answer: 5,
      closing: { en: "Hence Answer is 5", hi: "अत: उत्तर 5 है ।" },
    }),
    "solutionOf: the first example, level by level, as the hall's solved example shows it",
    show(first),
  );
  check(
    second !== null && second.figure === 4 && second.result === 8 && second.answer === 2 && second.closing.en === "Hence Answer is 2" && same(second.boxes.map((box) => box.levels.filter((level) => level !== null).length), [2, 2, 3, 2]),
    "solutionOf: the second example ends at figure 8, answer 2",
    show(second),
  );
  for (const [name, solved, vector] of [["example1", first, BOXES[0]], ["example2", second, BOXES[1]]]) {
    const example = inserts.exampleOf("ordering", name);
    const lines = ordering.explain(example.stimulus, {});
    const english = lines.map((line) => line.en).join("\n");
    const sums = solved.boxes.flatMap((box) => box.levels.filter((level) => level !== null));
    // The value a box ends with: the right side of its last sum, or what came in when it has no X.
    const ends = solved.boxes.reduce((list, box) => {
      const lastSum = box.levels.filter((level) => level !== null).pop();
      return [...list, lastSum ? Number(lastSum.split("= ")[1]) : (list[list.length - 1] ?? solved.figure)];
    }, []);
    check(
      sums.every((sum) => english.includes(sum)) && same(solved.closing, lines[lines.length - 1]) && same(ends, vector.totals) && solved.result === vector.result && solved.answer === vector.answer && solved.answer === ordering.key(example.stimulus, {}),
      `solutionOf: ${name} agrees with the review's own lines, with the hand-worked totals and with the key`,
      show({ ends, sums }),
    );
  }
  // A Table 1 of the paper's own: box B level 1 is +1 and box D level 3 is +2.
  const OWN = { table1: { A: [1, -2, 3], B: [1, -3, -1], C: [2, -1, 3], D: [-3, -2, 2] } };
  const ownSecond = inserts.solutionOf("ordering", "example2", OWN);
  check(inserts.solutionOf("ordering", "example1", OWN) === null && ordering.key(inserts.exampleOf("ordering", "example1").stimulus, OWN) === null, "solutionOf: under a changed Table 1 the first example ends at a figure that is not among its five, so it has no solution");
  check(
    ownSecond !== null && ownSecond.result === 7 && ownSecond.answer === 4 && ownSecond.closing.en === "Hence Answer is 4" && same(ownSecond.boxes[1].levels, ["8 + 1 = 9", null, "9 - 1 = 8"]),
    "solutionOf: and the second example is solved with the paper's own numbers: figure 7, answer 4",
    show(ownSecond),
  );
  check(
    ["strip", "digits", "route", "statement"].every((shape) => inserts.solutionOf(shape, "example1", {}) === null) && inserts.solutionOf("ordering", "example3", {}) === null && inserts.solutionOf("ordering", "example1", { table1: { A: [1, 2, 3] } }) === null,
    "solutionOf: no other shape has a solution, nor has another name, nor a paper whose Table 1 is not whole",
  );

  // insertWarnings: what "Check this paper" says about the instruction paragraphs.
  const quiet = KINDS.filter((kind) => kind !== "asm_spatial").map((kind) => inserts.insertWarnings(instructions.startingInstructions(kind), SHAPE_OF[kind], {}));
  check(quiet.every((list) => list.length === 0), "insertWarnings: the starting texts of Tests 1, 2, 4 and 5 need no warning", firstBad(quiet.flat()));
  const spatialText = instructions.startingInstructions("asm_spatial");
  const place = spatialText.findIndex((block) => inserts.paragraphOf(block).kind === "picture");
  check(
    same(inserts.insertWarnings(spatialText, "route", {}), [`Instructions, line ${place + 1}: a picture belongs here (the example map with its two solved routes). Add its link on this line, or remove this line and the sentences that speak of it.`]),
    "insertWarnings: a picture mark without a picture is said once, with its line and what belongs there",
    show(inserts.insertWarnings(spatialText, "route", {})),
  );
  const pictured = spatialText.map((block, i) => (i === place ? { ...block, image: "https://pictures.example/example-map.png", imageWidthPct: 60 } : block));
  check(same(inserts.insertWarnings(pictured, "route", {}), []), "insertWarnings: with the picture added, Test 3 needs no warning either");
  check(same(inserts.insertWarnings([alone("{picture}")], "strip", {}), ["Instructions, line 1: a picture belongs here. Add its link on this line, or remove this line and the sentences that speak of it."]), "insertWarnings: a picture mark that says nothing about its picture is warned about too");
  check(
    same(inserts.insertWarnings([alone("Words."), alone("{draw:example1}")], "route", {}), ["Instructions, line 2: the portal has no drawing for this test, so the mark {draw:example1} shows nothing to the student. Remove this line."]) &&
      same(inserts.insertWarnings([alone("{draw:example1}")], "statement", {}).length, 1),
    "insertWarnings: a draw mark in a test the portal draws nothing for",
    show(inserts.insertWarnings([alone("Words."), alone("{draw:example1}")], "route", {})),
  );
  check(
    same(inserts.insertWarnings([alone("{draw:table1}")], "digits", {}), ['Instructions, line 1: the portal has no drawing called "table1" for this test, so this line shows nothing to the student. Here it can draw {draw:example1} and {draw:example2}.']) &&
      same(inserts.insertWarnings([alone("{draw:table9}")], "ordering", {}), ['Instructions, line 1: the portal has no drawing called "table9" for this test, so this line shows nothing to the student. Here it can draw {draw:table1}, {draw:table2}, {draw:example1}, {draw:solution1}, {draw:example2} and {draw:solution2}.']),
    "insertWarnings: a draw mark this test cannot draw, and an unknown one, are said with the marks the test does know",
    show(inserts.insertWarnings([alone("{draw:table1}")], "digits", {})),
  );
  check(
    same(inserts.insertWarnings([alone(beside)], "strip", {}), ["Instructions, line 1: the mark {draw:example1} works only when it stands alone on its line. Here the student would read the mark itself. Give it a line of its own."]) &&
      inserts.insertWarnings([{ en: "Words.", hi: "शब्द {picture: नक्शा}" }], "route", {}).length === 1,
    "insertWarnings: a mark with other text beside it is said, because the student would read the mark itself",
    show(inserts.insertWarnings([alone(beside)], "strip", {})),
  );
  const orderingText = instructions.startingInstructions("asm_ordering");
  const lineOf = (mark) => orderingText.findIndex((block) => block.en === mark) + 1;
  check(
    same(inserts.insertWarnings(orderingText, "ordering", OWN), [
      `Instructions, line ${lineOf("{draw:example1}")}: with this paper's own Table 1, Example 1 has no single right answer, so it is not drawn for the student. Remove this line and the sentences that speak of it, or change Table 1.`,
      `Instructions, line ${lineOf("{draw:solution1}")}: with this paper's own Table 1, Example 1 has no single right answer, so its solution is not shown to the student. Remove this line and the sentences that speak of it, or change Table 1.`,
    ]),
    "insertWarnings: under a changed Table 1 the example without a single right answer is said, with its solution, and the other example is not",
    show(inserts.insertWarnings(orderingText, "ordering", OWN)),
  );
  check(same(inserts.insertWarnings(orderingText, "ordering", { table1: OFFICIAL_TABLE1 }), []), "insertWarnings: the official Table 1, stored as the paper's own, needs no warning");
  check(
    same(inserts.insertWarnings(instructions.startingInstructions("asm_attention"), "digits", OWN), []),
    "insertWarnings: the examples of Test 2 do not depend on any table",
  );
  check(
    inserts.insertWarnings(null, "strip", {}).length === 0 && inserts.insertWarnings([null, {}, alone("")], "ordering", undefined).length === 0 && inserts.insertWarnings(orderingText, "ordering", undefined).length === 0,
    "insertWarnings: damaged data and missing settings give no error and no false warning",
  );
  check(
    KINDS.every((kind) => inserts.insertWarnings(instructions.startingInstructions(kind), SHAPE_OF[kind], {}).every((sentence) => /^Instructions, line \d+: /.test(sentence) && !/[\u2013\u2014]/.test(sentence))) &&
      inserts.insertWarnings(orderingText, "ordering", OWN).every((sentence) => /^Instructions, line \d+: /.test(sentence) && sentence.endsWith(".")),
    "insertWarnings: every warning is a whole sentence that starts with its line",
  );
}

// ---------------------------------------------------------------------------
// 14. Section Controller: the Concentration Test (grids of dots), the
//     Personality Test answered Y or N, and the five starting texts.
// ---------------------------------------------------------------------------

{
  const PIC = "https://pictures.example/grid-1.png";
  const PIC2 = "https://pictures.example/grid-2.png";
  const manners = (rules) => `${rules.layout} ${rules.paging} ${rules.computed ? "worked out" : "typed"} ${rules.scored ? "marked" : "not marked"}`;
  check(manners(dots) === "D group typed marked" && shapes.shapeModule("dots") === dots, "Concentration (dots): two panes, one grid a page, the answer typed, marked", manners(dots));
  check(manners(yesno) === "S all typed not marked" && shapes.shapeModule("yesno") === yesno, "Personality Y/N (yesno): one column, one page, no key, not marked", manners(yesno));

  // The first example grid of the official booklet: 10 groups of 5 dots, 9 of 6, 7 of 7.
  const one = dots.parse(`Grid 1 | ${PIC}\n5 = 10\n6 = 9\n7 = 7`, {});
  check(one.problems.length === 0 && one.questions.length === 3, "dots: a grid with its three questions is read without a problem", show(said(one)));
  check(
    same(one.questions[0], { promptEn: "Number of 5 dot group", promptHi: "5 बिंदु समूह की संख्या", options: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], stimulus: { v: 1, t: "dots", group: 1, size: 5 }, imageUrl: PIC, typedAnswer: 10 }),
    "dots: a question is stored with the booklet's words, the ten choices of the answer sheet, its grid's picture and the typed answer",
    show(one.questions[0]),
  );
  check(same(one.questions.map((q) => [q.stimulus.size, q.typedAnswer]), [[5, 10], [6, 9], [7, 7]]), "dots: the three sizes with the counts of the booklet's example (10, 9, 7)");
  check(one.questions.every((q) => q.imageUrl === PIC && same(q.options, shapes.DOT_CHOICES)), "dots: every question of a grid carries the grid's picture and the choices 1 to 10");
  check(same(shapes.dotsPrompt(7), { en: "Number of 7 dot group", hi: "7 बिंदु समूह की संख्या" }), "dots: the words of a question follow the size");

  // The order is the admin's own, and the ways a line may be typed.
  const turned = dots.parse(`Grid 3 | ${PIC}\n7 = 8\n5: 9\n6 dots - 9`, {});
  check(turned.problems.length === 0 && same(turned.questions.map((q) => [q.stimulus.group, q.stimulus.size, q.typedAnswer]), [[3, 7, 8], [3, 5, 9], [3, 6, 9]]), "dots: the questions keep the order they were typed in, and = : - all part the size from the count", show(said(turned)));
  const two = dots.parse(`Grid 1 | ${PIC}\n5 = 10\n6 = 9\n7 = 7\n\nGrid 2 | ${PIC2}\n5 = 9\n6 = 9\n7 = 8`, {});
  check(two.problems.length === 0 && same(two.questions.map((q) => q.stimulus.group), [1, 1, 1, 2, 2, 2]) && two.questions[3].imageUrl === PIC2, "dots: two grids in one text, each question under its own grid and picture");
  const bare = dots.parse("5 = 3\n6 = 4", {});
  check(bare.problems.length === 0 && same(bare.questions.map((q) => [q.stimulus.group, q.imageUrl]), [[1, null], [1, null]]), "dots: a text that names no grid is the box of grid 1, with no picture yet");

  // What is refused, each in words with its place.
  const wrong = (text) => said(dots.parse(text, {}));
  check(same(wrong(`Grid 1 | ${PIC}\n4 = 2`), ['Grid 1, line 1: only groups of 5, 6 or 7 dots are asked. Found "4".']), "dots: a size that is not 5, 6 or 7 is refused (groups of 4 and 8 are never counted)", show(wrong(`Grid 1 | ${PIC}\n4 = 2`)));
  check(same(wrong(`Grid 1 | ${PIC}\n8 = 2`), ['Grid 1, line 1: only groups of 5, 6 or 7 dots are asked. Found "8".']), "dots: and so is 8");
  check(same(wrong(`Grid 1 | ${PIC}\n5 = 11`), ["Grid 1, line 1: the answer must be a number from 1 to 10, the choices of this test. Found 11."]), "dots: an answer above 10 is refused");
  check(same(wrong(`Grid 1 | ${PIC}\n5 = 0`), ["Grid 1, line 1: the answer must be a number from 1 to 10, the choices of this test. Found 0."]), "dots: an answer of 0 is refused");
  check(same(wrong(`Grid 1 | ${PIC}\n5`), ["Grid 1, line 1: write the dots of the group and how many such groups the grid has, like 5 = 10."]), "dots: a line without its answer is refused");
  check(same(wrong(`Grid 1 | ${PIC}\nfive = ten`), ["Grid 1, line 1: write the dots of the group and how many such groups the grid has, like 5 = 10."]), "dots: a line that is not two numbers is refused");
  check(same(wrong(`Grid 1 | ${PIC}\n5 = 10\n5 = 9`), ["Grid 1, line 2: the groups of 5 dots are already asked on this grid."]), "dots: the same size asked twice on a grid is refused");
  check(same(wrong("Grid 1 |\n5 = 10"), ["Grid 1 has no picture."]) && dots.parse("Grid 1 |\n5 = 10", {}).questions.length === 0, "dots: a grid without a picture makes no question");
  check(same(wrong("Grid 1 | grid.png\n5 = 10"), ["Grid 1: the address of the picture is not a link. It must start with https://."]), "dots: a picture that is not a link is refused");
  check(same(wrong(`Grid 1 | ${PIC}\n5 = 10\nGrid 1 | ${PIC2}\n6 = 9`), ["Grid 1 is in the text twice."]), "dots: a grid named twice is refused");
  check(same(wrong(`Grid 2 | ${PIC}`), ["Grid 2 has no question. Type at least one."]), "dots: a grid with no question is refused");
  check(same(wrong(`5 = 10\nGrid 1 | ${PIC}\n6 = 9`), ["Line 1: this question stands above the first grid. Every question belongs under the line of its grid."]), "dots: a question above the first grid is refused");
  check(same(wrong(`Grid x | ${PIC}\n5 = 1`), ['Line 1: a grid starts with a line like "Grid 2 | the address of its picture".']), "dots: a Grid line that cannot be read is refused");
  check(dots.parse("", {}).questions.length === 0 && dots.parse("", {}).problems.length === 0 && dots.parse("# a note\n\n", {}).problems.length === 0, "dots: an empty box, or one with only a note, is nothing to add and no problem");

  // The stored question, and the paper as a whole.
  const rows = two.questions.map((q, i) => stored(dots, q, {}, i));
  check(rows.every((row) => same(dots.check(row, {}), [])) && same(shapes.checkQuestions("dots", rows, {}), []), "dots: the stored questions of two whole grids are in order");
  check(dots.key(rows[0].stimulus, {}) === null, "dots: the portal never works a count out itself");
  check(same(dots.check({ ...rows[0], answer: "" }, {}), [shapes.NO_ANSWER]), "dots: a question whose answer is not set yet is caught", show(dots.check({ ...rows[0], answer: "" }, {})));
  check(dots.check({ ...rows[0], imageUrl: null }, {}).join() === "grid 1 has no picture.", "dots: a stored question without its picture is caught");
  check(dots.check({ ...rows[0], options: [1, 2, 3, 4, 5] }, {}).length === 1 && dots.check({ ...rows[0], answer: 11 }, {}).length === 1, "dots: choices that are not 1 to 10, and an answer that is no choice, are caught");
  check(dots.check({ ...rows[0], stimulus: { v: 1, t: "dots", group: 1, size: 4 } }, {}).length === 1 && dots.check({ ...rows[0], stimulus: null }, {}).length === 1, "dots: a size nobody asks, and damaged data, are caught");
  const apart = [rows[0], rows[3], rows[1]];
  check(same(shapes.checkGrids(apart), ["Grid 1: its questions do not stand together in the list. Move them next to one another."]), "checkGrids: the questions of a grid must stand together", show(shapes.checkGrids(apart)));
  check(same(shapes.checkGrids([rows[0], { ...rows[1], imageUrl: PIC2 }]), ["Grid 1: its questions do not all show the same picture."]), "checkGrids: one grid, one picture");
  check(same(shapes.checkGrids([rows[0], { ...rows[1], stimulus: rows[0].stimulus }]), ["Grid 1: the groups of 5 dots are asked twice."]), "checkGrids: a size asked twice on a grid");
  check(same(shapes.checkGrids(rows), []) && same(shapes.gridNotes(rows), []), "checkGrids and gridNotes: two whole grids need nothing said");
  check(same(shapes.gridNotes(rows.slice(0, 2)), ["Grid 1 does not ask for the groups of 7 dots. The exam asks all three (5, 6 and 7) of every grid."]), "gridNotes: a grid that has lost a question is worth a look, and stops nothing", show(shapes.gridNotes(rows.slice(0, 2))));

  // Round trip: what is saved, written as text, reads back as the same questions.
  const text = shapes.gridsText(rows);
  check(text === `Grid 1 | ${PIC}\n5 = 10\n6 = 9\n7 = 7\nGrid 2 | ${PIC2}\n5 = 9\n6 = 9\n7 = 8`, "gridsText: the saved grids as the text the admin would type", text);
  check(same(dots.parse(text, {}).questions, two.questions), "round trip, dots: the text of the saved grids reads back as the same questions");
  check(dots.line(rows[0]) === "5 = 10" && dots.line({ ...rows[0], answer: "" }) === "5", "dots: the line of one question, with and without its answer");
  check(same(dots.parse(`${shapes.gridHeader(2, PIC2)}\n${dots.line(rows[3])}`, {}).questions, [two.questions[3]]), "dots: one question read under the line of its own grid is the same question (the row's own editor)");

  // The Personality Test answered Y or N.
  const LINES = ["In my free time, I like to read books. | खाली समय में मुझे किताबें पढ़ना पसंद है।", "When making decisions, I carefully think things through before deciding. | निर्णय लेते समय मैं सोच-समझकर फैसला करता हूँ।"];
  const read = yesno.parse(LINES.join("\n"), {});
  check(read.problems.length === 0 && read.questions.length === 2, "yesno: the two sample statements of the booklet are read without a problem", show(said(read)));
  check(
    same(read.questions[0], { promptEn: "In my free time, I like to read books.", promptHi: "खाली समय में मुझे किताबें पढ़ना पसंद है।", options: ["Y", "N"], stimulus: { v: 1, t: "yesno" }, imageUrl: null, typedAnswer: null }),
    "yesno: a statement is stored with its two sides, the choices Y and N, and no answer",
    show(read.questions[0]),
  );
  check(same(said(yesno.parse("Only English", {})), ["Line 1 has 1 part. It needs 2: the statement in English, a bar |, then the statement in Hindi."]), "yesno: a line with one part is refused in words");
  check(same(said(yesno.parse("a | b | c", {})), ["Line 1 has 3 parts. It needs 2: the statement in English, a bar |, then the statement in Hindi."]), "yesno: a line with three parts is refused");
  check(same(said(yesno.parse(" | हिंदी", {})), ["Line 1: the statement in English is empty."]) && same(said(yesno.parse("English | ", {})), ["Line 1: the statement in Hindi is empty."]), "yesno: an empty side is refused");
  check(same(yesno.parse(LINES[0].split(" | ").join("\t"), {}).questions, [read.questions[0]]) && same(yesno.parse(`${LINES[0]} |`, {}).questions, [read.questions[0]]), "yesno: a spreadsheet row of two columns, and a bar after the last part, give the same statement");
  const kept = stored(yesno, read.questions[0]);
  check(kept.answer === "" && same(yesno.check(kept, {}), []) && yesno.key(kept.stimulus, {}) === null, "yesno: a stored statement has the answer \"\", is in order, and no key is ever returned");
  check(yesno.check({ ...kept, answer: "Y" }, {}).length === 1 && yesno.check({ ...kept, options: ["A", "B", "C"] }, {}).length === 1 && yesno.check({ ...kept, promptHi: " " }, {}).length === 1, "yesno: a stored answer, other choices, and an empty side are each caught");
  check(yesno.line(kept) === LINES[0] && same(yesno.parse(yesno.line(kept), {}).questions, [read.questions[0]]), "round trip, yesno: the line written back reads as the same statement");
  check(same(shapes.readLines("yesno", LINES.join("\n"), {}).map((line) => line.question), read.questions), "readLines: the lines of a Y/N box give the same statements as parse");

  // The five starting texts and the general instructions.
  const SC_KINDS = { "section-controller_intelligence": "strip", "section-controller_concentration": "dots", "section-controller_spatial": "route", "section-controller_ordering": "ordering", "section-controller_personality": "yesno" };
  const texts = Object.fromEntries(Object.keys(SC_KINDS).map((kind) => [kind, instructions.startingInstructions(kind)]));
  check(Object.values(texts).every((blocks) => blocks.length >= 5), "each of Section Controller's five tests has a starting instruction text", show(Object.values(texts).map((blocks) => blocks.length)));
  if (sectionController) {
    check(same(Object.fromEntries(sectionController.SC.kinds.map((kind) => [kind.id, kind.shape])), SC_KINDS), "every kind of the Section Controller catalogue has its text, and is drawn with the shape these checks take it for");
  }
  check(
    same(texts["section-controller_intelligence"], instructions.startingInstructions("asm_intelligence")) &&
      same(texts["section-controller_spatial"], instructions.startingInstructions("asm_spatial")) &&
      same(texts["section-controller_ordering"], instructions.startingInstructions("asm_ordering")),
    "Tests 1, 3 and 4 start with the same text as Station Master's (the same tests, the same official examples)",
  );
  const everyBlock = Object.values(texts).flat();
  check(everyBlock.every((block) => block.en.trim() !== "" && block.hi.trim() !== "" && !/[|\r\n]/.test(block.en + block.hi)), "no paragraph has an empty side, a bar or a line break (the editor keeps one paragraph a line)");
  check(everyBlock.every((block) => !/[\u2013\u2014]/.test(block.en + block.hi)), "no paragraph holds a long dash");
  const conc = texts["section-controller_concentration"];
  check(conc.filter((block) => inserts.paragraphOf(block).kind === "picture").length === 2, "Concentration: its two example grids are places for pictures the owner uploads");
  check(conc.some((block) => block.en.includes("groups of 4 and 8 dots, but you should not count them")) && conc.some((block) => block.hi.includes("4 और 8 बिंदुओं के समूह भी होंगे")), "Concentration: the booklet's sentence about the groups of 4 and 8, in each language");
  check(conc.some((block) => block.en.includes("5 dots is 10") && block.en.includes("6 dots is 9") && block.en.includes("7 dots is 7")) && conc.some((block) => block.en.includes("5 dots is 9") && block.en.includes("7 dots is 8")), "Concentration: the counts of the booklet's two example grids (10, 9, 7 and 9, 9, 8)");
  const warned = inserts.insertWarnings(conc, "dots", {});
  check(warned.length === 2 && warned.every((sentence) => /^Instructions, line \d+: a picture belongs here \(example grid [12]\)/.test(sentence)), "Concentration: Check this paper asks for the two example pictures until they are added", show(warned));
  const pers = texts["section-controller_personality"];
  check(pers.some((block) => block.en === instructions.NOT_MARKED_HERE.en) && pers.some((block) => block.en.startsWith("1. In my free time, I like to read books.")), "Personality: the booklet's first example, and the line that it is not marked here");
  check(inserts.insertWarnings(pers, "yesno", {}).length === 0 && inserts.drawable("dots").length === 0 && inserts.drawable("yesno").length === 0, "the portal draws nothing of its own for the two new tests, and the Personality text needs no warning");
  if (paper) {
    const counts = { questions: 30, minutes: 8, maps: 10, perMap: 3 };
    const filled = conc.flatMap((block) => [paper.fillInstruction(block.en, counts), paper.fillInstruction(block.hi, counts)]);
    check(filled.every((text) => !/\{(?!picture:)/.test(text)) && filled.includes("There are a total of 10 grids in this test, with 30 questions related to them."), "Concentration, filled from a paper of 10 grids: the booklet's own sentence, 10 grids and 30 questions", firstBad(filled.filter((text) => /\{(?!picture:)/.test(text))));
    const made = (groups) => ({ category: "section-controller_concentration", timeLimitMin: 8, questions: groups.map((group, i) => ({ id: `q${i}`, stimulus: { v: 1, t: "dots", group, size: 5 + (i % 3) } })) });
    check(same(paper.instructionCounts(made([1, 1, 1, 2, 2, 2])), { questions: 6, minutes: 8, maps: 2, perMap: 3 }), "instructionCounts: the grids of a Concentration paper are counted as its maps", show(paper.instructionCounts(made([1, 1, 1, 2, 2, 2]))));
  }

  const general = instructions.generalInstructions("section-controller");
  const asm = instructions.generalInstructions("asm");
  check(general !== null && same(general.parts.map((part) => part.points.length), asm.parts.map((part) => part.points.length)) && same(general.title, asm.title) && same(general.ready, asm.ready), "Section Controller has the general instructions, point for point as many as Station Master's");
  const differ = general.parts.flatMap((part, p) => part.points.flatMap((point, i) => (same(point, asm.parts[p].points[i]) ? [] : [point])));
  check(differ.length === 3 && differ.every((point) => /test number 2/.test(point.en) && /एकाग्रता परीक्षण/.test(point.hi)), "only the three points about the test shown one grid at a time differ: they name the Concentration Test beside the Spatial Scanning Test", show(differ.map((point) => point.en.slice(0, 60))));
  check(same(asm, instructions.generalInstructions("asm")) && !JSON.stringify(asm).includes("Concentration"), "and Station Master's own general instructions are as they were");
}

// ---------------------------------------------------------------------------
// Metro. Test 3 (Power of Observation): a picture whose figures carry letters.
// ---------------------------------------------------------------------------
{
  const P = "https://pictures.example/obs-1.png";
  const one = (line) => strip.parse(line, {});
  check(shapes.stripLine(P, "B", 6, true) === `${P} | B | A-F` && shapes.stripLine(P, null, 6, true) === `${P} |  | A-F` && shapes.stripLine(P, 3, 5) === `${P} | 3 | 5`, "stripLine writes the letters of a picture as A-F, and a picture with numbers as before");
  const read = one(shapes.stripLine(P, "B", 6, true));
  check(
    same(read, { questions: [{ promptEn: "", promptHi: "", options: ["A", "B", "C", "D", "E", "F"], stimulus: { v: 1, t: "strip" }, imageUrl: P, typedAnswer: "B" }], problems: [] }),
    "Observation: a picture with six figures A to F and the answer B",
    show(read),
  );
  check(one(`${P} | f | a-f`).questions[0]?.typedAnswer === "F" && one(`${P} |  | A-F`).questions[0]?.typedAnswer === null && one(`${P} | c | A-D`).questions[0]?.options.length === 4, "Observation: small letters are read, an answer may be left for later, and a picture may have fewer letters");
  check(said(one(`${P} | G | A-F`)).length === 1 && said(one(`${P} | 2 | A-F`)).length === 1 && one(`${P} | G | A-F`).questions.length === 0, "Observation: a letter that is not on the picture, or a number, is no answer", show([said(one(`${P} | G | A-F`)), said(one(`${P} | 2 | A-F`))]));
  check(said(one(`${P} | A | A-A`)).length === 1 && said(one(`${P} | A | A-G`)).length === 1 && said(one(`${P} | A | B-F`)).length === 1, "Observation: the letters run from A to at least B and at most F", show([said(one(`${P} | A | A-A`)), said(one(`${P} | A | A-G`)), said(one(`${P} | A | B-F`))]));
  const row = stored(strip, read.questions[0]);
  check(same(strip.check(row, {}), []) && same(strip.check({ ...row, answer: "" }, {}), [shapes.NO_ANSWER]) && strip.check({ ...row, answer: "G" }, {}).length === 1 && strip.check({ ...row, answer: 2 }, {}).length === 1, "Observation: a stored letter answer is checked against the letters of its picture", show([strip.check({ ...row, answer: "G" }, {}), strip.check({ ...row, answer: 2 }, {})]));
  check(strip.check({ ...row, options: ["A", "C", "B"] }, {}).length > 0 && strip.check({ ...row, options: ["A", 2, 3] }, {}).length > 0, "Observation: choices that are neither 1, 2, 3 ... nor A, B, C ... are caught");
  check(shapes.stripHasLetters(["A", "B"]) === true && shapes.stripHasLetters([1, 2, 3, 4, 5]) === false && shapes.stripHasLetters([]) === false, "stripHasLetters tells a lettered picture from a numbered one");
  check(shapes.stripRange(6, true) === "A to F" && shapes.stripRange(5, false) === "1 to 5", "stripRange names the choices of a picture in words", show([shapes.stripRange(6, true), shapes.stripRange(5, false)]));
  check(same(shapes.readKey("b f a", [row, row, row]), { answers: ["B", "F", "A"], problems: [] }) && shapes.readKey("b g a", [row, row, row]).problems.length === 1, "Observation: the key box reads the letters of the whole paper, and refuses one that is not on the picture");
  check(same(shapes.checkQuestions("strip", [row, { ...row, position: 1, answer: "" }], {}), ["Question 2 has no answer yet."]), "Observation: a paper is checked like any picture paper");
}

// ---------------------------------------------------------------------------
// Metro. Test 1 (Memory): parts of two pictures, and stations with their letters.
// ---------------------------------------------------------------------------
{
  const M1 = "https://pictures.example/memory-1.png";
  const T1 = "https://pictures.example/test-1.png";
  const M2 = "https://pictures.example/memory-2.png";
  const T2 = "https://pictures.example/test-2.png";
  check(`${memory.layout} ${memory.paging} ${memory.computed ? "computed" : "typed"} ${memory.scored ? "marked" : "not marked"}` === "D group typed marked" && shapes.shapeModule("memory") === memory, "Memory: two columns, one part a page, typed key, marked");
  check(shapes.partHeader(2, M2, T2) === `Part 2 | ${M2} | ${T2} | A-E` && shapes.partHeader(1, null, null, 7) === "Part 1 |  |  | A-G" && shapes.partHeader(1, M1, T1, 99).endsWith("A-L") && shapes.partHeader(1, M1, T1, 1).endsWith("A-B"), "partHeader writes the line of a part: its number, its two pictures and its letters");
  check(["Part 2 | x | y", "part 1|", "PART", "Part 12 |", " Part 3 | a | b | A-E "].every(shapes.opensPart) && !["Parth = C", "Partapur = A", "PMK = C", "", "Part of town = B", "# Part 1"].some(shapes.opensPart), "opensPart knows the line of a part from a station whose name begins with the same letters");
  check(same(shapes.memoryLetters(), ["A", "B", "C", "D", "E"]) && shapes.memoryLetters(12).join("") === "ABCDEFGHIJKL" && shapes.memoryLetters(40).length === 12 && shapes.memoryLetters(0).length === 2, "memoryLetters: A to E unless said, two at least, twelve at most");

  const text = [shapes.partHeader(1, M1, T1), "PMK = C", "DET = A", "SOK = B", "", shapes.partHeader(2, M2, T2, 6), "# a note", "Ram Nagar: f", "kly=a"].join("\n");
  const read = memory.parse(text, {});
  const q = (name, group, study, test, letters, answer) => ({ promptEn: name, promptHi: name, options: letters.split(""), stimulus: { v: 1, t: "memory", group, study }, imageUrl: test, typedAnswer: answer });
  check(
    same(read, { questions: [q("PMK", 1, M1, T1, "ABCDE", "C"), q("DET", 1, M1, T1, "ABCDE", "A"), q("SOK", 1, M1, T1, "ABCDE", "B"), q("Ram Nagar", 2, M2, T2, "ABCDEF", "F"), q("kly", 2, M2, T2, "ABCDEF", "A")], problems: [] }),
    "Memory: two parts are read with their pictures, their letters and their stations",
    show(read),
  );
  const rows = read.questions.map((question, i) => stored(memory, question, {}, i));
  check(rows.every((row) => same(memory.check(row, {}), [])) && same(shapes.checkQuestions("memory", rows, {}), []), "Memory: the stored paper has nothing wrong");
  check(same(rows.map((row) => memory.line(row)), ["PMK = C", "DET = A", "SOK = B", "Ram Nagar = F", "kly = A"]) && memory.line({ ...rows[0], answer: "" }) === "PMK =", "Memory: a station is written back as the admin types it");
  check(read.questions.every((question) => memory.key(question.stimulus, {}) === null), "Memory: a letter is never worked out by the portal");
  check(same(memory.parse(shapes.partsText(rows), {}), read), "Memory: the downloaded text is read back into the same questions", shapes.partsText(rows));

  const box = memory.parse("PMK = C\nDET = A", {});
  check(box.problems.length === 0 && same(box.questions.map((x) => [x.promptEn, x.typedAnswer, x.stimulus.group, x.stimulus.study, x.imageUrl]), [["PMK", "C", 1, "", null], ["DET", "A", 1, "", null]]), "Memory: a box that names no part is part 1 without pictures yet");
  check(memory.check(stored(memory, box.questions[0]), {}).length === 2, "Memory: a stored station without its two pictures is caught", show(memory.check(stored(memory, box.questions[0]), {})));

  const wrong = said(
    memory.parse(
      [`Part 1 | ${M1} | ${T1}`, "PMK", "DET = ", "SOK = K", "pmk = B", "PMK = C", "pmk = D", `Part 1 | ${M2} | ${T2}`, "X = A", "Part 3 | notes.pdf | ", "Y = A", `Part 4 | ${M1} | ${M1}`, "Z = A", `Part 5 | ${M2} | ${T2} | 1-5`, "W = A", `Part 6 | ${M2} | ${T2}`].join("\n"),
      {},
    ),
  );
  check(
    same(wrong, [
      "Part 1, line 1: write the station and the letter that stands in its place, like PMK = C.",
      "Part 1, line 2: the station DET has no letter. Write it like DET = C.",
      'Part 1, line 3: the letter must be one of A to E, the letters of this part. Found "K".',
      "Part 1, line 5: the station PMK is already asked in this part.",
      "Part 1, line 6: the station pmk is already asked in this part.",
      "Part 1 is in the text twice.",
      "Part 3: the address of the Memory Screen picture is not a link. It must start with https://.",
      "Part 3 has no picture of its Test Screen.",
      "Part 4: the Memory Screen and the Test Screen have the same picture. The Test Screen is the map with letters in place of the names.",
      'Part 5: the letters of the Test Screen are written like A-E. The last letter may be B to L. Found "1-5".',
      "Part 6 has no station. Type at least one.",
    ]),
    "Memory: what is wrong with a text of parts is said with its part and line",
    show(wrong),
  );
  check(same(said(memory.parse(`PMK = C\nPart 1 | ${M1} | ${T1}\nDET = A`, {})), ["Line 1: this station stands above the first part. Every station belongs under the line of its part."]), "Memory: a station above the first part belongs to nobody");
  check(memory.parse(`Part 1 | ${M1} | ${T1}\nPMK = C\nSOK = Z`, {}).questions.length === 1, "Memory: a wrong line makes no question of its own");
  check(memory.parse(`Part 1 | ${M1} |\nPMK = C`, {}).questions.length === 0, "Memory: a part without a picture makes no question");

  check(same(memory.check({ ...rows[0], answer: "" }, {}), [shapes.NO_ANSWER]) && same(memory.check({ ...rows[0], answer: "K" }, {}), ["the answer K is not one of the letters A to E."]), "Memory: a station without a letter has no answer yet, and a letter off the map is caught");
  check(memory.check({ ...rows[0], stimulus: { v: 1, t: "strip" } }, {}).length === 1 && memory.check({ ...rows[0], stimulus: null }, {}).length === 1 && memory.check({ ...rows[0], options: [1, 2, 3] }, {}).length === 1, "Memory: damaged data and choices that are not letters are caught");
  check(same(memory.check({ ...rows[0], imageUrl: M1 }, {}), ["the Memory Screen and the Test Screen of part 1 have the same picture."]), "Memory: one picture stored for both screens is caught");

  const moved = [rows[0], rows[3], rows[1], rows[2], rows[4]];
  check(same(shapes.checkParts(rows), []) && same(shapes.checkParts(moved), ["Part 1: its questions do not stand together in the list. Move them next to one another.", "Part 2: its questions do not stand together in the list. Move them next to one another."]), "checkParts: the stations of a part must stand together", show(shapes.checkParts(moved)));
  check(
    same(shapes.checkParts([rows[0], { ...rows[1], imageUrl: T2 }, { ...rows[2], stimulus: { ...rows[2].stimulus, study: M2 } }, rows[3], { ...rows[4], options: ["A", "B"], promptEn: "RAM NAGAR" }]), [
      "Part 1: its questions do not all have the same Memory Screen picture.",
      "Part 1: its questions do not all show the same Test Screen picture.",
      "Part 2: its questions do not all offer the same letters.",
      "Part 2: the station RAM NAGAR is asked twice.",
    ]),
    "checkParts: one part has one pair of pictures, one set of letters, and asks a station once",
  );
  check(same(shapes.checkQuestions("memory", moved, {}).slice(-2), shapes.checkParts(moved)), "checkQuestions of a Memory paper includes the check of its parts");
  check(same(shapes.partNotes(rows), []) && same(shapes.partNotes([rows[0], { ...rows[1], answer: "C" }, rows[2]]), ["Part 1: PMK and DET have the same letter C. On a map every station stands at a letter of its own."]), "partNotes: two stations of a part at one letter are worth a second look", show(shapes.partNotes([rows[0], { ...rows[1], answer: "C" }, rows[2]])));

  if (paper) {
    check(rows.every((row) => paper.isStimulus(row.stimulus, "memory")), "Memory: what the form stores is a stimulus the reader of stored data accepts");
  }
  const metro = optional("exam/metro.js");
  if (metro) {
    const texts = Object.fromEntries(metro.METRO.kinds.map((kind) => [kind.id, instructions.startingInstructions(kind.id)]));
    check(Object.values(texts).every((blocks) => blocks.length > 3), "every test of Metro starts with an instruction text of its own");
    const every = Object.values(texts).flat();
    check(every.every((block) => block.en.trim() !== "" && block.hi.trim() !== "" && !/[|\r\n]/.test(block.en + block.hi) && !/[\u2013\u2014]/.test(block.en + block.hi)), "Metro: no paragraph has an empty side, a bar, a line break or a long dash");
    check(!/TCS|\biON\b|GMRC|Gujarat Metro|DMRC/.test(JSON.stringify(every)), "Metro: the texts name no metro company and no vendor");
    const mem = texts["train-operator_memory"];
    check(mem.filter((block) => inserts.paragraphOf(block).kind === "picture").length === 2 && ["{maps}", "{studyMin}", "{answerMin}", "{gapMin}"].every((mark) => mem.some((block) => block.en.includes(mark))), "Memory: two places for example pictures, and the parts and the three times are filled from the paper");
    if (paper) {
      const counts = { questions: 6, minutes: 5, maps: 2, perMap: 3, studyMin: 1, answerMin: 1, gapMin: 1 };
      const filled = mem.flatMap((block) => [paper.fillInstruction(block.en, counts), paper.fillInstruction(block.hi, counts)]);
      check(filled.every((sentence) => !/\{(?!picture:)/.test(sentence)), "Memory: filled from a paper, no mark is left standing", firstBad(filled.filter((sentence) => /\{(?!picture:)/.test(sentence))));
    }
    check(["train-operator_intelligence", "train-operator_observation", "train-operator_field"].every((id) => texts[id].every((block) => !/\{draw:/.test(block.en + block.hi))), "Metro's picture tests use none of Station Master's drawn examples");
    check(inserts.drawable("memory").length === 0, "the portal draws nothing of its own for the Memory Test");
    check(same(texts["train-operator_personality"], instructions.startingInstructions("asm_personality")), "Metro's Personality Test starts with the same text as Station Master's");
    const general = instructions.generalInstructions("train-operator");
    const asm = instructions.generalInstructions("asm");
    check(general !== null && same(general.parts.map((part) => part.points.length), asm.parts.map((part) => part.points.length)), "Metro has the general instructions, point for point as many as Station Master's");
    check(/Memory/.test(JSON.stringify(general)) && !/Spatial/.test(JSON.stringify(general)) && !JSON.stringify(asm).includes("Memory"), "they speak of the Memory Test where Station Master's speak of the Spatial Scanning Test, and Station Master's are as they were");
  }
}

console.log(failed === 0 ? `\nALL GOOD (${passed} checks)` : `\n${failed} FAILED (${passed} passed)`);
process.exit(failed === 0 ? 0 : 1);
