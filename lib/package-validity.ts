/**
 * How long a package lasts, worked out without touching the database: a
 * number of days from the purchase, a last day for everyone, both, or
 * neither.
 */

/** Today's date in India, as YYYY-MM-DD. */
export function todayInIndia(now: number = Date.now()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(now));
}

/** True while a package is sold: published, and its last day (when it has one) not yet gone by. */
export function onSale(p: { isPublished: boolean; validTill: string | null }, today: string = todayInIndia()): boolean {
  return p.isPublished && (p.validTill === null || p.validTill >= today);
}

/** The last moment of a package's last day, in India; null when it has none. */
export function tillEnd(validTill: string | null): string | null {
  return validTill ? new Date(`${validTill}T23:59:59+05:30`).toISOString() : null;
}

/** How long a package lasts, in words: "365 days", "till 30 Jun 2027", both, or "No expiry". */
export function validityText(p: { validityDays: number | null; validTill: string | null }): string {
  const till = p.validTill ? new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", year: "numeric" }).format(new Date(`${p.validTill}T12:00:00+05:30`)) : "";
  if (p.validityDays && till) return `${p.validityDays} days, and not after ${till}`;
  if (till) return `till ${till}`;
  return p.validityDays ? `${p.validityDays} days` : "No expiry";
}

const DAY = 86400000;

/** The last moment of a package's last day when that is still ahead; null when it has none or it has gone by. */
export function lastDayAhead(validTill: string | null, now: number = Date.now()): number | null {
  const till = tillEnd(validTill);
  const at = till ? new Date(till).getTime() : null;
  return at !== null && at > now ? at : null;
}

/**
 * When a package given now runs out; null: never.
 *
 * - `explicit` is the end the giver named: a date is taken as given, and
 *   null ("no end date") means none, or the package's own last day when
 *   it has one. Undefined: the package's own rules decide, below.
 * - `current` is where the student's enrollment in this package ends
 *   today: undefined when they do not hold it, null when it never ends.
 *
 * By the package's own rules a grant runs `days` from now, and not past
 * the package's last day. Bought again while still running, the days are
 * added on top. One that never ends stays so. A last day already gone by
 * is not applied (a payment landing just after it must not buy a package
 * that has ended), and a last day never cuts short what is already held.
 */
export function grantExpiry(input: { now: number; days: number | null; validTill: string | null; explicit: string | null | undefined; current: string | null | undefined }): string | null {
  const { now, days, explicit, current } = input;
  if (current === null) return null;
  if (typeof explicit === "string") return explicit;

  const lastDay = lastDayAhead(input.validTill, now);
  const capped = (at: number | null): number | null => (lastDay !== null && (at === null || at > lastDay) ? lastDay : at);
  const held = current ? new Date(current).getTime() : null;
  const running = held !== null && held > now;

  // No end date named: none, but for the package's last day. Else days from now, or on top of what is running.
  let end = explicit === null ? capped(null) : capped(days ? (running ? (held as number) : now) + days * DAY : null);
  if (running && end !== null && end < (held as number)) end = held;
  return end === null ? null : new Date(end).toISOString();
}
