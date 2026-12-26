/**
 * Checks the catalogue of exams other than ALP (lib/exam) and the hall
 * paper's own helpers (lib/hall/paper.ts, lib/hall/figures.ts).
 *
 * Two things are proved here. The catalogue keeps its own rules: every test
 * has a number no ALP battery has, every kind carries its exam in its id.
 * And ALP is answered exactly as before: for every ALP kind, and for a kind
 * nobody knows, each new question gives what today's code gives.
 *
 *   node scripts/verify-exam-catalog.mjs
 */
import { execSync } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const out = mkdtempSync(join(tmpdir(), "ts-"));
// The compiled copies are thrown away however the script ends.
process.on("exit", () => rmSync(out, { recursive: true, force: true }));

// index.ts pulls in the rest of lib/exam and ALP's own table (lib/wt/categories.ts).
execSync(
  `npx tsc lib/exam/index.ts lib/hall/types.ts lib/hall/paper.ts lib/hall/figures.ts lib/hall/memory.ts --outDir "${out}" --rootDir . --module commonjs --target ES2022 --strict --skipLibCheck`,
  { cwd: root, stdio: "inherit" },
);

const require = createRequire(import.meta.url);
const lib = (file) => require(join(out, "lib", file));
const categories = lib("wt/categories.js");
const others = lib("exam/others.js");
const exam = lib("exam/index.js");
const { ASM } = lib("exam/asm.js");
const { SC } = lib("exam/sc.js");
const { METRO } = lib("exam/metro.js");
const memoryClock = lib("hall/memory.js");
const hall = lib("hall/paper.js");
const figures = lib("hall/figures.js");
const hallTypes = lib("hall/types.js");

