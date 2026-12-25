/**
 * Test 3, the Spatial Scanning Test: a map with houses, and routes asked on
 * it ("E to R"). The answer of a route is the number of the house it passes.
 *
 * In this phase a map is a picture, and the portal cannot read a picture.
 * So the answer of every route is typed by the admin: `key` answers null,
 * and `check` only says whether the typed house is on the map. (The map
 * maker of a later phase stores the map as data, in `grid`; nothing here
 * makes one.)
 *
 * The admin types the routes of one map in its box, one per line: the two
 * letters, then the house that is the answer.
 *
 *     E-R = 2
 *     A-Y = 1
 *
 * A box alone does not say which map it belongs to, which picture the map
 * is, or how many houses it has. The form says so in one line above the
 * box's lines, written by `mapHeader` (the admin never types it):
 *
 *     Map 2 | https://.../map-2.png | 10
 *     E-R = 2
 *     A-Y = 1
 *
 * Several maps may follow one another in the same text, and then every
 * route must stand under the line of its map. A text with no "Map" line at
 * all is read as the box of one map: map 1, no picture yet, 10 houses.
 *
 * Relative imports only, and no server code: the test script compiles this
 * file with plain tsc, and the form in the browser uses it too.
 */

import type { OptionValue } from "../../wt/types";
import type { KindSettings, ParsedQuestion, Problem, ShapeModule, Stimulus, StoredLine, StoredQuestion } from "../types";
import { NO_ANSWER, countsFromOne, isPictureAddress } from "./strip";

type RouteStimulus = Extract<Stimulus, { t: "route" }>;

/** How many houses a map has when the admin does not say, and the fewest and the most he may ask for. */
export const ROUTE_HOUSES = 10;
const HOUSES_MIN = 2;
const HOUSES_MAX = 12;

/** What `check` says about a row whose stored data cannot be read at all. */
const DAMAGED = "the data of this question is missing or damaged. Delete the question and add it again.";

/**
 * Two letters and, when it is there, a house number: "E-R = 2", "E to R = 2",
 * "e r 2". Any of the short dashes may stand between the letters.
 */
const ROUTE_LINE = /^([a-z])\s*(?:-|to|,|[\u2010-\u2015\u2212])?\s*([a-z])\s*(?:=|:|,|-|[\u2010-\u2015\u2212])?\s*(\d{1,3})?$/i;

/** The line that opens a map in a text of routes. `imageUrl` null: the map has no picture yet. */
export function mapHeader(group: number, imageUrl: string | null, houses: number = ROUTE_HOUSES): string {
  return `Map ${group} | ${imageUrl ?? ""} | ${houses}`;
}

/** The house numbers of a map with this many houses: 1, 2, 3 and so on. */
function housesTo(count: number): number[] {
  return Array.from({ length: count }, (_, i) => i + 1);
}

/** The map the lines being read belong to. */
interface OpenMap {
  /** False while no "Map" line has been read: the lines are then the box of one map, which the text does not name. */
  named: boolean;
  /** Null when the "Map" line could not be read. */
  group: number | null;
  imageUrl: string | null;
  houses: number;
  /** False when something is wrong with the map itself: its routes are still checked, but none becomes a question. */
  sound: boolean;
  /** The line of the whole text the map starts on. */
  startLine: number;
  /** How many lines of its box have gone by, empty ones too: "line 2" is the second line the admin sees in the box. */
  boxLine: number;
  /** How many routes were typed for it, good or bad. */
  typed: number;
  /** The line of the whole text its first route is on; 0 while it has none. */
  firstRoute: number;
  /** The routes already taken, as "E-R". */
  seen: Set<string>;
}

function isRoute(stimulus: Stimulus | null | undefined): stimulus is RouteStimulus {
  return !!stimulus && stimulus.t === "route" && typeof stimulus.from === "string" && typeof stimulus.to === "string" && Number.isInteger(stimulus.group) && stimulus.group >= 1;
}

/*
 * The sentences of one route start in lower case because the caller puts
 * "Map 2, line 1: ", "Line 1: " or "Question 3: " before them.
 */

/** One typed route, or what is wrong with it. */
function readRoute(text: string, houses: number): { from: string; to: string; house: number } | { fault: string } {
  const found = ROUTE_LINE.exec(text);
  if (!found || found[3] === undefined) return { fault: "write two letters and a house number, like E-R = 2." };
  const from = found[1].toUpperCase();
  const to = found[2].toUpperCase();
  if (from === to) return { fault: `"${from}-${to}" starts and ends at the same letter.` };
  const house = Number(found[3]);
  if (house < 1 || house > houses) return { fault: `house ${house} is not on the map (houses are 1 to ${houses}).` };
  return { from, to, house };
}

