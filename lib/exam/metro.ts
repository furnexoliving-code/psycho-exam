/**
 * Metro Train Operator and Station Controller (series "train-operator"):
 * its five tests and the kind of paper each one has.
 *
 * The names of the tests, in both languages, are those of the sample
 * aptitude test the owner supplied: Memory, Intelligence, Power of
 * Observation, Field Independence, Personality.
 *
 * Nothing here is a new build of a test. Test 1 is ALP's Railway Track
 * Route Test (a map to memorise, then the same map with letters and the
 * stations asked), sat on the screen the other exams use. Tests 2 and 4
 * are picture questions with the choices 1 to 5, as Station Master's
 * Intelligence Test is; Test 3 is the same with six figures lettered A to
 * F; Test 5 is the statement with three choices of Station Master's
 * Personality Test.
 *
 * The id is the slug of the test series, which the database already has,
 * and every kind is written "<id>_<name>": that is the form the database
 * ties a kind to its exam by, so this exam needs no step there.
 *
 * The numbers in `starts` only pre-fill the "New paper" form and are
 * settings of the paper afterwards. The number of questions is never a
 * setting: it is the number of questions uploaded. The minutes of the
 * Memory Test follow its parts (see lib/hall/memory.ts).
 *
 * The separate reaction time test of the metro's selection is a test of
 * its own on a device of its own, and is not part of this battery.
 */

import type { ExamSpec } from "./types";

export const METRO: ExamSpec = {
  id: "train-operator",
  name: "Metro Train Operator & Station Controller",
  short: "Metro",
  hindi: "मेट्रो ट्रेन ऑपरेटर · स्टेशन कंट्रोलर",
  banner: {
    tag: "METRO · APTITUDE TEST",
    strip: "Metro Psycho Aptitude Test",
    notice: "COMPUTER BASED APTITUDE TEST",
    badge: "AS PER METRO EXAM PATTERN",
  },
  tests: [
    { key: 301, order: 1, title: "Memory Test", hindi: "स्मृति परीक्षण", scored: true },
    { key: 302, order: 2, title: "Intelligence Test", hindi: "बुद्धि परीक्षण", scored: true },
    { key: 303, order: 3, title: "Power of Observation Test", hindi: "अवलोकन क्षमता परीक्षण", scored: true },
    { key: 304, order: 4, title: "Field Independence Test", hindi: "फील्ड इंडीपेंडेंस परीक्षण", scored: true },
    { key: 305, order: 5, title: "Personality Test", hindi: "व्यक्तित्व परीक्षण", scored: false },
  ],
  kinds: [
    { id: "train-operator_memory", test: 301, title: "Memory Test", hindi: "स्मृति परीक्षण", engine: "hall", shape: "memory", starts: { instructionMin: 5, testMin: 5 } },
    { id: "train-operator_intelligence", test: 302, title: "Intelligence Test", hindi: "बुद्धि परीक्षण", engine: "hall", shape: "strip", starts: { instructionMin: 2, testMin: 10 } },
    { id: "train-operator_observation", test: 303, title: "Power of Observation Test", hindi: "अवलोकन क्षमता परीक्षण", engine: "hall", shape: "strip", strip: { letters: true, choices: 6 }, starts: { instructionMin: 2, testMin: 10 } },
    { id: "train-operator_field", test: 304, title: "Field Independence Test", hindi: "फील्ड इंडीपेंडेंस परीक्षण", engine: "hall", shape: "strip", starts: { instructionMin: 2, testMin: 10 } },
    { id: "train-operator_personality", test: 305, title: "Personality Test", hindi: "व्यक्तित्व परीक्षण", engine: "hall", shape: "statement", starts: { instructionMin: 2, testMin: 12 } },
  ],
  // No official cut-off of the metro's test is known. 42 is where the other exams start; the owner sets it per mock.
  mock: { cutOffT: 42, gapMin: 1, outOf30: false },
};
