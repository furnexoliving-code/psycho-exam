/**
 * What the portal offers the public right now. Everything here is built;
 * these flip it on. Until the payment gateway is registered, accounts and
 * packages come only through the Kautilya Classes team on WhatsApp.
 */
export const LAUNCH = {
  /** Students may make their own account at /signup. */
  signup: true,
  /** Packages are bought online on the packages page. */
  onlineBuy: false,
  /** A mock marked free is advertised on the packages page and the blog: every account's first step. */
  freeMock: true,
  /** The two-minute sample test at /demo, open without a login. */
  sampleTest: false,
  /**
   * The CBT-2 practice section (/cbt) shows in the students' tabs and on
   * their dashboard. Off until supabase/cbt.sql has been run and the
   * first test is published; the pages themselves work either way, so
   * the team can try a test before students see the tab.
   */
  cbt: false,
} as const;
