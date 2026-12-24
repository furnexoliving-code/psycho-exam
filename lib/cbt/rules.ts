/** The few numbers the CBT practice tests run on, kept in one place. */

/** How many times one student may sit the same test. Only the first is ranked. */
export const MAX_ATTEMPTS = 5;

/**
 * How long after the bell an attempt still counts as in time: the page
 * sends it by itself at zero, and a slow phone needs a moment to get it in.
 */
export const GRACE_SEC = 60;

/** A rank is shown only once this many students are ranked on the test: "2nd of 3" says nothing. */
export const RANK_MIN = 10;

/** The count of students on a test's card is shown only from here up. */
export const STUDENTS_MIN = 25;

/** The most questions one test may hold, and the most characters in one question or option. */
export const MAX_QUESTIONS = 200;
export const MAX_TEXT = 4000;

/** The most characters in a question's topic: a chip's worth, "Profit and Loss", not a sentence. */
export const MAX_TOPIC = 60;

/**
 * "62% of students got this right" is said under a question only once
 * this many students have been counted on the test: a share of a handful
 * says nothing, as with the count on a test's card.
 */
export const SHARE_MIN = 25;

/** The letters the options go by, on screen and in an import. */
export const OPTION_LETTERS = ["A", "B", "C", "D"] as const;

/** The tag every cached CBT read carries; one change in the panel clears them all. */
export const CBT_TAG = "cbt";