let passed = 0;
let failed = 0;
const check = (ok, label, detail = "") => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${label}${detail ? `  (${detail})` : ""}`);
  if (ok) passed += 1;
  else failed += 1;
};
const show = (value) => (value === undefined ? "undefined" : JSON.stringify(value));
const same = (a, b) => show(a) === show(b);
/** One line for a whole list of cases: it passes when none is wrong, and names the wrong ones. */
const all = (label, cases, wrong) => {
  const bad = cases.filter(wrong);
  check(bad.length === 0, `${label} (${cases.length} cases)`, bad.length ? `wrong for ${bad.slice(0, 6).map(show).join(", ")}` : "");
};
const range = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => from + i);

// ---------------------------------------------------------------------------
// 1. The catalogue keeps its own rules.
// ---------------------------------------------------------------------------

const exams = others.OTHER_EXAMS;
const tests = exams.flatMap((e) => e.tests.map((t) => ({ exam: e.id, ...t })));
const kinds = exams.flatMap((e) => e.kinds.map((k) => ({ exam: e.id, ...k })));
const alpIds = categories.CATEGORIES.map((c) => c.id);
const alpBatteries = categories.BATTERIES.map((b) => b.id);
const SHAPES = ["strip", "digits", "route", "ordering", "statement", "dots", "yesno", "memory"];

check(exams.length > 0 && new Set(exams.map((e) => e.id)).size === exams.length, "every exam of the catalogue has an id of its own");
// The form the database ties a kind to its exam by: the exam, an underscore, a name (supabase/station-master.sql).
const KIND_FORM = /^[a-z][a-z0-9-]*_[a-z0-9][a-z0-9_-]*$/;
check(exams.every((e) => e.id !== "alp" && /^[a-z][a-z0-9-]*$/.test(e.id) && !e.id.includes("_")), "no exam is called alp, and an exam's id is small letters, digits and hyphens, with no underscore");
check(kinds.every((k) => KIND_FORM.test(k.id) && k.id.split("_")[0] === k.exam), "every kind's id has the form the database ties to its exam: the part before the first underscore is the exam");
check(new Set(tests.map((t) => t.key)).size === tests.length, "every test key is used once over all exams");
check(tests.every((t) => Number.isInteger(t.key) && !(t.key >= 1 && t.key <= 5)), "no test key is 1 to 5", tests.map((t) => t.key).join(" "));
check(tests.every((t) => !alpBatteries.includes(t.key)), "no test key is the number of an ALP battery");
check(
  exams.every((e, i) => e.tests.every((t) => t.key === (i + 1) * 100 + t.order)),
  "a test key is the exam's hundred plus the test's place (asm: 101 to 105, section-controller: 201 to 205, train-operator: 301 to 305)",
);
check(
  exams.every((e) => same(e.tests.map((t) => t.order), range(1, e.tests.length))),
  "the tests of an exam are numbered 1, 2, 3 and so on, in the hall's order",
);
check(new Set(kinds.map((k) => k.id)).size === kinds.length, "every kind id is used once over all exams");
check(kinds.every((k) => k.id.startsWith(`${k.exam}_`) && k.id.length > k.exam.length + 1), "every kind's id starts with its exam and an underscore");
check(kinds.every((k) => !alpIds.includes(k.id)), "no kind id is an ALP kind id");
check(
  kinds.every((k) => exams.find((e) => e.id === k.exam).tests.some((t) => t.key === k.test)),
  "every kind's test exists in its own exam",
);
check(
  exams.every((e) => e.tests.every((t) => e.kinds.some((k) => k.test === t.key))),
  "every test has a kind of paper",
);
check(kinds.every((k) => k.engine === "hall" && SHAPES.includes(k.shape)), "every kind is sat on the hall screen in one of the eight shapes");
check(
  kinds.every((k) => Number.isInteger(k.starts.instructionMin) && k.starts.instructionMin > 0 && Number.isInteger(k.starts.testMin) && k.starts.testMin > 0),
  "the minutes a new paper starts with are whole and above zero",
);
check(alpIds.every((id) => !exams.some((e) => id.startsWith(`${e.id}_`))), "no ALP kind id starts like a kind of another exam");

// The registry must stay a leaf: lib/wt/categories.ts is to import it, and
// an import the other way would close a circle.
{
  const importsOf = (file) => [...readFileSync(join(root, file), "utf8").matchAll(/^\s*(?:import|export)\s[^;]*?\sfrom\s+["']([^"']+)["']/gm)].map((m) => m[1]);
  const leaf = ["lib/exam/types.ts", "lib/exam/asm.ts", "lib/exam/sc.ts", "lib/exam/others.ts"];
  const outside = leaf.flatMap((file) => importsOf(file).filter((from) => !/^\.\/[^/]+$/.test(from)).map((from) => `${file} imports ${from}`));
  check(importsOf("lib/exam/others.ts").length > 0 && outside.length === 0, "the registry of the other exams imports from its own folder only, and nothing from lib/wt", outside.join("; "));
}

// ---------------------------------------------------------------------------
// 2. Station Master: the five tests and their kinds, as they were fixed when
//    the exam was added. The same five ids stand in supabase/station-master.sql.
// ---------------------------------------------------------------------------

const ASM_KINDS = [
  { id: "asm_intelligence", test: 101, shape: "strip", title: "Intelligence Test", scored: true, starts: [2, 1] },
  { id: "asm_attention", test: 102, shape: "digits", title: "Selective Attention Test", scored: true, starts: [2, 1] },
  { id: "asm_spatial", test: 103, shape: "route", title: "Spatial Scanning Test", scored: true, starts: [2, 2] },
  { id: "asm_ordering", test: 104, shape: "ordering", title: "Information Ordering Test", scored: true, starts: [2, 2] },
  { id: "asm_personality", test: 105, shape: "statement", title: "Personality Test", scored: false, starts: [2, 1] },
];

check(others.otherExam("asm") === ASM && ASM.id === "asm", "the exam asm is in the catalogue");
check(same(ASM.kinds.map((k) => [k.id, k.test, k.shape, k.title]), ASM_KINDS.map((k) => [k.id, k.test, k.shape, k.title])), "asm has its five kinds, each on its test and in its shape");
check(same(ASM.tests.map((t) => [t.key, t.order, t.title, t.scored]), ASM_KINDS.map((k, i) => [k.test, i + 1, k.title, k.scored])), "asm has the tests 101 to 105 in the hall's order; only the Personality Test is not marked");
check(same(ASM.kinds.map((k) => [k.starts.instructionMin, k.starts.testMin]), ASM_KINDS.map((k) => k.starts)), "a new paper starts with the sample's minutes (2 to read; 1, 1, 2, 2, 1 for the test)");
check(ASM.kinds.every((k) => ASM.tests.find((t) => t.key === k.test)?.hindi === k.hindi), "a kind carries the Hindi name of its test");
check(same(ASM.mock, { cutOffT: 42, gapMin: 1, outOf30: false }), "a new Full Mock of asm starts with cut-off 42, a break of 1 minute and no marks out of 30");

// Section Controller: the five tests of the official sample booklet. Its id
// is the slug of its test series (supabase/series.sql), so a paper is filed
// into that series by the database without a step of its own.
const SC_KINDS = [
  { id: "section-controller_intelligence", test: 201, shape: "strip", title: "Intelligence Test", hindi: "बुद्धि परीक्षण", scored: true },
  { id: "section-controller_concentration", test: 202, shape: "dots", title: "Concentration Test", hindi: "ध्यान/एकाग्रता परीक्षण", scored: true },
  { id: "section-controller_spatial", test: 203, shape: "route", title: "Spatial Scanning Test", hindi: "स्थानिक क्षमता परीक्षण", scored: true },
  { id: "section-controller_ordering", test: 204, shape: "ordering", title: "Information Ordering Test", hindi: "निर्देश समझ सकने की योग्यता का परीक्षण", scored: true },
  { id: "section-controller_personality", test: 205, shape: "yesno", title: "Personality Test", hindi: "व्यक्तित्व परीक्षण", scored: false },
];
check(others.otherExam("section-controller") === SC && SC.id === "section-controller", "the exam section-controller is in the catalogue");
check(same(SC.kinds.map((k) => [k.id, k.test, k.shape, k.title, k.hindi]), SC_KINDS.map((k) => [k.id, k.test, k.shape, k.title, k.hindi])), "section-controller has its five kinds, each on its test and in its shape");
check(same(SC.tests.map((t) => [t.key, t.order, t.title, t.hindi, t.scored]), SC_KINDS.map((k, i) => [k.test, i + 1, k.title, k.hindi, k.scored])), "section-controller has the tests 201 to 205 in the booklet's order and under its names; only the Personality Test is not marked");
check(same(SC.mock, { cutOffT: 42, gapMin: 1, outOf30: false }), "a new Full Mock of section-controller starts with cut-off 42, a break of 1 minute and no marks out of 30");
check(
  existsSync(join(root, "supabase/series.sql")) && readFileSync(join(root, "supabase/series.sql"), "utf8").includes("('section-controller', 'Section Controller'"),
  "the test series section-controller, which the exam is named after, is made by supabase/series.sql",
);
for (const k of SC_KINDS) {
  const got = {
    kind: others.otherKind(k.id)?.id,
    examOfKind: exam.examOfKind(k.id),
    isAlpKind: exam.isAlpKind(k.id),
    engineOf: exam.engineOf(k.id),
    shapeOf: exam.shapeOf(k.id),
    testKeyOf: exam.testKeyOf(k.id),
    isScoredKind: exam.isScoredKind(k.id),
    otherTest: others.otherTest(k.test)?.title,
    kindsOfTest: exam.kindsOfTest("section-controller", k.test),
  };
  const want = { kind: k.id, examOfKind: "section-controller", isAlpKind: false, engineOf: "hall", shapeOf: k.shape, testKeyOf: k.test, isScoredKind: k.scored, otherTest: k.title, kindsOfTest: [{ id: k.id, title: k.title }] };
  check(same(got, want), `${k.id}: exam section-controller, hall screen, shape ${k.shape}, test ${k.test}, ${k.scored ? "marked" : "not marked"}`, same(got, want) ? "" : show(got));
}

// A paper can be stored only when the database allows its kind. The exam's
// own SQL file lists its kinds. So does every older SQL file that builds the
// list of kinds again from its own text: run again with a shorter list, such
// a file would stop at the papers of that exam already stored. All of them
// must hold the ids of the catalogue, and none the catalogue does not know.
const SQL_FILES = { asm: "supabase/station-master.sql" };
const sqlOf = (file) => readFileSync(join(root, file), "utf8");
const listFiles = existsSync(join(root, "supabase"))
  ? readdirSync(join(root, "supabase")).filter((name) => name.endsWith(".sql")).map((name) => `supabase/${name}`).filter((file) => sqlOf(file).includes("watch_papers_category_ck")).sort()
  : [];
for (const e of exams) {
  const file = SQL_FILES[e.id];
  if (!file) {
    // An exam with no file of its own: its kinds are allowed by their form alone, and tied to the exam by the part
    // before the underscore. Both rules stand in supabase/station-master.sql, which the database has had.
    const general = existsSync(join(root, "supabase/station-master.sql")) ? sqlOf("supabase/station-master.sql") : "";
    check(
      general.includes(`'${KIND_FORM.source}'`) && general.includes("coalesce(exam, 'alp') = split_part(category, '_', 1)"),
      `the kinds of ${e.id} need no SQL file: supabase/station-master.sql allows every kind of the form exam_name and ties it to its exam`,
    );
    continue;
  }
  if (!existsSync(join(root, file))) {
    console.log(`SKIP  the kinds of ${e.id} and the lists of kinds in the SQL files  (${file} is not in the repo yet)`);
    continue;
  }
  const ids = e.kinds.map((k) => k.id);
  const missingIn = (sql) => ids.filter((id) => !sql.includes(`'${id}'`));
  const unknownIn = (sql) => [...new Set([...sql.matchAll(new RegExp(`'(${e.id}_[a-z0-9_-]+)'`, "g"))].map((m) => m[1]))].filter((id) => !ids.includes(id));
  check(missingIn(sqlOf(file)).length === 0, `every kind of ${e.id} stands in ${file}`, missingIn(sqlOf(file)).join(", "));
  check(unknownIn(sqlOf(file)).length === 0, `${file} names no kind of ${e.id} the catalogue does not know`, unknownIn(sqlOf(file)).join(", "));

  const older = listFiles.filter((other) => other !== file);
  const wrong = older.flatMap((other) => {
    const sql = sqlOf(other);
    return [...(missingIn(sql).length ? [`${other} lacks ${missingIn(sql).join(", ")}`] : []), ...(unknownIn(sql).length ? [`${other} names ${unknownIn(sql).join(", ")}`] : [])];
  });
  check(wrong.length === 0, `each other SQL file that builds the list of kinds again holds the kinds of ${e.id}, and no other (${older.length} files)`, wrong.join("; "));
}

for (const k of ASM_KINDS) {
  const got = {
    kind: others.otherKind(k.id)?.id,
    examOfKind: exam.examOfKind(k.id),
    otherExamOfKind: others.otherExamOfKind(k.id)?.id,
    isAlpKind: exam.isAlpKind(k.id),
    engineOf: exam.engineOf(k.id),
    shapeOf: exam.shapeOf(k.id),
    testKeyOf: exam.testKeyOf(k.id),
    isScoredKind: exam.isScoredKind(k.id),
    otherTest: others.otherTest(k.test)?.title,
    kindsOfTest: exam.kindsOfTest("asm", k.test),
  };
  const want = {
    kind: k.id,
    examOfKind: "asm",
    otherExamOfKind: "asm",
    isAlpKind: false,
    engineOf: "hall",
    shapeOf: k.shape,
    testKeyOf: k.test,
    isScoredKind: k.scored,
    otherTest: k.title,
    kindsOfTest: [{ id: k.id, title: k.title }],
  };
  check(same(got, want), `${k.id}: exam asm, hall screen, shape ${k.shape}, test ${k.test}, ${k.scored ? "marked" : "not marked"}`, same(got, want) ? "" : show(got));
}

check(
  same(exam.testsOf("asm"), ASM_KINDS.map((k, i) => ({ key: k.test, order: i + 1, title: k.title, hindi: ASM.tests[i].hindi, scored: k.scored }))),
  "testsOf(asm) gives the five tests in order",
);
check(same(exam.kindsOfTest("asm", 1), []) && same(exam.kindsOfTest("alp", 1), []) && same(exam.kindsOfTest("nonsense", 101), []), "kindsOfTest is empty for an ALP battery and for an exam nobody knows");

// The labels as the hall's screens print them, letter for letter.
const TABS = ["Test 1 Intelligence ...", "Test 2 Selective Att...", "Test 3 Spatial Scann...", "Test 4 Information O...", "Test 5 Personality T..."];
const GROUPS = [
  "Test 1 Intelligence Test बुद्धि परीक्षण",
  "Test 2 Selective Attention Test सेलेक्टिव अटेंशन टेस्ट",
  "Test 3 Spatial Scanning Test स्पेशियल स्कैनिंग परीक्षण",
  "Test 4 Information Ordering Test निर्देशों के अनुसार कार्य करने की योग्यता का परीक्षण",
  "Test 5 Personality Test व्यक्तित्व परीक्षण",
];
{
  const got = ASM.tests.map((t) => others.tabLabel(t));
  check(same(got, TABS), "the five tab labels equal the hall's", same(got, TABS) ? "" : show(got));
  const groups = ASM.tests.map((t) => others.groupLabel(t));
  check(same(groups, GROUPS), "the five group labels equal the hall's", same(groups, GROUPS) ? "" : show(groups));
  check(others.tabLabel({ key: 901, order: 1, title: "A", hindi: "B", scored: true }) === "Test 1 A B", "a label of 20 characters or fewer is not cut");
}

// ---------------------------------------------------------------------------
// 3. ALP is answered exactly as before.
// ---------------------------------------------------------------------------

// The 23 ALP kinds with battery and screen, as they stood when Station Master was added.
const ALP_TODAY = [
  ["house", 1, "figure"], ["fignum", 1, "figure"], ["railway", 1, "figure"], ["figfig", 1, "figure"], ["memory", 1, "figure"],
  ["vehicle", 1, "figure"], ["signal", 1, "figure"],
  ["watch", 2, "directions"], ["letter", 2, "directions"], ["number", 2, "directions"], ["letter2", 2, "directions"],
  ["brick", 3, "figure"], ["depth", 3, "figure"],
  ["yesno", 4, "figure"], ["find6", 4, "figure"], ["find9", 4, "figure"], ["observation", 4, "figure"],
  ["similarity", 5, "figure"], ["octagonal", 5, "figure"], ["similarity2", 5, "figure"], ["circle", 5, "figure"], ["figure", 5, "figure"], ["figure2", 5, "figure"],
];

// The four look-ups of lib/wt/categories.ts as they stood before the other
// exams came, kept here. When the real ones learn about the other exams, they
// must go on giving these answers for ALP's own ids and numbers.
const today = {
  hallPosition: (battery) => {
    const i = categories.HALL_ORDER.indexOf(battery);
    return i < 0 ? battery : i + 1;
  },
  testNameOf: (battery, fallback = "") => categories.BATTERIES.find((b) => b.id === battery)?.title ?? fallback,
  categoryTitle: (id) => categories.CATEGORIES.find((c) => c.id === id)?.title ?? "Watch Table Test",
  categoryKind: (id) => categories.CATEGORIES.find((c) => c.id === id)?.kind ?? "directions",
  // Not a function of that file: the words "battery ?? 2" that the lists and the results use for a kind's test.
  battery: (id) => categories.CATEGORIES.find((c) => c.id === id)?.battery ?? 2,
};

check(ALP_TODAY.length === 23 && new Set(ALP_TODAY.map((r) => r[0])).size === 23, "the list of ALP kinds kept in this script has 23 ids");
all("ALP's own table still holds each of its 23 kinds, on the same battery and screen", ALP_TODAY, ([id, battery, kind]) => {
  const row = categories.CATEGORIES.find((c) => c.id === id);
  return !row || row.battery !== battery || row.kind !== kind;
});
all("no ALP kind id holds an underscore", [...new Set([...ALP_TODAY.map((r) => r[0]), ...alpIds])], (id) => id.includes("_"));

// Every ALP kind, and the values that mean "a kind nobody knows".
const UNKNOWN = [null, undefined, "", "nonsense", "ASM_INTELLIGENCE", "Asm_Intelligence", "asm", "asm_", "asm_unknown", "asm_intelligence ", " asm_intelligence", "asm-intelligence", "101", "toString", "constructor", "__proto__", "hasOwnProperty"];
const ALP_AND_UNKNOWN = [...new Set([...ALP_TODAY.map((r) => r[0]), ...alpIds]), ...UNKNOWN];

all("otherKind knows no ALP kind and no unknown kind", ALP_AND_UNKNOWN, (id) => others.otherKind(id) !== undefined);
all("otherExamOfKind knows no ALP kind and no unknown kind", ALP_AND_UNKNOWN, (id) => others.otherExamOfKind(id) !== undefined);
all("examOfKind is alp for every ALP kind and every unknown kind", ALP_AND_UNKNOWN, (id) => exam.examOfKind(id) !== "alp");
all("isAlpKind is true for every ALP kind and every unknown kind", ALP_AND_UNKNOWN, (id) => exam.isAlpKind(id) !== true);
all("engineOf equals today's categoryKind for every ALP kind and every unknown kind", ALP_AND_UNKNOWN, (id) => exam.engineOf(id) !== today.categoryKind(id) || exam.engineOf(id) !== categories.categoryKind(id));
all("engineOf gives each of the 23 ALP kinds its own screen", ALP_TODAY, ([id, , kind]) => exam.engineOf(id) !== kind);
all("engineOf is directions for an unknown kind", UNKNOWN, (id) => exam.engineOf(id) !== "directions");
all("shapeOf is null for every ALP kind and every unknown kind", ALP_AND_UNKNOWN, (id) => exam.shapeOf(id) !== null);
all("testKeyOf equals today's battery ?? 2 for every ALP kind and every unknown kind", ALP_AND_UNKNOWN, (id) => exam.testKeyOf(id) !== today.battery(id));
all("testKeyOf gives each of the 23 ALP kinds its own battery", ALP_TODAY, ([id, battery]) => exam.testKeyOf(id) !== battery);
all("testKeyOf is 2 for an unknown kind", UNKNOWN, (id) => exam.testKeyOf(id) !== 2);
all("isScoredKind is true for every ALP kind and every unknown kind", ALP_AND_UNKNOWN, (id) => exam.isScoredKind(id) !== true);

// Metro (series "train-operator"): the five tests of the sample aptitude test the owner supplied.
// Test 1 is the map-memory test built as ALP's Railway Track Route Test; Tests 2 and 4 are picture
// questions with the choices 1 to 5; Test 3 is one with six figures lettered A to F.
const METRO_KINDS = [
  { id: "train-operator_memory", test: 301, shape: "memory", title: "Memory Test", hindi: "स्मृति परीक्षण", scored: true },
  { id: "train-operator_intelligence", test: 302, shape: "strip", title: "Intelligence Test", hindi: "बुद्धि परीक्षण", scored: true },
  { id: "train-operator_observation", test: 303, shape: "strip", title: "Power of Observation Test", hindi: "अवलोकन क्षमता परीक्षण", scored: true },
  { id: "train-operator_field", test: 304, shape: "strip", title: "Field Independence Test", hindi: "फील्ड इंडीपेंडेंस परीक्षण", scored: true },
  { id: "train-operator_personality", test: 305, shape: "statement", title: "Personality Test", hindi: "व्यक्तित्व परीक्षण", scored: false },
];
check(others.otherExam("train-operator") === METRO && METRO.id === "train-operator", "the exam train-operator (Metro) is in the catalogue");
check(same(METRO.kinds.map((k) => [k.id, k.test, k.shape, k.title, k.hindi]), METRO_KINDS.map((k) => [k.id, k.test, k.shape, k.title, k.hindi])), "train-operator has its five kinds, each on its test and in its shape");
check(same(METRO.tests.map((t) => [t.key, t.order, t.title, t.hindi, t.scored]), METRO_KINDS.map((k, i) => [k.test, i + 1, k.title, k.hindi, k.scored])), "train-operator has the tests 301 to 305 in the sample's order and under its names; only the Personality Test is not marked");
check(same(METRO.kinds.map((k) => k.strip ?? null), [null, null, { letters: true, choices: 6 }, null, null]), "only the Power of Observation Test has letters under its pictures: six of them, A to F");
check(same(METRO.mock, { cutOffT: 42, gapMin: 1, outOf30: false }), "a new Full Mock of train-operator starts with cut-off 42, a break of 1 minute and no marks out of 30");
check(
  existsSync(join(root, "supabase/series.sql")) && readFileSync(join(root, "supabase/series.sql"), "utf8").includes("('train-operator', 'Metro Train Operator & Station Controller'"),
  "the test series train-operator, which the exam is named after, is made by supabase/series.sql",
);
check(!/TCS|\biON\b|GMRC|DMRC|RRB/.test(JSON.stringify(METRO.banner)), "the banner of train-operator names no board, no metro company and no vendor");
for (const k of METRO_KINDS) {
  const got = { examOfKind: exam.examOfKind(k.id), isAlpKind: exam.isAlpKind(k.id), engineOf: exam.engineOf(k.id), shapeOf: exam.shapeOf(k.id), testKeyOf: exam.testKeyOf(k.id), isScoredKind: exam.isScoredKind(k.id) };
  const want = { examOfKind: "train-operator", isAlpKind: false, engineOf: "hall", shapeOf: k.shape, testKeyOf: k.test, isScoredKind: k.scored };
  check(same(got, want), `${k.id}: exam train-operator, hall screen, shape ${k.shape}, test ${k.test}, ${k.scored ? "marked" : "not marked"}`, same(got, want) ? "" : show(got));
}
check(METRO.banner.badge === "AS PER METRO EXAM PATTERN" && [ASM, SC].every((e) => e.banner.badge === undefined), "Metro's banner does not claim the railways' RDSO pattern; the two railway exams keep the banner they had");
check([ASM, SC].every((e) => e.kinds.every((k) => k.strip === undefined)), "no kind of Station Master or Section Controller has letters under its pictures: they are as they were");

// The clock of the Memory Test: what is on screen follows from the seconds gone by.
{
  const T = memoryClock.MEMORY_TIMES;
  const PART_ONE = { v: 1, t: "memory", group: 1, study: "https://pictures.example/memory-1.png" };
  check(same(T, { studyMin: 1, answerMin: 1, gapMin: 1 }), "the Memory Test starts with the sample's times: one minute a screen and a one-minute interval");
  check(same([1, 2, 3, 0].map((parts) => memoryClock.memoryMinutes(T, parts)), [2, 5, 8, 2]), "memoryMinutes: 2 minutes for one part, 5 for two, 8 for three; a paper with no part yet counts as one");
  check(memoryClock.memoryMinutes({ studyMin: 2, answerMin: 2, gapMin: 0 }, 2) === 8, "memoryMinutes: no interval between the parts adds nothing");
  const at = (sec, parts = 2, total = 300, times = T) => memoryClock.memoryAt(times, parts, total, sec);
  const walk = [0, 59, 60, 119, 120, 179, 180, 239, 240, 299, 300].map((sec) => at(sec));
  check(
    same(walk, [
      { phase: "study", part: 0, leftSec: 60 },
      { phase: "study", part: 0, leftSec: 1 },
      { phase: "answer", part: 0, leftSec: 60 },
      { phase: "answer", part: 0, leftSec: 1 },
      { phase: "gap", part: 0, leftSec: 60 },
      { phase: "gap", part: 0, leftSec: 1 },
      { phase: "study", part: 1, leftSec: 60 },
      { phase: "study", part: 1, leftSec: 1 },
      { phase: "answer", part: 1, leftSec: 60 },
      { phase: "answer", part: 1, leftSec: 1 },
      { phase: "answer", part: 1, leftSec: 0 },
    ]),
    "memoryAt walks the sample's five minutes: memory, test, interval, memory, test, each for one minute",
    show(walk),
  );
  check(same(at(130, 2, 240, { studyMin: 1, answerMin: 1, gapMin: 0 }), { phase: "study", part: 1, leftSec: 50 }), "memoryAt: with no interval the next Memory Screen follows the Test Screen at once");
  check(same(at(130, 1, 180), { phase: "answer", part: 0, leftSec: 50 }), "memoryAt: the last Test Screen stays open until the paper's own clock ends, should that be longer");
  check(same(at(-5), { phase: "study", part: 0, leftSec: 60 }) && same(at(9999), { phase: "answer", part: 1, leftSec: 0 }), "memoryAt: a time before the start is the first screen, a time after the end the last");
  check(same([at(0), at(60), at(120), at(180), at(240)].map(memoryClock.memoryPartsShown), [0, 1, 1, 1, 2]), "memoryPartsShown: the questions of a part count as shown from the moment its Test Screen opens");
  check(same(memoryClock.memoryTimes({ memory: { studyMin: 2, answerMin: 3, gapMin: 0 } }), { studyMin: 2, answerMin: 3, gapMin: 0 }) && same(memoryClock.memoryTimes({}), T) && same(memoryClock.memoryTimes(null), T), "memoryTimes: a paper's own times where they are set, the sample's otherwise");
  all("memoryTimes: times that are no whole minutes a screen may have fall back to the sample's", [{ studyMin: 0, answerMin: 1, gapMin: 1 }, { studyMin: 1, answerMin: 1.5, gapMin: 1 }, { studyMin: 1, answerMin: 1, gapMin: -1 }, { studyMin: "1", answerMin: 1, gapMin: 1 }, { studyMin: 1, answerMin: 1 }, { studyMin: 31, answerMin: 1, gapMin: 1 }, [], "x"], (bad) => !same(memoryClock.memoryTimes({ memory: bad }), T));
  check(same(hall.kindSettingsOf({ memory: { studyMin: 2, answerMin: 2, gapMin: 1, extra: 9 }, practice: { skipInstructions: true } }), { practice: { skipInstructions: true }, memory: { studyMin: 2, answerMin: 2, gapMin: 1 } }), "kindSettingsOf lets a Memory paper's three times through, and nothing else stored with them");
  check(same(hall.kindSettingsOf({ memory: { studyMin: 0, answerMin: 2, gapMin: 1 } }), {}), "kindSettingsOf leaves out times that are not sound");
  check(hallTypes.groupOf(PART_ONE) === 1 && hallTypes.groupOf({ ...PART_ONE, group: 3 }) === 3, "groupOf gives a question of the Memory Test its part");
  const made = (groups) => ({ category: "train-operator_memory", timeLimitMin: 5, kindSettings: {}, questions: groups.map((group, i) => ({ id: `q${i}`, stimulus: { ...PART_ONE, group } })) });
  check(same(hall.instructionCounts(made([1, 1, 1, 2, 2, 2])), { questions: 6, minutes: 5, maps: 2, perMap: 3, studyMin: 1, answerMin: 1, gapMin: 1 }), "instructionCounts: the parts of a Memory paper are counted as its maps, and its three times are named", show(hall.instructionCounts(made([1, 1, 1, 2, 2, 2]))));
  check(hall.fillInstruction("{maps} parts, {studyMin} + {answerMin}, interval {gapMin}", hall.instructionCounts(made([1, 2]))) === "2 parts, 1 + 1, interval 1", "fillInstruction fills the three times of a Memory paper");
  check(hall.fillInstruction("{studyMin}", { questions: 1, minutes: 1, maps: 0, perMap: null }) === "{studyMin}", "fillInstruction leaves a time of the Memory Test as the mark on any other paper");
}

// Numbers: 101 to 105 are Station Master's, 201 to 205 Section Controller's, 301 to 305 Metro's, and nothing else is anybody's.
const taken = (n) => (n >= 101 && n <= 105) || (n >= 201 && n <= 205) || (n >= 301 && n <= 305);
const OTHER_NUMBERS = [...range(-1, 1000).filter((n) => !taken(n)), null, undefined, Number.NaN, 101.5, "101", "1"];
all("otherTest knows no number but 101 to 105, 201 to 205 and 301 to 305", OTHER_NUMBERS, (n) => others.otherTest(n) !== undefined);
check(same(range(301, 305).map((n) => others.otherTest(n)?.order), [1, 2, 3, 4, 5]), "otherTest gives 301 to 305 their places 1 to 5");
check(same(range(201, 205).map((n) => others.otherTest(n)?.order), [1, 2, 3, 4, 5]), "otherTest gives 201 to 205 their places 1 to 5");
check(same(range(101, 105).map((n) => others.otherTest(n)?.order), [1, 2, 3, 4, 5]), "otherTest gives 101 to 105 their places 1 to 5");
all("otherExam knows no exam but asm, section-controller and train-operator", ["alp", "", null, undefined, "ASM", "nonsense", "asm ", "section_controller", "Section-Controller", "sc", "metro", "train_operator", "Train-Operator"], (id) => others.otherExam(id) !== undefined);

{
  const batteries = categories.HALL_ORDER.flatMap((id, i) => {
    const b = categories.BATTERIES.find((x) => x.id === id);
    return b ? [{ key: b.id, order: i + 1, title: b.title, hindi: b.hindi, scored: true }] : [];
  });
  check(same(batteries.map((b) => b.key), [1, 2, 3, 4, 5]), "ALP's tests are still the batteries 1 to 5 in the hall's order");
  all("testsOf gives ALP's five batteries for alp and for an exam nobody knows", ["alp", null, undefined, "", "nonsense", "ASM"], (id) => !same(exam.testsOf(id), batteries));
}

// The four look-ups of lib/wt/categories.ts against the copy kept above.
all("categoryTitle answers as today for every ALP kind and every unknown kind", ALP_AND_UNKNOWN, (id) => categories.categoryTitle(id) !== today.categoryTitle(id));
all("categoryKind answers as today for every ALP kind and every unknown kind", ALP_AND_UNKNOWN, (id) => categories.categoryKind(id) !== today.categoryKind(id));
all("hallPosition answers as today for every number but those of the other exams", range(-1, 1000).filter((n) => !taken(n)), (n) => categories.hallPosition(n) !== today.hallPosition(n));
all(
  "testNameOf answers as today for every number but those of the other exams, with and without a fallback",
  [...range(-1, 1000).filter((n) => !taken(n)), null, undefined],
  (n) => categories.testNameOf(n) !== today.testNameOf(n) || categories.testNameOf(n, "Other") !== today.testNameOf(n, "Other"),
);

// ---------------------------------------------------------------------------
// 4. Table 2 of the Information Ordering Test (lib/hall/figures.ts).
// ---------------------------------------------------------------------------

{
  // The rule the printed Table 2 follows.
  const rule = range(1, 12).map((n) => ({
    n,
    form: ["square", "circle", "triangle"][Math.floor((n - 1) / 4)],
    size: (n - 1) % 2 === 1 ? "big" : "small",
    fill: (n - 1) % 4 >= 2 ? "filled" : "empty",
  }));
  check(figures.FIGURE_COUNT === 12 && figures.FIGURES.length === 12, "Table 2 has twelve figures");
  check(same(figures.FIGURES, rule), "Table 2: squares 1 to 4, circles 5 to 8, triangles 9 to 12; small empty, big empty, small filled, big filled");
  all("figureOf gives each of 1 to 12 its own figure", range(1, 12), (n) => figures.figureOf(n) !== figures.FIGURES[n - 1] || figures.figureOf(n)?.n !== n);
  all(
    "a figure's number follows from its form, fill and size",
    range(1, 12),
    (n) => {
      const f = figures.figureOf(n);
      return !f || 4 * ["square", "circle", "triangle"].indexOf(f.form) + 2 * (f.fill === "filled" ? 1 : 0) + (f.size === "big" ? 1 : 0) + 1 !== n;
    },
  );
  const words = (n) => {
    const f = figures.figureOf(n);
    return f ? `${f.size} ${f.fill} ${f.form}` : "no figure";
  };
  check(
    words(6) === "big empty circle" && words(3) === "small filled square" && words(4) === "big filled square" && words(8) === "big filled circle",
    "the figures of the two official examples: 6 and 4 at the start, 3 and 8 as the results",
  );
  all("figureOf is null outside 1 to 12", [0, 13, -1, 1.5, Number.NaN, "3", null, undefined], (n) => figures.figureOf(n) !== null);
  all("isFigureNumber is true for 1 to 12 only", [...range(-2, 15), 1.5, "3", null, undefined, Number.NaN], (n) => figures.isFigureNumber(n) !== (Number.isInteger(n) && n >= 1 && n <= 12));
}

// ---------------------------------------------------------------------------
// 5. isStimulus: one good and several bad values of each of the five shapes.
// ---------------------------------------------------------------------------

// The good ones are what the upload forms store for questions of the official sample.
const GOOD = {
  strip: { v: 1, t: "strip" },
  digits: { v: 1, t: "digits", digits: "26142654262432642641426326426324262142624524212624", cells: [25, 37, 19, 23, 28] },
  route: { v: 1, t: "route", group: 1, from: "E", to: "R" },
  ordering: { v: 1, t: "ordering", figure: 6, marks: "XXX-XXXX-X-X", row: [8, 6, 2, 7, 3] },
  statement: { v: 1, t: "statement", en: ["Yes", "Sometimes", "No"], hi: ["हाँ", "कभी-कभी", "नहीं"] },
  dots: { v: 1, t: "dots", group: 1, size: 5 },
  yesno: { v: 1, t: "yesno" },
  memory: { v: 1, t: "memory", group: 1, study: "https://pictures.example/memory-1.png" },
};
const GRID = {
  cols: 8,
  rows: 7,
  barriers: [{ on: "h", row: 0, col: 1, at: 0.5 }, { on: "v", col: 2, row: 3 }, { on: "x", col: 4, row: 4 }],
  houses: [{ n: 1, col: 0, row: 0, corner: "TL" }, { n: 2, col: 6, row: 5, corner: "BR" }],
};
const without = (value, key) => {
  const copy = { ...value };
  delete copy[key];
  return copy;
};
const BAD = {
  strip: [{ v: 1, t: "Strip" }, { v: 1, t: "strip " }, { v: true, t: "strip" }],
  digits: [
    without(GOOD.digits, "digits"),
    { ...GOOD.digits, digits: 261426 },
    { ...GOOD.digits, digits: "2614a6" },
    { ...GOOD.digits, digits: "2614 2654" },
    { ...GOOD.digits, digits: "" },
    without(GOOD.digits, "cells"),
    { ...GOOD.digits, cells: "25 37 19 23 28" },
    { ...GOOD.digits, cells: [25, 37, 19, 23] },
    { ...GOOD.digits, cells: [25, 37, 19, 23, 28, 30] },
    { ...GOOD.digits, cells: ["25", 37, 19, 23, 28] },
    { ...GOOD.digits, cells: [25, 37, null, 23, 28] },
  ],
  route: [
    without(GOOD.route, "group"),
    { ...GOOD.route, group: 0 },
    { ...GOOD.route, group: 1.5 },
    { ...GOOD.route, group: "1" },
    without(GOOD.route, "from"),
    { ...GOOD.route, from: "" },
    { ...GOOD.route, to: " " },
    { ...GOOD.route, to: 5 },
    { ...GOOD.route, grid: null },
    { ...GOOD.route, grid: {} },
    { ...GOOD.route, grid: { ...GRID, cols: 0 } },
    { ...GOOD.route, grid: { ...GRID, barriers: [{ on: "d", row: 0, col: 0 }] } },
    { ...GOOD.route, grid: { ...GRID, barriers: [{ on: "h", row: 0, col: 0, at: "half" }] } },
    { ...GOOD.route, grid: { ...GRID, houses: [{ n: 1, col: 0, row: 0, corner: "XX" }] } },
    { ...GOOD.route, grid: { ...GRID, houses: "none" } },
    { ...GOOD.route, confirmed: "yes" },
  ],
  ordering: [
    without(GOOD.ordering, "figure"),
    { ...GOOD.ordering, figure: 0 },
    { ...GOOD.ordering, figure: 13 },
    { ...GOOD.ordering, figure: 6.5 },
    { ...GOOD.ordering, figure: "6" },
    without(GOOD.ordering, "marks"),
    { ...GOOD.ordering, marks: "XXX-XXXX-X-" },
    { ...GOOD.ordering, marks: "XXX-XXXX-X-XX" },
    { ...GOOD.ordering, marks: "xxx-xxxx-x-x" },
    { ...GOOD.ordering, marks: "XXX -XX XX- X-X" },
    { ...GOOD.ordering, marks: "XXX_XXXX_X_X" },
    { ...GOOD.ordering, marks: 111011110101 },
    without(GOOD.ordering, "row"),
    { ...GOOD.ordering, row: [8, 6, 2, 7] },
    { ...GOOD.ordering, row: [8, 6, 2, 7, 3, 1] },
    { ...GOOD.ordering, row: [8, 6, 2, 7, 13] },
    { ...GOOD.ordering, row: [0, 6, 2, 7, 3] },
    { ...GOOD.ordering, row: ["8", 6, 2, 7, 3] },
    { ...GOOD.ordering, row: "8 6 2 7 3" },
  ],
  statement: [
    without(GOOD.statement, "en"),
    { ...GOOD.statement, en: ["Yes", "No"] },
    { ...GOOD.statement, en: ["Yes", "Sometimes", "No", "Never"] },
    { ...GOOD.statement, en: ["Yes", 2, "No"] },
    without(GOOD.statement, "hi"),
    { ...GOOD.statement, hi: "हाँ | कभी-कभी | नहीं" },
    { ...GOOD.statement, hi: ["हाँ", null, "नहीं"] },
  ],
  dots: [
    without(GOOD.dots, "group"),
    { ...GOOD.dots, group: 0 },
    { ...GOOD.dots, group: 1.5 },
    { ...GOOD.dots, group: "1" },
    without(GOOD.dots, "size"),
    { ...GOOD.dots, size: "5" },
    { ...GOOD.dots, size: 5.5 },
  ],
  // A statement answered Y or N holds nothing beside its shape: its words are the question's prompt.
  yesno: [],
  memory: [
    without(GOOD.memory, "group"),
    { ...GOOD.memory, group: 0 },
    { ...GOOD.memory, group: 1.5 },
    { ...GOOD.memory, group: "1" },
    without(GOOD.memory, "study"),
    { ...GOOD.memory, study: 7 },
    { ...GOOD.memory, study: null },
  ],
};

for (const shape of SHAPES) {
  const good = GOOD[shape];
  check(hall.isStimulus(good, shape) === true, `isStimulus (${shape}) accepts a stimulus as the upload form stores it`);
  // What no shape may take for its own: nothing at all, a bare value, a list, the wrong version, another shape's stimulus.
  const never = [
    null,
    undefined,
    shape,
    7,
    true,
    [],
    [good],
    {},
    JSON.stringify(good),
    without(good, "v"),
    without(good, "t"),
    { ...good, v: 2 },
    { ...good, v: "1" },
    { ...good, t: "other" },
    ...SHAPES.filter((s) => s !== shape).map((s) => GOOD[s]),
  ];
  all(`isStimulus (${shape}) refuses what is no stimulus of that shape at all`, never, (value) => hall.isStimulus(value, shape) !== false);
  all(`isStimulus (${shape}) refuses a stimulus with a missing or wrong field`, BAD[shape], (value) => hall.isStimulus(value, shape) !== false);
}
check(hall.isStimulus({ ...GOOD.route, group: 2, grid: GRID, confirmed: true }, "route") === true, "isStimulus accepts a route with a drawn map and an answer set by hand");
check(hall.isStimulus({ ...GOOD.strip, note: "kept" }, "strip") === true, "isStimulus does not mind a field it does not know");
check(hall.isStimulus(GOOD.strip, "picture") !== true, "isStimulus refuses a shape nobody knows");

// ---------------------------------------------------------------------------
// 6. kind_settings and asHallPaper.
// ---------------------------------------------------------------------------

const OFFICIAL = { A: [1, -2, 3], B: [2, -3, -1], C: [2, -1, 3], D: [-3, -2, 1] };
check(same(hallTypes.OFFICIAL_TABLE1, OFFICIAL), "the official Table 1 is A +1 -2 +3, B +2 -3 -1, C +2 -1 +3, D -3 -2 +1");
check(hallTypes.REACHED_KEY === "_reached", "the reserved entry of the answer sheet is _reached");

check(hall.isTable1(OFFICIAL) === true, "isTable1 accepts the official table");
all(
  "isTable1 refuses a table with a box missing, a level missing or a value that is not a whole number",
  [null, undefined, [], "table", {}, without(OFFICIAL, "D"), { ...OFFICIAL, A: [1, -2] }, { ...OFFICIAL, B: [2, -3, -1, 0] }, { ...OFFICIAL, C: ["2", -1, 3] }, { ...OFFICIAL, D: [-3, -2, 1.5] }, { ...OFFICIAL, A: "1 -2 3" }],
  (value) => hall.isTable1(value) !== false,
);

all("kindSettingsOf gives empty settings for what is not an object", [null, undefined, "x", 5, [], [OFFICIAL]], (value) => !same(hall.kindSettingsOf(value), {}));
{
  const stored = { table1: OFFICIAL, practice: { skipInstructions: true, submitEarly: false, other: 1 }, secret: "no" };
  const before = show(stored);
  const got = hall.kindSettingsOf(stored);
  const kept = same(got, { table1: OFFICIAL, practice: { skipInstructions: true, submitEarly: false } });
  check(kept, "kindSettingsOf keeps Table 1 and the two practice switches, and nothing it does not know", kept ? "" : show(got));
  if (got.table1) got.table1.A[0] = 99;
  check(show(stored) === before, "kindSettingsOf hands out a copy: changing it does not change what was stored");
  check(same(hall.kindSettingsOf({ table1: { ...OFFICIAL, A: [1, -2] } }), {}), "kindSettingsOf leaves out a Table 1 that is not whole");
  check(same(hall.kindSettingsOf({ practice: { skipInstructions: "yes", submitEarly: true } }), { practice: { submitEarly: true } }), "kindSettingsOf leaves out a switch that is not yes or no");
}

/** A paper as the loaders hand it to a screen, with one question per stimulus given. */
const paperOf = (category, stimuli, more = {}) => ({
  id: "sample",
  category,
  title: "Sample",
  displayName: "Sample 1",
  timeLimitMin: 2,
  instructionTimeLimitMin: 2,
  instructions: [],
  example: { table: { label: "Example", cells: [] }, text: [] },
  tables: [{ label: "No. 1", cells: [] }],
  questions: stimuli.map((stimulus, i) => ({
    id: `q${i + 1}`,
    tableIndex: 0,
    prompt: { en: "", hi: "" },
    options: [1, 2, 3, 4, 5],
    answer: -1,
    working: { en: "", hi: "" },
    ...(stimulus === undefined ? {} : { stimulus }),
  })),
  ...more,
});

for (const k of ASM_KINDS) {
  const paper = paperOf(k.id, [GOOD[k.shape], GOOD[k.shape]]);
  const before = show(paper);
  const got = hall.asHallPaper(paper);
  const ok =
    got !== null &&
    got.questions.length === 2 &&
    got.questions.every((q, i) => q.id === `q${i + 1}` && same(q.stimulus, GOOD[k.shape]) && same(q.options, [1, 2, 3, 4, 5])) &&
    same(got.kindSettings, {}) &&
    got.displayName === "Sample 1" &&
    got.timeLimitMin === 2;
  check(ok, `asHallPaper gives the ${k.shape} paper with its questions and empty settings`);
  check(show(paper) === before, `asHallPaper leaves the ${k.shape} paper it was given as it was`);
}

check(hall.asHallPaper(paperOf("asm_attention", [GOOD.digits, { ...GOOD.digits, cells: [25, 37] }])) === null, "asHallPaper answers null for a paper with a broken stimulus");
check(hall.asHallPaper(paperOf("asm_attention", [GOOD.digits, undefined])) === null, "asHallPaper answers null when a question has no stimulus");
check(hall.asHallPaper(paperOf("asm_attention", [GOOD.digits, null])) === null, "asHallPaper answers null when a question's stimulus is empty");
check(hall.asHallPaper(paperOf("asm_attention", [GOOD.digits, GOOD.strip])) === null, "asHallPaper answers null when a question carries another shape's stimulus");
all(
  "asHallPaper answers null for a paper whose kind is not a hall kind",
  ["watch", "figure", "nonsense", "", null, undefined, "ASM_ATTENTION"],
  (category) => hall.asHallPaper(paperOf(category, [GOOD.digits])) !== null,
);
{
  const empty = hall.asHallPaper(paperOf("asm_spatial", []));
  check(empty !== null && empty.questions.length === 0, "asHallPaper gives a paper with no questions yet as an empty hall paper");

  const settings = { table1: { A: [1, 1, 1], B: [2, 2, 2], C: [-3, -3, -3], D: [0, 0, 0] }, practice: { skipInstructions: true, submitEarly: true } };
  const ordering = hall.asHallPaper(paperOf("asm_ordering", [GOOD.ordering], { kindSettings: settings }));
  check(ordering !== null && same(ordering.kindSettings, settings), "asHallPaper hands on the paper's own Table 1 and practice switches");

  const noTable = hall.asHallPaper(paperOf("asm_ordering", [GOOD.ordering], { kindSettings: { practice: {} } }));
  check(noTable !== null && noTable.kindSettings.table1 === undefined, "asHallPaper shows an ordering paper that has no Table 1 of its own, with none set");

  const brokenTable = { kindSettings: { table1: { ...OFFICIAL, D: [-3, -2] } } };
  check(hall.asHallPaper(paperOf("asm_ordering", [GOOD.ordering], brokenTable)) === null, "asHallPaper answers null for an ordering paper whose stored Table 1 is broken");
  const other = hall.asHallPaper(paperOf("asm_attention", [GOOD.digits], brokenTable));
  check(other !== null && other.kindSettings.table1 === undefined, "a broken Table 1 on a paper of another test is left out and the paper is shown");
}

// ---------------------------------------------------------------------------
// 7. The numbers inside an instruction text.
// ---------------------------------------------------------------------------

{
  const digitsPaper = paperOf("asm_attention", [GOOD.digits, GOOD.digits, GOOD.digits], { timeLimitMin: 1 });
  check(same(hall.instructionCounts(digitsPaper), { questions: 3, minutes: 1, maps: 0, perMap: null }), "instructionCounts: three questions, one minute, and no maps on a paper that is not of routes");

  const route = (group) => ({ ...GOOD.route, group });
  const counts = (groups, timeLimitMin = 2) => hall.instructionCounts(paperOf("asm_spatial", groups.map(route), { timeLimitMin }));
  check(same(counts([1, 1, 2, 2]), { questions: 4, minutes: 2, maps: 2, perMap: 2 }), "instructionCounts: two maps of two routes each");
  check(same(counts([1, 2, 1, 2, 3, 3], 5), { questions: 6, minutes: 5, maps: 3, perMap: 2 }), "instructionCounts: the maps are counted by their number, whatever the order of the rows");
  check(same(counts([1, 1, 2]), { questions: 3, minutes: 2, maps: 2, perMap: null }), "instructionCounts: maps of different sizes have no shared size");
  check(same(counts([4, 4, 4]), { questions: 3, minutes: 2, maps: 1, perMap: 3 }), "instructionCounts: one map of three routes");
  check(same(counts([]), { questions: 0, minutes: 2, maps: 0, perMap: null }), "instructionCounts: a paper with no questions yet");
  check(
    same(hall.instructionCounts({ timeLimitMin: 2, questions: [{ stimulus: route(1) }, { stimulus: { ...route(2), group: "2" } }, {}] }), { questions: 3, minutes: 2, maps: 1, perMap: 1 }),
    "instructionCounts: a row without a good route stimulus is a question but belongs to no map",
  );

  const filled = { questions: 12, minutes: 2, maps: 3, perMap: 4 };
  const uneven = { questions: 7, minutes: 3, maps: 2, perMap: null };
  check(
    hall.fillInstruction("There are {questions} questions in this test. The time limit for the test is {minutes} minutes.", filled) === "There are 12 questions in this test. The time limit for the test is 2 minutes.",
    "fillInstruction fills {questions} and {minutes}",
  );
  check(hall.fillInstruction("इस परीक्षण में {questions} प्रश्न हैं।", filled) === "इस परीक्षण में 12 प्रश्न हैं।", "fillInstruction fills a mark inside a Hindi sentence");
  check(hall.fillInstruction("{maps} maps, {perMap} routes on each, {questions} in all.", filled) === "3 maps, 4 routes on each, 12 in all.", "fillInstruction fills {maps} and {perMap}");
  check(hall.fillInstruction("{questions} and again {questions}{minutes}", filled) === "12 and again 122", "fillInstruction fills a mark every time it stands in the text");
  check(hall.fillInstruction("{perMap} routes on each of the {maps} maps", uneven) === "{perMap} routes on each of the 2 maps", "fillInstruction leaves {perMap} as the mark when the maps differ");
  {
    const text = "{name} {Questions} {QUESTIONS} { questions } {question} {} {permap} {questions {minutes";
    check(hall.fillInstruction(text, filled) === text, "fillInstruction leaves any other text in braces alone");
  }
  check(hall.fillInstruction("Click on [(i) Group Instructions] {questions}", filled) === "Click on [(i) Group Instructions] 12", "fillInstruction touches nothing but its marks");
  check(hall.fillInstruction("", filled) === "" && hall.fillInstruction("No marks here.", uneven) === "No marks here.", "fillInstruction gives a text without marks back as it is");
  check(hall.fillInstruction("{maps} maps", { questions: 2, minutes: 1, maps: 0, perMap: null }) === "0 maps", "fillInstruction writes a zero as 0");
  check(
    hall.fillInstruction("{questions} questions, {maps} maps, {minutes} minutes", hall.instructionCounts(paperOf("asm_spatial", [1, 1, 2, 2].map(route), { timeLimitMin: 2 }))) === "4 questions, 2 maps, 2 minutes",
    "fillInstruction and instructionCounts together fill a text from a paper",
  );
}

console.log(failed === 0 ? `\nALL GOOD (${passed} checks)` : `\n${failed} FAILED (${passed} passed)`);
process.exit(failed === 0 ? 0 : 1);
