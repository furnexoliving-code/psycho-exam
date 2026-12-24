import type { TestSeries } from "./types";

/**
 * Small pure helpers of the panel's series pages: paging, searching and
 * the list of things to look at before a series goes live. Nothing here
 * reads the database.
 */

export interface Paged<T> {
  rows: T[];
  page: number;
  pages: number;
  /** 1-based place of the first row shown; 0 when there are none. */
  from: number;
  to: number;
  total: number;
}

export function paged<T>(all: T[], page: number, size: number): Paged<T> {
  const pages = Math.max(1, Math.ceil(all.length / size));
  const at = Math.min(Math.max(1, Math.floor(Number.isFinite(page) ? page : 1)), pages);
  const rows = all.slice((at - 1) * size, at * size);
  return { rows, page: at, pages, from: rows.length ? (at - 1) * size + 1 : 0, to: (at - 1) * size + rows.length, total: all.length };
}

/** True when every word of the search is in one of the texts; a blank search matches all. */
export function found(search: string, ...texts: (string | null | undefined)[]): boolean {
  const words = search.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return true;
  const hay = texts.filter(Boolean).join(" ").toLowerCase();
  return words.every((w) => hay.includes(w));
}

/** A link's query string from the parts that are set. */
export function query(parts: Record<string, string | number | undefined | null | false>): string {
  const q = new URLSearchParams();
  for (const [key, value] of Object.entries(parts)) {
    if (value === undefined || value === null || value === false || value === "") continue;
    q.set(key, String(value));
  }
  const s = q.toString();
  return s ? `?${s}` : "";
}

export interface LiveCheck {
  /** ok: nothing to do. warn: worth a look. stop: students would find the series broken. */
  level: "ok" | "warn" | "stop";
  text: string;
}

export interface LiveCheckInput {
  series: TestSeries;
  /** By section id: how many tests, and how many of them marked free one by one. */
  counts: Record<string, { tests: number; free: number }>;
  /** Placed tests whose own page is still a draft, by section id. */
  drafts: Record<string, number>;
  /** Every package: whether it is on sale and the sections it opens. */
  packages: { onSale: boolean; sectionIds: string[] }[];
}

/** What to look at before a series is made live, the most serious first. */
export function liveChecklist({ series, counts, drafts, packages }: LiveCheckInput): LiveCheck[] {
  const sections = series.sections.filter((s) => !s.archived);
  const filled = sections.filter((s) => (counts[s.id]?.tests ?? 0) > 0);
  const out: LiveCheck[] = [];

  if (!filled.length) {
    out.push({ level: "stop", text: "No section has a test yet. Add tests first: a live series with nothing in it shows students an empty page." });
    return out;
  }
  out.push({ level: "ok", text: `${filled.reduce((n, s) => n + (counts[s.id]?.tests ?? 0), 0).toLocaleString("en-IN")} tests placed in ${filled.length} ${filled.length === 1 ? "section" : "sections"}.` });

  const draftCount = filled.reduce((n, s) => n + (drafts[s.id] ?? 0), 0);
  if (draftCount) out.push({ level: "warn", text: `${draftCount} placed ${draftCount === 1 ? "test is" : "tests are"} still a draft on ${draftCount === 1 ? "its" : "their"} own page: students will not see ${draftCount === 1 ? "it" : "them"} until published.` });
  else out.push({ level: "ok", text: "Every placed test is published." });

  const onSale = new Set(packages.filter((p) => p.onSale).flatMap((p) => p.sectionIds));
  const shut = filled.filter((s) => !s.isFree && (counts[s.id]?.free ?? 0) < (counts[s.id]?.tests ?? 0) && !onSale.has(s.id));
  if (shut.length) {
    out.push({
      level: "warn",
      text: `${shut.map((s) => s.name).join(", ")}: no package on sale opens ${shut.length === 1 ? "this section" : "these sections"}. Students will see the paid tests locked with nothing to buy.`,
    });
  } else {
    out.push({ level: "ok", text: "Every section with paid tests is opened by a package on sale (or is free)." });
  }

  const anyFree = filled.some((s) => s.isFree || (counts[s.id]?.free ?? 0) > 0);
  if (anyFree) out.push({ level: "ok", text: "There is at least one free test for a new student to try." });
  else out.push({ level: "warn", text: "No free test: a new student cannot try anything before paying." });

  if (!series.nameHi.trim()) out.push({ level: "warn", text: "The Hindi name is blank: students reading in Hindi will see the English name." });

  const order = { stop: 0, warn: 1, ok: 2 } as const;
  return out.sort((a, b) => order[a.level] - order[b.level]);
}

