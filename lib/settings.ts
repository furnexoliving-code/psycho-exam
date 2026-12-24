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
