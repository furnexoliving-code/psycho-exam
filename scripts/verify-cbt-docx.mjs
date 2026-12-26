/**
 * Checks the reading of a Word file of questions (lib/cbt/docx.ts): the
 * table as rows of cells, the picture of a row and how Word crops it, text
 * set above or below the line, and the template the panel hands out.
 *
 * A mistake here would put a picture on the wrong question, or show a
 * student the part of a picture that was cropped away in Word.
 *
 *   node scripts/verify-cbt-docx.mjs
 */
import { execSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const out = mkdtempSync(join(tmpdir(), "ts-"));
// The compiled copies are thrown away however the script ends.
process.on("exit", () => rmSync(out, { recursive: true, force: true }));
execSync(`npx tsc lib/cbt/docx.ts lib/cbt/import.ts --outDir "${out}" --rootDir . --module commonjs --target ES2022 --lib ES2022,DOM --strict --skipLibCheck`, { cwd: root, stdio: "inherit" });

const require = createRequire(import.meta.url);
const docx = require(join(out, "lib/cbt/docx.js"));
const sheet = require(join(out, "lib/cbt/import.js"));

let checks = 0;
let failures = 0;
function check(name, got, want) {
  checks += 1;
  const g = JSON.stringify(got);
  const w = JSON.stringify(want);
  if (g === w) return;
  failures += 1;
  console.error(`FAIL ${name}\n  got  ${g}\n  want ${w}`);
}

// ---------------------------------------------------------------------------
// The XML of a document, written as Word writes it
// ---------------------------------------------------------------------------

const run = (text, how = "") => `<w:r><w:rPr>${how}</w:rPr><w:t xml:space="preserve">${text}</w:t></w:r>`;
const para = (...runs) => `<w:p>${runs.join("")}</w:p>`;
const cell = (...paragraphs) => `<w:tc><w:tcPr><w:tcW w:w="100" w:type="dxa"/></w:tcPr>${paragraphs.join("") || "<w:p/>"}</w:tc>`;
const row = (...cells) => `<w:tr>${cells.join("")}</w:tr>`;
const table = (...rows) => `<w:tbl><w:tblPr/>${rows.join("")}</w:tbl>`;
const picture = (id, crop = "") => `<w:r><w:drawing><wp:inline><a:graphic><a:graphicData><pic:pic><pic:blipFill><a:blip r:embed="${id}"/>${crop}<a:stretch/></pic:blipFill></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>`;
const body = (...parts) => `<?xml version="1.0" encoding="UTF-8"?><w:document><w:body>${parts.join("")}<w:sectPr/></w:body></w:document>`;
const UP = `<w:vertAlign w:val="superscript"/>`;
const DOWN = `<w:vertAlign w:val="subscript"/>`;

{
  const read = docx.readDocumentXml(
    body(
      para(run("A title above the table")),
      table(
        row(cell(para(run("question"))), cell(para(run("a"))), cell(para(run("image")))),
        row(
          cell(para(run("x"), run("2", UP), run(" + H"), run("2", DOWN), run("O and y"), run("10", UP)), para(run("second line"))),
          cell(para(run("5 &lt; 6 &amp; 7 &#8377;"))),
          cell(para(picture("rId7", `<a:srcRect l="10000" r="50000"/>`))),
        ),
      ),
    ),
  );
  check("one table", read.tables, 1);
  check("two rows", read.rows.length, 2);
  check("headings", read.rows[0].map((c) => c.text), ["question", "a", "image"]);
  check("raised and lowered text, and a second line", read.rows[1][0].text, "x^2 + H_2O and y^{10}\nsecond line");
  check("entities", read.rows[1][1].text, "5 < 6 & 7 ₹");
  check("the picture and its crop", read.rows[1][2].pictures, [{ id: "rId7", crop: { left: 0.1, top: 0, right: 0.5, bottom: 0 } }]);
  check("no picture outside the table", read.loosePictures, 0);
}

{
  // A cell merged over two columns, a table inside a cell, a line break, a tab, text taken out in tracked changes, and the older copy of a drawing.
  const read = docx.readDocumentXml(
    body(
      para(picture("rId1")),
      table(
        row(cell(para(run("a"))), cell(para(run("b"))), cell(para(run("c")))),
        row(
          `<w:tc><w:tcPr><w:gridSpan w:val="2"/></w:tcPr>${para(run("wide"))}</w:tc>`,
          cell(para(run("before")), table(row(cell(para(run("inner"))))), para(`<w:r><w:t>one</w:t><w:br/><w:t>two</w:t><w:tab/><w:t>three</w:t></w:r>`)),
        ),
        row(
          cell(para(run("kept"), `<w:del><w:r><w:delText>gone</w:delText></w:r></w:del>`, `<w:moveFrom><w:r><w:t>moved away</w:t></w:r></w:moveFrom>`)),
          cell(para(`<mc:AlternateContent><mc:Choice>${picture("rId2")}</mc:Choice><mc:Fallback><w:pict><v:imagedata r:id="rId3"/></w:pict></mc:Fallback></mc:AlternateContent>`)),
          cell(para(`<w:r><w:pict><v:shape><v:imagedata r:id="rId4" croptop="6554f" cropright="0.25"/></v:shape></w:pict></w:r>`)),
        ),
        row(cell(para(`<m:oMath><m:r><m:t>x=1</m:t></m:r></m:oMath>`)), cell(para(`<w:r><w:pict><v:textbox><w:txbxContent>${para(run("boxed"))}</w:txbxContent></v:textbox></w:pict></w:r>`)), cell()),
        row(cell(para(run("ty dk lw=", `<w:rFonts w:ascii="Kruti Dev 010" w:hAnsi="Kruti Dev 010"/>`))), cell(para(run("plain", `<w:rFonts w:ascii="Mangal"/>`))), cell()),
      ),
    ),
  );
  check("a merged cell fills its columns", read.rows[1].map((c) => c.text), ["wide", "", "before\ninner\none\ntwo three"]);
  check("text taken out is not read", read.rows[2][0].text, "kept");
  check("the older copy of a drawing is passed over", read.rows[2][1].pictures, [{ id: "rId2", crop: null }]);
  check("an older picture and its crop", read.rows[2][2].pictures, [{ id: "rId4", crop: { left: 0, top: 6554 / 65536, right: 0.25, bottom: 0 } }]);
  check("an equation is seen", [read.rows[3][0].equation, read.rows[3][1].equation], [true, false]);
  check("a text box is seen", [read.rows[3][0].textBox, read.rows[3][1].textBox], [false, true]);
  check("an old Hindi font is named", [read.rows[4][0].oldFont, read.rows[4][1].oldFont], ["Kruti Dev 010", ""]);
  check("a picture outside the table is counted", read.loosePictures, 1);
}

{
  const links = docx.readRelationships(
    `<Relationships><Relationship Id="rId7" Type="x/image" Target="media/image1.png"/><Relationship Id="rId8" Type="x/image" Target="/word/media/image2.jpeg"/>` +
      `<Relationship Id="rId9" Type="x/image" Target="https://example.com/a.png" TargetMode="External"/><Relationship Id="rId10" Type="x/image" Target="../media/image3.png"/></Relationships>`,
  );
  check("relationships", [...links], [["rId7", "word/media/image1.png"], ["rId8", "word/media/image2.jpeg"], ["rId10", "media/image3.png"]]);
}

// ---------------------------------------------------------------------------
// The text handed to the sheet's check
// ---------------------------------------------------------------------------

{
  const rows = [
    ["question", "a", "b", "c", "d", "answer"],
    ['A comma, a "quote" and\ntwo lines', "1, 2", "3", "4", "5", "(D)"],
    ["", "", "", "", "", ""],
    ["x^2 = 49", "5", "6", "7", "8", "c"],
  ];
  const checked = sheet.parseImport(docx.sheetText(rows), []);
  check("the sheet's check reads the rows", checked.errors, []);
  check("two questions, the empty row passed over", checked.rows.map((q) => [q.qEn, q.optionsEn[0], q.answer]), [['A comma, a "quote" and\ntwo lines', "1, 2", 3], ["x^2 = 49", "5", 2]]);
  const wrong = sheet.parseImport(docx.sheetText([rows[0], rows[1], rows[2], ["no answer", "1", "2", "3", "4", ""]]), []);
  check("a mistake names the table's own row", wrong.errors, ["Row 4: the answer is empty (type A, B, C or D)"]);
}

// ---------------------------------------------------------------------------
// The template, made and read back
// ---------------------------------------------------------------------------

const SECTIONS = [
  { key: "maths", en: "Mathematics", hi: "गणित" },
  { key: "science", en: "General Science", hi: "सामान्य विज्ञान" },
];

for (const withTopic of [true, false]) {
  const rows = sheet.templateRows(SECTIONS, withTopic);
  check(`template rows (topic ${withTopic}): headings`, rows[0], sheet.IMPORT_COLUMNS.filter((column) => withTopic || column !== "topic"));
  const bytes = docx.makeDocx(rows, ["Questions for the portal", "1. One question on each row."], rows[0].map(() => 1));
  check(`template (topic ${withTopic}): a zip`, [bytes[0], bytes[1]], [0x50, 0x4b]);
  const read = await docx.readWordSheet(bytes);
  check(`template (topic ${withTopic}): nothing wrong with it`, [read.problems, read.notes], [[], []]);
  check(`template (topic ${withTopic}): read back as written`, read.rows, rows);
  check(`template (topic ${withTopic}): no pictures`, read.pictures, [null, null, null]);
  const checked = sheet.parseImport(docx.sheetText(read.rows), SECTIONS);
  check(`template (topic ${withTopic}): passes the sheet's check`, [checked.errors, checked.rows.length], [[], 2]);
  check(`template (topic ${withTopic}): the .csv template is the same rows`, sheet.parseImport(sheet.templateCsv(SECTIONS, withTopic), SECTIONS).rows, checked.rows);
}

{
  const none = await docx.readWordSheet(docx.makeDocx([], ["No table here"]).slice(0)).catch((e) => e);
  // A table with no row in it.
  check("an empty table says so", none.problems, ["The table of this Word file is empty. Type the headings in its first row and one question on each row under it."]);
  const headingsOnly = await docx.readWordSheet(docx.makeDocx([["question", "a", "b", "c", "d", "answer"]]));
  check("headings with no question say so", headingsOnly.problems, ["The table has its headings but no question under them."]);
  let thrown = "";
  try {
    await docx.readWordSheet(new TextEncoder().encode("this is not a zip at all, only some text that is long enough to look for an ending in"));
  } catch (e) {
    thrown = e.message;
  }
  check("what is no Word file is turned away in plain words", thrown, "This is not a Word file the portal can read. In Word, use File, Save As, and choose Word Document (.docx).");
}

if (failures > 0) {
  console.error(`\n${failures} of ${checks} checks FAILED`);
  process.exit(1);
}
console.log(`ALL GOOD (${checks} checks)`);
