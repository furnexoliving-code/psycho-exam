/**
 * The few looks the exam screen's controls share, written once so the
 * screen, its palette and its dialogs cannot drift apart.
 */

/** The outline a control shows when a keyboard lands on it. */
export const FOCUS = "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0d2a6b]";

/** Every button: tall enough for a thumb on a phone, a little lower on a desktop. */
export const BUTTON = `min-h-[46px] rounded-[4px] px-3 text-[14px] font-bold leading-tight disabled:cursor-not-allowed disabled:opacity-55 lg:min-h-[42px] lg:px-4 ${FOCUS}`;

/** A button that moves about the paper or steps back: white, outlined. */
export const QUIET = `${BUTTON} border border-[#8794a6] bg-white text-[#1c2430] hover:bg-[#f3f6fa]`;

/** Save & Next: the button pressed a hundred times a test. */
export const PRIMARY = `${BUTTON} bg-rrb-banner text-white hover:bg-rrb-bannerDark`;

/** Submit: the one button that ends the test, darker than the rest. */
export const SUBMIT = `${BUTTON} bg-brand-navy text-white hover:bg-brand-deep`;
