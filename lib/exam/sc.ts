/**
 * Section Controller (series "section-controller"): its five tests and the
 * kind of paper each one has.
 *
 * The names of the tests, in both languages, are those of the official
 * sample booklet ("Composition of Section Controller's Test Battery").
 * Tests 1, 3 and 4 are built like Station Master's; Test 2 (groups of dots
 * in a grid) and Test 5 (statements answered Y or N) are this exam's own.
 *
 * The id is the slug of the test series, which the database already has,
 * and every kind is written "<id>_<name>": that is the form the database
 * ties a kind to its exam by, so this exam needs no step there.
 *
 * The booklet gives no time limits ("advised during the test session").
 * The numbers in `starts` only pre-fill the "New paper" form and are
 * settings of the paper afterwards. The number of questions is never a
 * setting: it is the number of questions uploaded.
 */

import type { ExamSpec } from "./types";

export const SC: ExamSpec = {
  id: "section-controller",
  name: "Section Controller",
  short: "Section Controller",
  hindi: "सेक्शन कंट्रोलर",
  banner: {
    tag: "SECTION CONTROLLER · CBAT",
    strip: "Section Controller Aptitude Test",
    notice: "COMPUTER BASED APTITUDE TEST",
  },
  tests: [
    { key: 201, order: 1, title: "Intelligence Test", hindi: "बुद्धि परीक्षण", scored: true },
    { key: 202, order: 2, title: "Concentration Test", hindi: "ध्यान/एकाग्रता परीक्षण", scored: true },
    { key: 203, order: 3, title: "Spatial Scanning Test", hindi: "स्थानिक क्षमता परीक्षण", scored: true },
    { key: 204, order: 4, title: "Information Ordering Test", hindi: "निर्देश समझ सकने की योग्यता का परीक्षण", scored: true },
    { key: 205, order: 5, title: "Personality Test", hindi: "व्यक्तित्व परीक्षण", scored: false },
  ],
  kinds: [
    { id: "section-controller_intelligence", test: 201, title: "Intelligence Test", hindi: "बुद्धि परीक्षण", engine: "hall", shape: "strip", starts: { instructionMin: 2, testMin: 10 } },
    { id: "section-controller_concentration", test: 202, title: "Concentration Test", hindi: "ध्यान/एकाग्रता परीक्षण", engine: "hall", shape: "dots", starts: { instructionMin: 2, testMin: 8 } },
    { id: "section-controller_spatial", test: 203, title: "Spatial Scanning Test", hindi: "स्थानिक क्षमता परीक्षण", engine: "hall", shape: "route", starts: { instructionMin: 2, testMin: 6 } },
    { id: "section-controller_ordering", test: 204, title: "Information Ordering Test", hindi: "निर्देश समझ सकने की योग्यता का परीक्षण", engine: "hall", shape: "ordering", starts: { instructionMin: 2, testMin: 6 } },
    { id: "section-controller_personality", test: 205, title: "Personality Test", hindi: "व्यक्तित्व परीक्षण", engine: "hall", shape: "yesno", starts: { instructionMin: 2, testMin: 12 } },
  ],
  mock: { cutOffT: 42, gapMin: 1, outOf30: false },
};
