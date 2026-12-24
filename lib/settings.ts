import { revalidateTag, unstable_cache } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * The institute's exam settings: the date of the real exam, which the
 * dashboard counts down to, and the T-score every battery should reach
 * by then. Passing needs 42; the institute's target is higher, and the
 * dashboard pushes every student towards it.
 */
export interface ExamSettings {
  /** YYYY-MM-DD, or null when not set. */
  examDate: string | null;
  /** The T-score to aim for in every battery. */
  targetT: number;
  /** The bar RRB sets: the T-score needed in every battery to pass. */
  passT: number;
}

const DEFAULTS: ExamSettings = { examDate: "2026-10-30", targetT: 60, passT: 42 };
const TAG = "portal-settings";
const KEY = "exam";

export async function examSettings(): Promise<ExamSettings> {
  return unstable_cache(
    async () => {
      let supabase: ReturnType<typeof createAdminClient>;
      try {
        supabase = createAdminClient();
      } catch {
        return DEFAULTS;
      }
      const { data, error } = await supabase.from("portal_settings").select("value").eq("key", KEY).maybeSingle();
      if (error || !data) return DEFAULTS;
      const v = (data.value ?? {}) as Partial<ExamSettings>;
      return {
        examDate: typeof v.examDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v.examDate) ? v.examDate : null,
        targetT: Number.isFinite(Number(v.targetT)) && Number(v.targetT) > 0 ? Number(v.targetT) : DEFAULTS.targetT,
        passT: DEFAULTS.passT,
      };
    },
    ["exam-settings"],
    { tags: [TAG], revalidate: 300 },
  )();
}

export async function saveExamSettings(next: { examDate: string | null; targetT: number }): Promise<void> {
  const { error } = await createAdminClient()
    .from("portal_settings")
    .upsert({ key: KEY, value: { examDate: next.examDate, targetT: next.targetT }, updated_at: new Date().toISOString() });
  if (error) {
    throw new Error(
      /relation .* does not exist|schema cache|PGRST205/i.test(error.message)
        ? "The portal settings table does not exist yet — run the latest watch-table-schema.sql, then try again."
        : error.message,
    );
  }
  revalidateTag(TAG);
}

/** Whole days from today (in India) to the date; negative once it has passed. */
export function daysUntil(day: string, todayIndia: string): number {
  const a = Date.UTC(Number(day.slice(0, 4)), Number(day.slice(5, 7)) - 1, Number(day.slice(8, 10)));
  const b = Date.UTC(Number(todayIndia.slice(0, 4)), Number(todayIndia.slice(5, 7)) - 1, Number(todayIndia.slice(8, 10)));
  return Math.round((a - b) / 86400000);
}

/**
 * Which ways a one-time code may go out: SMS, WhatsApp, both or
 * neither. Both are on until the admin says otherwise; a way with no key
 * on the server stays shut whatever is set here (lib/otp.ts).
 */
export interface OtpSettings {
  sms: boolean;
  whatsapp: boolean;
}

export async function otpSettings(): Promise<OtpSettings> {
  return unstable_cache(
    async () => {
      const all = { sms: true, whatsapp: true };
      try {
        const { data, error } = await createAdminClient().from("portal_settings").select("value").eq("key", "otp").maybeSingle();
        if (error || !data) return all;
        const v = (data.value ?? {}) as Partial<OtpSettings>;
        return { sms: v.sms !== false, whatsapp: v.whatsapp !== false };
      } catch {
        return all;
      }
    },
    ["otp-settings"],
    // A minute: a way switched off in the panel stops within it everywhere.
    { tags: [TAG], revalidate: 60 },
  )();
}

export async function saveOtpSettings(next: OtpSettings): Promise<void> {
  const { error } = await createAdminClient()
    .from("portal_settings")
    .upsert({ key: "otp", value: { sms: next.sms, whatsapp: next.whatsapp }, updated_at: new Date().toISOString() });
  if (error) throw new Error(error.message);
  revalidateTag(TAG);
}

