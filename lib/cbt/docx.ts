/**
 * Questions typed in a table of a Word file (.docx) and brought into a
 * test in one go, pictures and all.
 *
 * The table is the sheet of lib/cbt/import.ts: the headings in its first
 * row, one question on each row under it. What Word adds is the picture: a
 * picture pasted into a row is that question's picture. This file reads
 * the table and its pictures out of the .docx and hands the rows back as
 * the text a sheet would be, so the check and the saving are the sheet's
 * own and a question that a sheet could not bring in cannot come in by a
 * Word file.
 *
 * A .docx is a zip of XML files. It is opened here with what every browser
 * of today (and Node) has built in, so the portal carries no library for
 * it. Nothing here touches the network or the database: the panel reads
 * the file in the browser, and uploads the pictures itself.
 *
 * Relative imports only, and no server code: the test script compiles this
 * file with plain tsc.
 */

/**
 * How much of a picture Word hides on each side, as parts of its width or
 * height (0.25 is a quarter). Word keeps the whole picture in the file when
 * it is cropped there, so the hidden part must be cut off before a student
 * is shown it: it may hold the next question, or the answer.
 */
export interface WordCrop {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** One picture stored inside the Word file. */
export interface WordPicture {
  /** What makes it this picture: one picture pasted twice into a row has one key. */
  key: string;
  /** Its path inside the file ("word/media/image3.png"). */
  path: string;
  /** "image/png" */
  type: string;
  bytes: Uint8Array;
  /** Set when the picture was cropped in Word. */
  crop: WordCrop | null;
}

/** The table of a Word file, as a sheet. */
export interface WordSheet {
  /** Every row as its cells of text, the row of headings first. All rows are as wide as the headings. */
  rows: string[][];
  /** The picture of each row, or null. As long as `rows`; the row of headings has none. */
  pictures: (WordPicture | null)[];
  /** The cell of a row that takes the picture's link. */
  imageAt: number;
  /** What must be put right in the Word file first, one line each. Not empty: nothing may be brought in. */
  problems: string[];
  /** What the setter should know but may ignore. */
  notes: string[];
}

/** The largest Word file read. A paper of two hundred questions with a picture each is well under it. */
export const MAX_DOCX_BYTES = 40 * 1024 * 1024;

/** The kinds of picture a browser shows, by the ending of the file's name inside the Word file. */
const PICTURE_TYPES: Record<string, string> = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp", gif: "image/gif" };

// ---------------------------------------------------------------------------
// The zip
// ---------------------------------------------------------------------------

interface ZipEntry {
  method: number;
  packed: number;
  size: number;
  local: number;
}

const u16 = (b: Uint8Array, at: number): number => b[at] | (b[at + 1] << 8);
const u32 = (b: Uint8Array, at: number): number => (b[at] | (b[at + 1] << 8) | (b[at + 2] << 16) | (b[at + 3] << 24)) >>> 0;

/** The files of a zip by their names. Throws, in words fit to show, when the bytes are no zip. */
function entriesOf(bytes: Uint8Array): Map<string, ZipEntry> {
  const NOT_WORD = "This is not a Word file the portal can read. In Word, use File, Save As, and choose Word Document (.docx).";
  // The list of files stands at the end, before a comment of at most 65535 bytes.
  let end = -1;
  for (let i = bytes.length - 22; i >= 0 && i >= bytes.length - 22 - 65535; i--) {
    if (u32(bytes, i) === 0x06054b50) {
      end = i;
      break;
    }
  }
  if (end < 0) throw new Error(NOT_WORD);
  const count = u16(bytes, end + 10);
  let at = u32(bytes, end + 16);
  if (count === 0xffff || at === 0xffffffff) throw new Error("This Word file is too large to read here. Split the questions over two or three files.");

  const out = new Map<string, ZipEntry>();
  const decoder = new TextDecoder("utf-8");
  for (let n = 0; n < count; n++) {
    if (at + 46 > bytes.length || u32(bytes, at) !== 0x02014b50) throw new Error(NOT_WORD);
    const nameLength = u16(bytes, at + 28);
    const name = decoder.decode(bytes.subarray(at + 46, at + 46 + nameLength));
    out.set(name, { method: u16(bytes, at + 10), packed: u32(bytes, at + 20), size: u32(bytes, at + 24), local: u32(bytes, at + 42) });
    at += 46 + nameLength + u16(bytes, at + 30) + u16(bytes, at + 32);
  }
  return out;
}

/** One file of the zip, unpacked. */
async function fileOf(bytes: Uint8Array, entry: ZipEntry): Promise<Uint8Array> {
  const at = entry.local;
  if (at + 30 > bytes.length || u32(bytes, at) !== 0x04034b50) throw new Error("This Word file is damaged. Open it in Word, save it again, and choose the saved file.");
  const start = at + 30 + u16(bytes, at + 26) + u16(bytes, at + 28);
  const packed = bytes.subarray(start, start + entry.packed);
  if (entry.method === 0) return packed.slice();
  if (entry.method !== 8) throw new Error("This Word file is packed in a way the portal cannot read. Open it in Word, save it again, and choose the saved file.");
  if (typeof DecompressionStream === "undefined") throw new Error("This browser is too old to open a Word file. Use the current Chrome, Edge, Firefox or Safari.");
  const stream = new Blob([packed.slice()]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

// ---------------------------------------------------------------------------
// The XML of the document
// ---------------------------------------------------------------------------

/** A picture as a cell names it: the key of the document's relationships, and how Word crops it. */
export interface WordPictureUse {
  id: string;
  crop: WordCrop | null;
}

/** One cell of the table as it is read. */
export interface WordCell {
  text: string;
  /** The pictures in the cell, in the order they stand. */
  pictures: WordPictureUse[];
  /** The cell holds an equation made with Word's equation tool. */
  equation: boolean;
  /** The cell holds a text box. */
  textBox: boolean;
  /** The name of an old Hindi typing font some of the cell's text is set in, or "". Such text is English letters that only look like Hindi in that font. */
  oldFont: string;
}

/**
 * Hindi typing fonts from before Unicode. Text typed in one is stored as
 * English letters and signs, and reads as Hindi only while that font
 * draws it: on the portal it would be a row of odd letters.
 */
const OLD_HINDI_FONT = /kruti|devlys|chanakya|walkman|shusha|shivaji|agra\b|4c\s*gandhi|aps[- ]?dv|dv-?tt|susha/i;

function decodeEntities(text: string): string {
  return text.replace(/&(#x[0-9a-fA-F]+|#\d+|amp|lt|gt|quot|apos);/g, (_all, name: string) => {
    if (name === "amp") return "&";
    if (name === "lt") return "<";
    if (name === "gt") return ">";
    if (name === "quot") return '"';
    if (name === "apos") return "'";
    const code = name[1] === "x" ? parseInt(name.slice(2), 16) : parseInt(name.slice(1), 10);
    return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : "";
  });
}

/** The value of an attribute of a tag, or null. `attributes` is the text between the tag's name and its end. */
function attribute(attributes: string, name: string): string | null {
  const m = new RegExp(`(?:^|\\s)${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`).exec(attributes);
  return m ? decodeEntities(m[1] ?? m[2] ?? "") : null;
}

type Raised = "up" | "down" | null;

/** Text set above or below the line, written the way the portal reads it: x^2, H_2O, x^{10}. */
function written(text: string, raised: Raised): string {
  if (raised === null || text.trim() === "") return text;
  const mark = raised === "up" ? "^" : "_";
  const body = text.replace(/[{}]/g, "");
  return /^[A-Za-z0-9+\-−]$/.test(body) ? `${mark}${body}` : `${mark}{${body}}`;
}

/** A crop that hides nothing, or next to nothing, is no crop. */
function cropOf(left: number, top: number, right: number, bottom: number): WordCrop | null {
  const part = (value: number) => (Number.isFinite(value) && value > 0 ? Math.min(value, 1) : 0);
  const crop = { left: part(left), top: part(top), right: part(right), bottom: part(bottom) };
  if (crop.left + crop.right >= 0.98 || crop.top + crop.bottom >= 0.98) return null;
  return Math.max(crop.left, crop.top, crop.right, crop.bottom) < 0.002 ? null : crop;
}

/** A side of a crop as the older kind of picture writes it: "6554f" is 6554 parts of 65536, "0.1" a tenth. */
function oldCropPart(value: string | null): number {
  if (!value) return 0;
  const number = parseFloat(value);
  if (!Number.isFinite(number)) return 0;
  return /f\s*$/i.test(value) ? number / 65536 : number;
}

/**
 * The tables of a document as rows of cells, in the order they stand. The
 * rows of every table follow one another. A table inside a cell is read as
 * the text of that cell.
 */
export function readDocumentXml(xml: string): { rows: WordCell[][]; tables: number; loosePictures: number } {
  const rows: WordCell[][] = [];
  let tables = 0;
  /** Pictures that stand outside every table. */
  let loosePictures = 0;
  /** The old Hindi font of the run being read, or "". */
  let runFont = "";
  let depth = 0;
  let row: WordCell[] | null = null;
  let cell: (WordCell & { paragraphs: string[]; span: number }) | null = null;
  /** The pieces of the paragraph being read, each with how it is set. */
  let pieces: { text: string; raised: Raised }[] | null = null;
  let inRun = false;
  let raised: Raised = null;
  let inText = false;
  /** Above zero inside something that is passed over whole. */
  let skip = 0;

  const add = (text: string) => {
    if (!pieces || text === "") return;
    if (cell && runFont && text.trim() !== "") cell.oldFont = runFont;
    const last = pieces[pieces.length - 1];
    if (last && last.raised === raised) last.text += text;
    else pieces.push({ text, raised });
  };
  const closeParagraph = () => {
    if (cell && pieces) cell.paragraphs.push(pieces.map((piece) => written(piece.text, piece.raised)).join(""));
    pieces = null;
  };

  // A tag, or the text between two tags.
  const token = /<(\/?)([A-Za-z_][\w:.-]*)([^<>]*?)(\/?)>|([^<]+)/g;
  // What is passed over whole: the older copy of a drawing that Word keeps beside the new one, and text moved away in tracked changes.
  const PASSED = new Set(["mc:Fallback", "w:moveFrom"]);
  for (let m = token.exec(xml); m; m = token.exec(xml)) {
    if (m[5] !== undefined) {
      if (inText && skip === 0) add(decodeEntities(m[5]));
      continue;
    }
    const closing = m[1] === "/";
    const name = m[2];
    const attributes = m[3];
    const empty = m[4] === "/";

    if (PASSED.has(name)) {
      if (!empty) skip += closing ? -1 : 1;
      continue;
    }
    if (skip > 0) continue;

    switch (name) {
      case "w:tbl":
        if (closing) depth -= 1;
        else if (!empty) {
          depth += 1;
          if (depth === 1) tables += 1;
        }
        break;
      case "w:tr":
        if (depth !== 1) break;
        if (closing) {
          if (row) rows.push(row);
          row = null;
        } else if (!empty) row = [];
        break;
      case "w:tc":
        if (depth !== 1) break;
        if (closing) {
          closeParagraph();
          if (row && cell) {
            const done: WordCell = { text: cell.paragraphs.join("\n").replace(/[ \t]+\n/g, "\n").trim(), pictures: cell.pictures, equation: cell.equation, textBox: cell.textBox, oldFont: cell.oldFont };
            row.push(done);
            // A cell merged over several columns fills them, so the cells after it stay under their headings.
            for (let i = 1; i < cell.span; i++) row.push({ text: "", pictures: [], equation: false, textBox: false, oldFont: "" });
          }
          cell = null;
        } else if (!empty) cell = { text: "", pictures: [], equation: false, textBox: false, oldFont: "", paragraphs: [], span: 1 };
        break;
      case "w:gridSpan":
        if (cell && depth === 1) {
          const span = Number(attribute(attributes, "w:val"));
          if (Number.isInteger(span) && span > 1 && span <= 63) cell.span = span;
        }
        break;
      case "w:p":
        if (!cell) break;
        if (closing) closeParagraph();
        else if (!empty) {
          closeParagraph();
          pieces = [];
        } else cell.paragraphs.push("");
        break;
      case "w:r":
        inRun = !closing && !empty;
        raised = null;
        runFont = "";
        break;
      case "w:rFonts":
        if (inRun) {
          const names = ["w:ascii", "w:hAnsi", "w:cs"].map((name) => attribute(attributes, name) ?? "");
          runFont = names.find((name) => OLD_HINDI_FONT.test(name)) ?? "";
        }
        break;
      case "w:vertAlign":
        if (inRun) {
          const how = attribute(attributes, "w:val");
          raised = how === "superscript" ? "up" : how === "subscript" ? "down" : null;
        }
        break;
      case "w:t":
        inText = !closing && !empty;
        break;
      case "w:tab":
        if (inRun) add(" ");
        break;
      case "w:br":
      case "w:cr":
        if (inRun) add("\n");
        break;
      case "w:noBreakHyphen":
        if (inRun) add("-");
        break;
      case "m:oMath":
        if (cell) cell.equation = true;
        break;
      case "w:txbxContent":
        if (cell) cell.textBox = true;
        break;
      case "a:blip": {
        if (closing) break;
        const id = attribute(attributes, "r:embed") ?? attribute(attributes, "r:link");
        if (cell && id) cell.pictures.push({ id, crop: null });
        else if (!cell && id) loosePictures += 1;
        break;
      }
      case "a:srcRect": {
        // Stands right after the picture it crops; its sides are in thousandths of a percent.
        const last = cell?.pictures[cell.pictures.length - 1];
        if (closing || !last) break;
        const side = (name: string) => Number(attribute(attributes, name) ?? 0) / 100000;
        last.crop = cropOf(side("l"), side("t"), side("r"), side("b"));
        break;
      }
      case "v:imagedata": {
        if (closing) break;
        const id = attribute(attributes, "r:id");
        if (cell && id) {
          const side = (name: string) => oldCropPart(attribute(attributes, name));
          cell.pictures.push({ id, crop: cropOf(side("cropleft"), side("croptop"), side("cropright"), side("cropbottom")) });
        } else if (!cell && id) loosePictures += 1;
        break;
      }
      default:
        break;
    }
  }
  return { rows, tables, loosePictures };
}

/** The relationships of the document: the id a picture is named by, and the file inside the zip that holds it. */
export function readRelationships(xml: string): Map<string, string> {
  const out = new Map<string, string>();
  const tag = /<Relationship\b([^<>]*?)\/?>/g;
  for (let m = tag.exec(xml); m; m = tag.exec(xml)) {
    const id = attribute(m[1], "Id");
    const target = attribute(m[1], "Target");
    if (!id || !target || attribute(m[1], "TargetMode") === "External") continue;
    // A target is written from the word folder ("media/image1.png") or from the top ("/word/media/image1.png").
    const parts: string[] = [];
    for (const part of (target.startsWith("/") ? target.slice(1) : `word/${target}`).split("/")) {
      if (part === "..") parts.pop();
      else if (part !== "." && part !== "") parts.push(part);
    }
    out.set(id, parts.join("/"));
  }
  return out;
}

// ---------------------------------------------------------------------------
// The sheet
// ---------------------------------------------------------------------------

/** A heading as it is compared: small letters and digits only (the rule of the sheet). */
function plain(heading: string): string {
  return heading.toLowerCase().replace(/[^a-z0-9]/g, "");
}

/** The headings the column of the picture may go by (the sheet's own names for it). */
const IMAGE_HEADINGS = new Set(["image", "imageurl", "picture"]);

/**
 * Reads the table of a Word file. Throws, in words fit to show, when the
 * file cannot be opened at all; what is wrong inside a file that opens is
 * listed in `problems`, each line naming its row.
 */
export async function readWordSheet(bytes: Uint8Array): Promise<WordSheet> {
  if (bytes.length > MAX_DOCX_BYTES) throw new Error(`This Word file is larger than ${Math.round(MAX_DOCX_BYTES / 1024 / 1024)} MB. Split the questions over two or three files, or make the pictures smaller.`);
  const entries = entriesOf(bytes);
  const documentEntry = entries.get("word/document.xml");
  if (!documentEntry) throw new Error("This is not a Word file the portal can read. In Word, use File, Save As, and choose Word Document (.docx).");
  const decoder = new TextDecoder("utf-8");
  const read = readDocumentXml(decoder.decode(await fileOf(bytes, documentEntry)));
  const relsEntry = entries.get("word/_rels/document.xml.rels");
  const relationships = relsEntry ? readRelationships(decoder.decode(await fileOf(bytes, relsEntry))) : new Map<string, string>();

  const problems: string[] = [];
  const notes: string[] = [];
  const empty: WordSheet = { rows: [], pictures: [], imageAt: 0, problems, notes };
  if (read.tables === 0) {
    problems.push("This Word file has no table. The questions must stand in a table: the headings in its first row, one question on each row under it. Download the Word template to see it.");
    return empty;
  }

  const headerAt = read.rows.findIndex((cells) => cells.some((cell) => cell.text !== ""));
  if (headerAt < 0) {
    problems.push("The table of this Word file is empty. Type the headings in its first row and one question on each row under it.");
    return empty;
  }
  const headings = read.rows[headerAt].map((cell) => cell.text);
  const headingsKey = headings.map(plain).join("|");
  // A long paper is sometimes typed as several tables, each with the headings again: those rows are not questions.
  const body = read.rows.slice(headerAt + 1).filter((cells) => cells.map((cell) => plain(cell.text)).join("|") !== headingsKey);

  let imageAt = headings.findIndex((heading) => IMAGE_HEADINGS.has(plain(heading)));
  if (imageAt < 0) {
    imageAt = headings.length;
    headings.push("image");
  }
  const width = headings.length;

  const rows: string[][] = [headings];
  const pictures: (WordPicture | null)[] = [null];
  const loaded = new Map<string, Uint8Array>();
  for (const cells of body) {
    // The number the table itself gives the row, the row of headings being row 1.
    const n = rows.length + 1;
    const texts = cells.map((cell) => cell.text);
    if (texts.every((text) => text === "") && cells.every((cell) => cell.pictures.length === 0)) {
      rows.push(Array.from({ length: width }, () => ""));
      pictures.push(null);
      continue;
    }
    while (texts.length < width) texts.push("");
    if (texts.length > width) {
      if (texts.slice(width).some((text) => text !== "")) problems.push(`Row ${n}: it has more cells than the row of headings. Give every column a heading, or empty the cells past the last heading.`);
      texts.length = width;
    }
    if (cells.some((cell) => cell.equation)) problems.push(`Row ${n}: a cell holds an equation made with Word's equation tool, which cannot be read as text. Type it plainly (x^2, H_2O) or put it into the row as a picture.`);
    if (cells.some((cell) => cell.textBox)) problems.push(`Row ${n}: a cell holds a text box. Type its words straight into the cell.`);
    const oldFont = cells.find((cell) => cell.oldFont)?.oldFont;
    if (oldFont) problems.push(`Row ${n}: some of its text is typed in the font "${oldFont}", which is not Unicode: on the portal it would show as odd English letters, not Hindi. Type the Hindi in Unicode (the font Mangal or Nirmala UI), or convert it with a "${oldFont.split(" ")[0]} to Unicode" converter.`);

    // One picture pasted twice (under the English and the Hindi question, say) is one picture.
    const uses = new Map<string, { path: string; crop: WordCrop | null }>();
    for (const use of cells.flatMap((cell) => cell.pictures)) {
      const path = relationships.get(use.id) ?? `?${use.id}`;
      const crop = use.crop;
      const key = crop ? `${path}#${[crop.left, crop.top, crop.right, crop.bottom].map((part) => part.toFixed(4)).join(",")}` : path;
      if (!uses.has(key)) uses.set(key, { path, crop });
    }
    let found: WordPicture[] = [];
    for (const [key, use] of uses) {
      const ending = (/\.([A-Za-z0-9]+)$/.exec(use.path)?.[1] ?? "").toLowerCase();
      const type = PICTURE_TYPES[ending];
      const entry = entries.get(use.path);
      if (!entry) problems.push(`Row ${n}: its picture is linked from another place, not kept in the Word file. Delete it and paste the picture itself into the row.`);
      else if (!type) problems.push(`Row ${n}: its picture is of a kind (${ending.toUpperCase() || "unknown"}) a browser cannot show. In Word, right-click it, choose Save as Picture, save it as PNG, and put that PNG into the row.`);
      else {
        if (!loaded.has(use.path)) loaded.set(use.path, await fileOf(bytes, entry));
        found.push({ key, path: use.path, type, bytes: loaded.get(use.path) as Uint8Array, crop: use.crop });
      }
    }
    // The same picture saved twice inside the file is still one picture.
    found = found.filter((one, i) => !found.slice(0, i).some((other) => sameCrop(one.crop, other.crop) && sameBytes(one.bytes, other.bytes)));
    let picture: WordPicture | null = null;
    if (found.length > 1) {
      problems.push(`Row ${n}: it holds ${found.length} pictures. A question has one picture, shown under the question; an option cannot be a picture. Join them into one picture, or keep one.`);
    } else if (found.length === 1) {
      if (texts[imageAt] !== "") problems.push(`Row ${n}: its ${headings[imageAt]} cell holds a link and the row also holds a picture. Keep one of the two.`);
      else picture = found[0];
    }
    rows.push(texts);
    pictures.push(picture);
  }

  // Empty rows at the end of a table are how Word leaves room; they are nothing.
  while (rows.length > 1 && rows[rows.length - 1].every((text) => text === "") && pictures[pictures.length - 1] === null) {
    rows.pop();
    pictures.pop();
  }
  if (rows.length === 1 && problems.length === 0) problems.push("The table has its headings but no question under them.");
  if (read.loosePictures > 0) {
    const one = read.loosePictures === 1;
    notes.push(
      `${read.loosePictures} picture${one ? "" : "s"} of this file stand${one ? "s" : ""} outside the table (a logo or a heading, perhaps) and ${one ? "is" : "are"} left out. If ${one ? "it belongs" : "one belongs"} to a question: in Word, click the picture, choose Wrap Text, In Line with Text, and move it into the question's row.`,
    );
  }
  return { rows, pictures, imageAt, problems, notes };
}

function sameBytes(a: Uint8Array, b: Uint8Array): boolean {
  if (a === b) return true;
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

function sameCrop(a: WordCrop | null, b: WordCrop | null): boolean {
  if (a === null || b === null) return a === b;
  return a.left === b.left && a.top === b.top && a.right === b.right && a.bottom === b.bottom;
}

/** Rows as the text of a .csv file, which is what the check of a sheet reads. */
export function sheetText(rows: readonly (readonly string[])[]): string {
  const cell = (value: string) => (/[",\r\n]/.test(value) || value !== value.trim() ? `"${value.replace(/"/g, '""')}"` : value);
  return rows.map((cells) => cells.map(cell).join(",")).join("\r\n") + "\r\n";
}

// ---------------------------------------------------------------------------
// The template
// ---------------------------------------------------------------------------

let crcTable: Uint32Array | null = null;
function crc32(bytes: Uint8Array): number {
  if (!crcTable) {
    crcTable = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      crcTable[n] = c >>> 0;
    }
  }
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) crc = crcTable[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

/** A zip of files kept as they are (not packed): small files, and nothing to pack them with is needed. */
function zipOf(files: { name: string; bytes: Uint8Array }[]): Uint8Array {
  const encoder = new TextEncoder();
  const chunks: Uint8Array[] = [];
  const central: Uint8Array[] = [];
  let offset = 0;
  for (const file of files) {
    const name = encoder.encode(file.name);
    const crc = crc32(file.bytes);
    const local = new Uint8Array(30 + name.length);
    const lv = new DataView(local.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(6, 0x0800, true);
    lv.setUint32(14, crc, true);
    lv.setUint32(18, file.bytes.length, true);
    lv.setUint32(22, file.bytes.length, true);
    lv.setUint16(26, name.length, true);
    local.set(name, 30);
    const entry = new Uint8Array(46 + name.length);
    const ev = new DataView(entry.buffer);
    ev.setUint32(0, 0x02014b50, true);
    ev.setUint16(4, 20, true);
    ev.setUint16(6, 20, true);
    ev.setUint16(8, 0x0800, true);
    ev.setUint32(16, crc, true);
    ev.setUint32(20, file.bytes.length, true);
    ev.setUint32(24, file.bytes.length, true);
    ev.setUint16(28, name.length, true);
    ev.setUint32(42, offset, true);
    entry.set(name, 46);
    chunks.push(local, file.bytes);
    central.push(entry);
    offset += local.length + file.bytes.length;
  }
  const centralSize = central.reduce((sum, entry) => sum + entry.length, 0);
  const end = new Uint8Array(22);
  const dv = new DataView(end.buffer);
  dv.setUint32(0, 0x06054b50, true);
  dv.setUint16(8, files.length, true);
  dv.setUint16(10, files.length, true);
  dv.setUint32(12, centralSize, true);
  dv.setUint32(16, offset, true);
  const out = new Uint8Array(offset + centralSize + 22);
  let at = 0;
  for (const chunk of [...chunks, ...central, end]) {
    out.set(chunk, at);
    at += chunk.length;
  }
  return out;
}

function xmlText(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/**
 * A Word file to start from: some lines of how to fill it, and a table of
 * the given rows, the first of them in bold as the headings. The page is a
 * large one on its side, so that all the columns of the sheet fit and the
 * questions still have room.
 */
export function makeDocx(rows: readonly (readonly string[])[], notes: readonly string[] = [], weights: readonly number[] = []): Uint8Array {
  const columns = Math.max(1, ...rows.map((cells) => cells.length));
  // A3 on its side with narrow margins: 23811 - 2 × 567 twentieths of a point to share, a wide column taking more of it.
  const weight = (c: number) => (weights[c] && weights[c] > 0 ? weights[c] : 1);
  const all = Array.from({ length: columns }, (_, c) => weight(c)).reduce((sum, w) => sum + w, 0);
  const widths = Array.from({ length: columns }, (_, c) => Math.floor((22600 * weight(c)) / all));
  const whole = widths.reduce((sum, w) => sum + w, 0);
  const run = (text: string, bold: boolean, size: number) =>
    text
      .split("\n")
      .map((line, i) => `<w:r><w:rPr>${bold ? "<w:b/>" : ""}<w:sz w:val="${size}"/><w:szCs w:val="${size}"/></w:rPr>${i > 0 ? "<w:br/>" : ""}<w:t xml:space="preserve">${xmlText(line)}</w:t></w:r>`)
      .join("");
  const paragraph = (text: string, bold: boolean, size: number) => `<w:p><w:pPr><w:spacing w:after="60"/></w:pPr>${run(text, bold, size)}</w:p>`;
  const border = (side: string) => `<w:${side} w:val="single" w:sz="4" w:space="0" w:color="000000"/>`;
  const table =
    `<w:tbl><w:tblPr><w:tblW w:w="${whole}" w:type="dxa"/><w:tblBorders>${["top", "left", "bottom", "right", "insideH", "insideV"].map(border).join("")}</w:tblBorders><w:tblLayout w:type="fixed"/></w:tblPr>` +
    `<w:tblGrid>${widths.map((w) => `<w:gridCol w:w="${w}"/>`).join("")}</w:tblGrid>` +
    rows
      .map(
        (cells, r) =>
          `<w:tr>${Array.from({ length: columns }, (_, c) => `<w:tc><w:tcPr><w:tcW w:w="${widths[c]}" w:type="dxa"/></w:tcPr>${paragraph(cells[c] ?? "", r === 0, 18)}</w:tc>`).join("")}</w:tr>`,
      )
      .join("") +
    `</w:tbl>`;
  const document =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>` +
    notes.map((note, i) => paragraph(note, i === 0, i === 0 ? 24 : 20)).join("") +
    table +
    `<w:p/>` +
    `<w:sectPr><w:pgSz w:w="23811" w:h="16838" w:orient="landscape"/><w:pgMar w:top="567" w:right="567" w:bottom="567" w:left="567" w:header="284" w:footer="284" w:gutter="0"/></w:sectPr>` +
    `</w:body></w:document>`;
  const types =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">` +
    `<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>` +
    `<Default Extension="xml" ContentType="application/xml"/>` +
    `<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>` +
    `</Types>`;
  const rels =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
    `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>` +
    `</Relationships>`;
  const encoder = new TextEncoder();
  return zipOf([
    { name: "[Content_Types].xml", bytes: encoder.encode(types) },
    { name: "_rels/.rels", bytes: encoder.encode(rels) },
    { name: "word/document.xml", bytes: encoder.encode(document) },
  ]);
}