/** Reads a "Map" line. Whatever is wrong with it is added to `problems`. */
function openMap(line: { n: number; text: string }, taken: Set<number>, problems: Problem[]): OpenMap {
  const map: OpenMap = { named: true, group: null, imageUrl: null, houses: HOUSES_MAX, sound: false, startLine: line.n, boxLine: 0, typed: 0, firstRoute: 0, seen: new Set() };
  const parts = line.text.split("|").map((part) => part.trim());
  const name = /^map\s*(\d{1,3})$/i.exec(parts[0]);
  if (!name || Number(name[1]) < 1 || parts.length > 3) {
    problems.push({
      line: line.n,
      message: `Line ${line.n}: a map starts with a line like "Map 2 | the address of its picture | 10". The last number is how many houses the map has.`,
    });
    return map;
  }

  const group = Number(name[1]);
  let sound = true;
  const say = (message: string) => {
    problems.push({ line: line.n, message });
    sound = false;
  };
  if (taken.has(group)) say(`Map ${group} is in the text twice.`);
  taken.add(group);

  const address = parts[1] ?? "";
  if (address === "") say(`Map ${group} has no picture.`);
  else if (!isPictureAddress(address)) say(`Map ${group}: the address of the picture is not a link. It must start with https://.`);

  // With a number of houses that cannot be read, no route is told that its house is not on the map.
  const housesText = parts[2] ?? "";
  let houses = housesText === "" ? ROUTE_HOUSES : HOUSES_MAX;
  if (/^\d{1,2}$/.test(housesText) && Number(housesText) >= HOUSES_MIN && Number(housesText) <= HOUSES_MAX) houses = Number(housesText);
  else if (housesText !== "") say(`Map ${group}: the number of houses must be from ${HOUSES_MIN} to ${HOUSES_MAX}. Found "${housesText}".`);

  return { ...map, group, imageUrl: sound ? address : null, houses, sound };
}

function parse(text: string, _settings: KindSettings): { questions: ParsedQuestion[]; problems: Problem[] } {
  const questions: ParsedQuestion[] = [];
  const problems: Problem[] = [];
  const taken = new Set<number>();
  let map: OpenMap = { named: false, group: 1, imageUrl: null, houses: ROUTE_HOUSES, sound: true, startLine: 1, boxLine: 0, typed: 0, firstRoute: 0, seen: new Set() };

  /** A map that was named but got no route is a mistake; an empty box that names no map is just nothing to add. */
  const close = (done: OpenMap) => {
    if (done.named && done.group !== null && done.typed === 0) problems.push({ line: done.startLine, message: `Map ${done.group} has no route. Type at least one.` });
  };

  String(text ?? "")
    .split(/\r\n|\r|\n/)
    .forEach((raw, i) => {
      const line = { n: i + 1, text: raw.trim() };
      if (/^map(?![a-z])/i.test(line.text)) {
        // Only a text that names no map at all may leave the "Map" line out: nobody can say whose these routes are.
        if (!map.named && map.typed > 0) {
          problems.push({ line: map.firstRoute, message: `Line ${map.firstRoute}: this route stands above the first map. Every route belongs under the line of its map.` });
          questions.length = 0;
        }
        close(map);
        map = openMap(line, taken, problems);
        return;
      }
      if (map.named) map.boxLine += 1;
      if (line.text === "" || line.text.startsWith("#")) return;

      map.typed += 1;
      if (map.typed === 1) map.firstRoute = line.n;
      const where = map.named && map.group !== null ? `Map ${map.group}, line ${map.boxLine}: ` : `Line ${line.n}: `;
      const read = readRoute(line.text, map.houses);
      if ("fault" in read) {
        problems.push({ line: line.n, message: where + read.fault });
        return;
      }
      const name = `${read.from}-${read.to}`;
      if (map.seen.has(name)) {
        problems.push({ line: line.n, message: `${where}the route ${name} is already on this map.` });
        return;
      }
      map.seen.add(name);
      if (!map.sound || map.group === null) return;

      // The hall prints this line in English only, so both languages hold the same words.
      const prompt = `${read.from} to ${read.to} -`;
      questions.push({
        promptEn: prompt,
        promptHi: prompt,
        options: housesTo(map.houses),
        stimulus: { v: 1, t: "route", group: map.group, from: read.from, to: read.to },
        imageUrl: map.imageUrl,
        typedAnswer: read.house,
      });
    });
  close(map);
  // Given in the order of their lines, not in the order they were found.
  problems.sort((a, b) => (a.line ?? 0) - (b.line ?? 0));
  return { questions, problems };
}

/** The answer of a route on a picture is typed by the admin. It is never worked out here. */
function key(_stimulus: Stimulus, _settings: KindSettings): OptionValue | null {
  return null;
}