// ---------------------------------------------------------------------------
// The table of a section: what one press of a button asks for
// ---------------------------------------------------------------------------

/** What a row held when the page was drawn: [name, Hindi name, opening day as typed, free, place]. */
export type RowsWas = Record<string, [string, string, string, boolean, number]>;

export type BulkWork = "free" | "paid" | "opens" | "clear" | "remove";

export interface RowsPlan {
  /** Rows whose name in the series was retyped. */
  renames: { id: string; title: string; titleHi: string }[];
  /** Rows whose opening day was retyped, those sharing a day together; a blank day means open now. */
  opens: { typed: string; ids: string[] }[];
  /** Rows whose free tick was switched on, and off. */
  toFree: string[];
  toPaid: string[];
  /** Rows given another place in their number box. */
  moves: { id: string; to: number }[];
  /** An arrow pressed on a row whose number box was left alone: the place it goes to. */
  arrow: { id: string; to: number } | null;
  /** A button that works on the ticked rows, with those rows. */
  bulk: { work: BulkWork; ids: string[] } | null;
  /** The opening day typed beside "Set day". */
  bulkOpens: string;
  /** Why the button cannot be obeyed; the typed changes above are still to be saved. */
  refuse: string | null;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Reads the hidden record of what the rows held; throws on anything that is not one. */
export function rowsWas(raw: string): RowsWas {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw || "{}");
  } catch {
    throw new Error("The page is out of date: reload it and try again");
  }
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) throw new Error("The page is out of date: reload it and try again");
  const out: RowsWas = {};
  for (const [key, v] of Object.entries(parsed as Record<string, unknown>)) {
    if (UUID.test(key) && Array.isArray(v) && v.length === 5) out[key] = [String(v[0]), String(v[1]), String(v[2]), v[3] === true, Number(v[4])];
  }
  return out;
}

/**
 * Works out what a press of the section table asks for, from the form's
 * fields: every press first saves what was typed in the rows, then does
 * its own work. `get` reads one field, `getAll` every value of one.
 */
export function planRows(get: (name: string) => string | null, getAll: (name: string) => string[], was: RowsWas): RowsPlan {
  const rows = Object.keys(was);
  const text = (name: string, max: number) => (get(name) ?? "").trim().slice(0, max);
  const plan: RowsPlan = { renames: [], opens: [], toFree: [], toPaid: [], moves: [], arrow: null, bulk: null, bulkOpens: text("bulk_opens", 20), refuse: null };

  const byDay = new Map<string, string[]>();
  for (const id of rows) {
    const [title, titleHi, opens, free, place] = was[id];
    const newTitle = text(`t:${id}`, 160);
    const newTitleHi = text(`th:${id}`, 160);
    if (newTitle !== title || newTitleHi !== titleHi) plan.renames.push({ id, title: newTitle, titleHi: newTitleHi });
    const typed = text(`o:${id}`, 20);
    if (typed !== opens) byDay.set(typed, [...(byDay.get(typed) ?? []), id]);
    const ticked = get(`f:${id}`) === "on";
    if (ticked && !free) plan.toFree.push(id);
    if (!ticked && free) plan.toPaid.push(id);
    const typedPlace = text(`p:${id}`, 6);
    const to = Number(typedPlace);
    if (typedPlace !== "" && Number.isInteger(to) && to >= 1 && to !== place) plan.moves.push({ id, to });
  }
  plan.opens = [...byDay].map(([typed, ids]) => ({ typed, ids }));

  const what = text("do", 60) || "save";
  const picked = [...new Set(getAll("ids"))].filter((id) => id in was);
  if (what.startsWith("up:") || what.startsWith("down:")) {
    const id = what.slice(what.indexOf(":") + 1);
    // A place typed for the same row has already said where it goes.
    if (id in was && !plan.moves.some((m) => m.id === id)) plan.arrow = { id, to: Math.max(1, was[id][4] + (what.startsWith("up:") ? -1 : 1)) };
  } else if (what === "free" || what === "paid" || what === "opens" || what === "clear" || what === "remove") {
    if (!picked.length) plan.refuse = "Tick the tests first for that button";
    else if (what === "opens" && !plan.bulkOpens) plan.refuse = "Choose the day and time first";
    else plan.bulk = { work: what, ids: picked };
  } else if (what !== "save") {
    plan.refuse = "Unknown button";
  }
  return plan;
}