/**
 * Whether the student pages read the test series (the panel's Test Series
 * pages) or work the old way, by the kind of package alone. Off until the
 * admin switches it on from the Test Series page, and it can be switched
 * back: nothing is lost either way.
 */
export interface SeriesSettings {
  students: boolean;
}

/** The last answer the database gave, kept for a moment it cannot be asked. */
let lastSeries: SeriesSettings | null = null;

export async function seriesSettings(): Promise<SeriesSettings> {
  try {
    lastSeries = await unstable_cache(
      async () => {
        const { data, error } = await createAdminClient().from("portal_settings").select("value").eq("key", "series").maybeSingle();
        // Not cached: a moment's failure must not decide the pages for a minute.
        if (error) throw new Error(error.message);
        return { students: ((data?.value ?? {}) as Partial<SeriesSettings>).students === true };
      },
      ["series-settings"],
      // A minute: the switch reaches every student page within it.
      { tags: [TAG], revalidate: 60 },
    )();
    return lastSeries;
  } catch {
    // The old way, unless this server already knows the switch is on.
    return lastSeries ?? { students: false };
  }
}

export async function saveSeriesSettings(next: SeriesSettings): Promise<void> {
  const { error } = await createAdminClient()
    .from("portal_settings")
    .upsert({ key: "series", value: { students: next.students }, updated_at: new Date().toISOString() });
  if (error) throw new Error(error.message);
  revalidateTag(TAG);
}

/**
 * Whether a rank and a T-score are read from the counts kept by
 * supabase/review.sql (a few rows a paper) or worked out over every
 * attempt of the paper, as before that file. On once the file has been
 * run, and the admin can switch it back from the panel's Home: the two
 * give the same figures, the counts in a fraction of the time.
 */
export interface ReviewSettings {
  quickRank: boolean;
  /** The disk the database's plan allows, in GB: the panel's Home measures the database against it. */
  diskGb: number;
}

/** The disk of the plan the portal runs on today; the admin changes it on Home when the plan changes. */
export const DEFAULT_DISK_GB = 8;

function reviewOf(value: unknown): ReviewSettings {
  const v = (value ?? {}) as Partial<ReviewSettings>;
  const disk = Number(v.diskGb);
  return { quickRank: v.quickRank !== false, diskGb: Number.isFinite(disk) && disk >= 1 && disk <= 100000 ? disk : DEFAULT_DISK_GB };
}

/** The last answer the database gave, kept for a moment it cannot be asked. */
let lastReview: ReviewSettings | null = null;

export async function reviewSettings(): Promise<ReviewSettings> {
  try {
    lastReview = await unstable_cache(
      async () => {
        const { data, error } = await createAdminClient().from("portal_settings").select("value").eq("key", "review").maybeSingle();
        // Not cached: a moment's failure must not decide the pages for a minute.
        if (error) throw new Error(error.message);
        return reviewOf(data?.value);
      },
      ["review-settings"],
      // A minute: the switch reaches every result page within it.
      { tags: [TAG], revalidate: 60 },
    )();
    return lastReview;
  } catch {
    return lastReview ?? reviewOf(null);
  }
}

/** Saves what is given and keeps the rest as it stands. */
export async function saveReviewSettings(next: Partial<ReviewSettings>): Promise<void> {
  const supabase = createAdminClient();
  // Read straight from the table, not the minute-old copy: two saves a moment apart must not undo each other.
  const { data, error: readError } = await supabase.from("portal_settings").select("value").eq("key", "review").maybeSingle();
  if (readError) throw new Error(readError.message);
  const value = { ...reviewOf(data?.value), ...next };
  const { error } = await supabase.from("portal_settings").upsert({ key: "review", value, updated_at: new Date().toISOString() });
  if (error) throw new Error(error.message);
  revalidateTag(TAG);
}
