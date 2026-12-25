/**
 * Station Master and Traffic Assistant (series "asm"): its five tests and
 * the kind of paper each one has.
 *
 * The numbers in `starts` are the official sample's (2 minutes of
 * instructions; tests of 1, 1, 2, 2 and 1 minutes). They only pre-fill the
 * "New paper" form. The number of questions is never a setting: it is the
 * number of questions uploaded.
 */

import type { ExamSpec } from "./types";

export const ASM: ExamSpec = {
  id: "asm",
  name: "Station Master & Traffic Assistant",
  short: "Station Master",
  hindi: "स्टेशन मास्टर · ट्रैफिक असिस्टेंट",
  banner: {
    tag: "STATION MASTER · CBAT",
    strip: "Station Master Aptitude Test",
    notice: "COMPUTER BASED APTITUDE TEST",
  },
  tests: [
    { key: 101, order: 1, title: "Intelligence Test", hindi: "बुद्धि परीक्षण", scored: true },
    { key: 102, order: 2, title: "Selective Attention Test", hindi: "सेलेक्टिव अटेंशन टेस्ट", scored: true },
    { key: 103, order: 3, title: "Spatial Scanning Test", hindi: "स्पेशियल स्कैनिंग परीक्षण", scored: true },
    { key: 104, order: 4, title: "Information Ordering Test", hindi: "निर्देशों के अनुसार कार्य करने की योग्यता का परीक्षण", scored: true },
    { key: 105, order: 5, title: "Personality Test", hindi: "व्यक्तित्व परीक्षण", scored: false },
  ],
  kinds: [
    { id: "asm_intelligence", test: 101, title: "Intelligence Test", hindi: "बुद्धि परीक्षण", engine: "hall", shape: "strip", starts: { instructionMin: 2, testMin: 1 } },
    { id: "asm_attention", test: 102, title: "Selective Attention Test", hindi: "सेलेक्टिव अटेंशन टेस्ट", engine: "hall", shape: "digits", starts: { instructionMin: 2, testMin: 1 } },
    { id: "asm_spatial", test: 103, title: "Spatial Scanning Test", hindi: "स्पेशियल स्कैनिंग परीक्षण", engine: "hall", shape: "route", starts: { instructionMin: 2, testMin: 2 } },
    { id: "asm_ordering", test: 104, title: "Information Ordering Test", hindi: "निर्देशों के अनुसार कार्य करने की योग्यता का परीक्षण", engine: "hall", shape: "ordering", starts: { instructionMin: 2, testMin: 2 } },
    { id: "asm_personality", test: 105, title: "Personality Test", hindi: "व्यक्तित्व परीक्षण", engine: "hall", shape: "statement", starts: { instructionMin: 2, testMin: 1 } },
  ],
  mock: { cutOffT: 42, gapMin: 1, outOf30: false },
};
