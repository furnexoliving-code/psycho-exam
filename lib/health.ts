import { createAdminClient } from "@/lib/supabase/admin";

/**
 * What the database says about itself (portal_health() of
 * supabase/review.sql), shaped for the card on the panel's Home. Null on
 * a database that file has not been run on, and on any error: the card
 * then says how to set it up, and the rest of Home is unaffected.
 */

/** One job the database runs on a schedule (pg_cron), and how it last went. */
export interface CronJob {
  name: string;
  schedule: string;
  active: boolean;
  lastAt: string | null;
  lastStatus: string | null;
  lastMs: number | null;
}

export interface PortalHealth {
  version: number;
  dbBytes: number;
  /** The biggest tables, biggest first. */
  tables: { name: string; bytes: number; rows: number }[];
  /** Null where the database's scheduler could not be read. */
  jobs: CronJob[] | null;
  installedAt: string | null;
  /** The light job's last run: when, and what it did. */
  tick: { at: string; folded: number; built: number; left: number; ms: number; cbt: number } | null;
  /** The night's chores, done by the light job's first run after 3 in the morning. */
  daily: { at: string; closed: number; checked: number; differed: number; cbt: number } | null;
  counters: { papers: number; ready: number; waiting: number; checked: number; differed: number; lastCheckedAt: string | null; lastError: string | null };
  sittings: { open: number; stale: number; abandoned: number };
}

/** The name review.sql gives its job in the database's scheduler. */
export const TICK_JOB = "portal-tick";
/** The light job runs every ten minutes; past this it is late. */
export const TICK_LATE_MS = 25 * 60_000;

const num = (v: unknown): number => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};
const text = (v: unknown): string | null => (typeof v === "string" && v ? v : null);

export async function portalHealth(): Promise<PortalHealth | null> {
  try {
    const { data, error } = await createAdminClient().rpc("portal_health");
    if (error || !data || typeof data !== "object") return null;
    const d = data as Record<string, unknown>;
    const obj = (v: unknown) => (v && typeof v === "object" ? (v as Record<string, unknown>) : {});
    const tick = obj(d.tick);
    const tickNote = obj(tick.note);
    const daily = obj(d.daily);
    const dailyNote = obj(daily.note);
    const counters = obj(d.counters);
    const sittings = obj(d.sittings);
    return {
      version: num(d.version),
      dbBytes: num(d.db_bytes),
      tables: (Array.isArray(d.tables) ? d.tables : []).map((t) => ({ name: String(obj(t).name ?? ""), bytes: num(obj(t).bytes), rows: num(obj(t).rows) })),
      jobs: Array.isArray(d.jobs)
        ? d.jobs.map((j) => {
            const job = obj(j);
            return { name: String(job.name ?? ""), schedule: String(job.schedule ?? ""), active: job.active === true, lastAt: text(job.last_at), lastStatus: text(job.last_status), lastMs: job.last_ms == null ? null : num(job.last_ms) };
          })
        : null,
      installedAt: text(d.installed_at),
      tick: text(tick.at) ? { at: String(tick.at), folded: num(tickNote.folded), built: num(tickNote.built), left: num(tickNote.left), ms: num(tickNote.ms), cbt: num(tickNote.cbt) } : null,
      daily: text(daily.at) ? { at: String(daily.at), closed: num(dailyNote.closed), checked: num(dailyNote.checked), differed: num(dailyNote.differed), cbt: num(dailyNote.cbt) } : null,
      counters: {
        papers: num(counters.papers),
        ready: num(counters.ready),
        waiting: num(counters.waiting),
        checked: num(counters.checked),
        differed: num(counters.differed),
        lastCheckedAt: text(counters.last_checked_at),
        lastError: text(counters.last_error),
      },
      sittings: { open: num(sittings.open), stale: num(sittings.stale), abandoned: num(sittings.abandoned) },
    };
  } catch {
    return null;
  }
}

/** What one run of the light job reports. */
export interface TickNote {
  busy: boolean;
  folded: number;
  built: number;
  left: number;
}

/** Runs the light job once: counts what waits, and up to `builds` papers not counted yet. Null where it could not run. */
export async function runTick(builds = 3): Promise<TickNote | null> {
  try {
    const { data, error } = await createAdminClient().rpc("portal_tick", { p_builds: builds });
    if (error || !data || typeof data !== "object") return null;
    const d = data as Record<string, unknown>;
    return { busy: d.busy === true, folded: num(d.folded), built: num(d.built), left: num(d.left) };
  } catch {
    return null;
  }
}

/** A size in bytes, as an admin reads it: "5.1 GB", "312 MB". */
export function formatBytes(bytes: number): string {
  if (bytes >= 1024 ** 3) return `${(bytes / 1024 ** 3).toFixed(bytes >= 10 * 1024 ** 3 ? 0 : 1)} GB`;
  if (bytes >= 1024 ** 2) return `${Math.round(bytes / 1024 ** 2)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}