function check(question: StoredQuestion, _settings: KindSettings): string[] {
  const stimulus = question.stimulus;
  if (!isRoute(stimulus)) return [DAMAGED];

  const out: string[] = [];
  if (!/^[A-Z]$/.test(stimulus.from) || !/^[A-Z]$/.test(stimulus.to)) out.push("the route needs two letters from A to Z.");
  else if (stimulus.from === stimulus.to) out.push(`"${stimulus.from}-${stimulus.to}" starts and ends at the same letter.`);

  // A map drawn in the panel (a later phase) is data and has no picture.
  if (!stimulus.grid) {
    if (!question.imageUrl) out.push(`map ${stimulus.group} has no picture.`);
    else if (!isPictureAddress(question.imageUrl)) out.push(`the address of the picture of map ${stimulus.group} is not a link.`);
  }

  const inOrder = countsFromOne(question.options, HOUSES_MIN, HOUSES_MAX);
  if (!inOrder) out.push(`the choices must be the house numbers 1, 2, 3 and so on, from ${HOUSES_MIN} to ${HOUSES_MAX} of them. Add the route again.`);

  if (question.answer === "") out.push(NO_ANSWER);
  else if (inOrder && !question.options.includes(question.answer)) out.push(`house ${question.answer} is not on the map (houses are 1 to ${question.options.length}).`);
  return out;
}

/**
 * The route as the admin types it: "E-R = 2". The map's picture is not part
 * of the line. A route whose answer is not set yet is written without a
 * number, and `parse` then asks for it in words.
 */
function line(question: StoredLine): string | null {
  const stimulus = question.stimulus;
  if (!isRoute(stimulus)) return null;
  const route = `${stimulus.from}-${stimulus.to}`;
  return question.answer === "" ? route : `${route} = ${question.answer}`;
}

/**
 * What is wrong with the maps of a paper as a whole: `check` sees one
 * question at a time and cannot tell. `questions` are in the order the
 * student sees them.
 *
 * The screen shows one map with all of its questions and then moves on for
 * good. So the questions of a map must stand together, show the same
 * picture and offer the same houses; and a route asked twice on one map is
 * a slip of the hand. Whole sentences, ready to print.
 */
export function checkMaps(questions: readonly StoredQuestion[]): string[] {
  const maps = new Map<number, { pictures: Set<string>; houses: Set<number>; routes: Set<string>; twice: Set<string>; apart: boolean }>();
  let before: number | null = null;
  for (const question of questions) {
    const stimulus = question.stimulus;
    if (!isRoute(stimulus)) continue;
    const known = maps.get(stimulus.group);
    const map = known ?? { pictures: new Set<string>(), houses: new Set<number>(), routes: new Set<string>(), twice: new Set<string>(), apart: false };
    // A map that comes back after another one has begun.
    if (known && before !== stimulus.group) map.apart = true;
    before = stimulus.group;

    map.pictures.add(question.imageUrl ?? "");
    map.houses.add(question.options.length);
    const name = `${stimulus.from}-${stimulus.to}`;
    if (map.routes.has(name)) map.twice.add(name);
    map.routes.add(name);
    maps.set(stimulus.group, map);
  }

  const out: string[] = [];
  for (const [group, map] of maps) {
    if (map.pictures.size > 1) out.push(`Map ${group}: its questions do not all show the same picture.`);
    if (map.houses.size > 1) out.push(`Map ${group}: its questions do not all have the same number of houses.`);
    if (map.apart) out.push(`Map ${group}: its questions do not stand together in the list. Move them next to one another.`);
    for (const name of map.twice) out.push(`Map ${group}: the route ${name} is asked twice.`);
  }
  return out;
}

/**
 * Every route of a paper as one text, map after map, each map opened by its
 * "Map" line: what "Download what is saved" writes for this test, and what
 * `parse` reads back into the same questions. The maps come in the order
 * their first question has in `questions`, each with all of its routes.
 */
export function routesText(questions: readonly StoredLine[]): string {
  const maps = new Map<number, StoredLine[]>();
  for (const question of questions) {
    const stimulus = question.stimulus;
    if (!isRoute(stimulus)) continue;
    maps.set(stimulus.group, [...(maps.get(stimulus.group) ?? []), question]);
  }
  const out: string[] = [];
  for (const [group, rows] of maps) {
    out.push(mapHeader(group, rows[0].imageUrl, rows[0].options.length));
    for (const row of rows) out.push(line(row) ?? "");
  }
  return out.join("\n");
}

export const route: ShapeModule = {
  shape: "route",
  layout: "D",
  paging: "group",
  computed: false,
  scored: true,
  parse,
  key,
  check,
  line,
};
