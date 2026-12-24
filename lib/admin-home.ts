import { createAdminClient } from "@/lib/supabase/admin";
import { fetchAll } from "@/lib/wt/cohort";
import { missingFunction } from "@/lib/wt/session";

/** A day that never begins: asked about it, the database has nothing to count. */
const NEVER = "9999-12-31T00:00:00Z";

/** The three figures of the panel's front page that are counted over many rows. */
export interface HomeCounts {
  /** Distinct signed-in students who submitted a paper since the day began. */
  studentsToday: number;
  /** Distinct students who finished each Full Mock, by the mock's id. */
  mockStudents: Map<string, number>;
  /** The month's paid orders: rupees and how many. */
  paidMonth: { inr: number; orders: number };
}

/**
 * Counted by the database in one call (admin_home_counts,
 * supabase/admin-home.sql). The page used to read the rows a thousand at
 * a time and count them here: thirty requests on a thirty-thousand-attempt
 * day, before the page could draw. On a database without the function
 * yet, it still does, so the deploy and the SQL may land in either order.
 *
 * `dayStart` null: the day's students are not wanted, because the ledger
 * of supabase/review.sql has them; the day's attempts are then not read.
 */
export async function homeCounts(dayStart: string | null, monthStart: string): Promise<HomeCounts> {
  const supabase = createAdminClient();
  // Without a day (the ledger has its students already), the day asked about is one that never begins: nothing to count.
  const { data, error } = await supabase.rpc("admin_home_counts", { p_day_start: dayStart ?? NEVER, p_month_start: monthStart });
  if (!error && data) {
    const d = data as { studentsToday?: number; mockStudents?: Record<string, number>; paidMonth?: { inr?: number | string; orders?: number } };
    return {
      studentsToday: Number(d.studentsToday ?? 0),
      mockStudents: new Map(Object.entries(d.mockStudents ?? {}).map(([id, n]) => [id, Number(n)])),
      paidMonth: { inr: Number(d.paidMonth?.inr ?? 0), orders: Number(d.paidMonth?.orders ?? 0) },
    };
  }
  if (error && !missingFunction(error)) throw new Error(error.message);

  const [mockResults, satToday, paidMonth] = await Promise.all([
    fetchAll<{ mock_id: string; user_id: string | null }>((from, to) => supabase.from("mock_results").select("mock_id, user_id").order("id").range(from, to)),
    dayStart === null ? Promise.resolve([] as { user_id: string | null }[]) : fetchAll<{ user_id: string | null }>((from, to) => supabase.from("watch_attempts").select("user_id").gte("submitted_at", dayStart).order("id").range(from, to)),
    fetchAll<{ amount_inr: number | string | null }>((from, to) => supabase.from("orders").select("amount_inr").eq("status", "paid").gte("paid_at", monthStart).order("id").range(from, to)),
  ]);
  const sat = new Map<string, Set<string>>();
  for (const r of mockResults) {
    const set = sat.get(r.mock_id) ?? new Set<string>();
    if (r.user_id) set.add(r.user_id);
    sat.set(r.mock_id, set);
  }
  return {
    studentsToday: new Set(satToday.map((r) => r.user_id).filter((u): u is string => Boolean(u))).size,
    mockStudents: new Map([...sat].map(([id, set]) => [id, set.size])),
    paidMonth: { inr: paidMonth.reduce((sum, o) => sum + Number(o.amount_inr ?? 0), 0), orders: paidMonth.length },
  };
}


/**
 * The day's attempts and students from the ledger supabase/review.sql
 * keeps (a row a paper a day), in place of counting the attempts
 * themselves. A figure is null where the ledger cannot give it: the day
 * the file was first run and before, and so the week for its first seven
 * days. Null altogether on a database without the file.
 */
export interface LedgerCounts {
  today: number | null;
  /** The seven Indian days ending today. */
  week: number | null;
  /** Distinct signed-in students who submitted a paper today. */
  students: number | null;
}

export async function ledgerCounts(today: string): Promise<LedgerCounts | null> {
  try {
    const { data, error } = await createAdminClient().rpc("admin_day_counts", { p_today: today });
    if (error || !data || typeof data !== "object") return null;
    const d = data as { today?: number | string | null; week?: number | string | null; students?: number | string | null };
    const figure = (v: number | string | null | undefined) => (v === null || v === undefined || !Number.isFinite(Number(v)) ? null : Number(v));
    return { today: figure(d.today), week: figure(d.week), students: figure(d.students) };
  } catch {
    return null;
  }
}

/** The Students tile's five figures. */
export interface ProfileCounts {
  total: number;
  active: number;
  newWeek: number;
  seenToday: number;
  expiring7: number;
}

/**
 * The five in one pass over the accounts (admin_profile_counts of
 * supabase/review.sql); five counts of the table on a database without it.
 */
export async function profileCounts(at: { dayStart: string; weekStart: string; today: string; weekAhead: string }, quick: boolean): Promise<ProfileCounts> {
  const supabase = createAdminClient();
  if (quick) {
    const { data, error } = await supabase.rpc("admin_profile_counts", { p_day_start: at.dayStart, p_week_start: at.weekStart, p_today: at.today, p_week_ahead: at.weekAhead });
    if (!error && data && typeof data === "object") {
      const d = data as Record<string, number | string | null>;
      return { total: Number(d.total ?? 0), active: Number(d.active ?? 0), newWeek: Number(d.newWeek ?? 0), seenToday: Number(d.seenToday ?? 0), expiring7: Number(d.expiring ?? 0) };
    }
  }
  const students = () => supabase.from("profiles").select("id", { count: "exact", head: true }).eq("role", "student");
  const [total, active, newWeek, seenToday, expiring] = await Promise.all([
    students(),
    students().eq("is_active", true),
    students().gte("created_at", at.weekStart),
    students().gte("last_seen_at", at.dayStart),
    students().eq("is_active", true).gte("valid_until", at.today).lte("valid_until", at.weekAhead),
  ]);
  return { total: total.count ?? 0, active: active.count ?? 0, newWeek: newWeek.count ?? 0, seenToday: seenToday.count ?? 0, expiring7: expiring.count ?? 0 };
}

/** How many switched-on students hold no package, counted by the database; null where it cannot (the list is then read, as before). */
export async function withoutPackageCount(): Promise<number | null> {
  try {
    const { data, error } = await createAdminClient().rpc("admin_students_without_package_count");
    return error || data === null || data === undefined || !Number.isFinite(Number(data)) ? null : Number(data);
  } catch {
    return null;
  }
}
