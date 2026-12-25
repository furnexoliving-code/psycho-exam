import { healthRunAction, healthSettingsAction } from "@/app/admin/(panel)/health-actions";
import { formatDateTime } from "@/lib/format-time";
import { TICK_JOB, TICK_LATE_MS, formatBytes, type PortalHealth } from "@/lib/health";
import { ActForm, AskButton } from "./series/RowsForm";
import { Chip, btn, card, fieldInline } from "./series/ui";

/** What the card is drawn from: the database's own report (null before supabase/review.sql), and the two settings beside it. */
export interface HealthData {
  review: PortalHealth | null;
  /** Whether the file has been run at all: tells "not set up" from "could not be read just now". */
  installed: boolean;
  quickRank: boolean;
  diskGb: number;
  /** The moment the page was made, so "4 min ago" is worked out once. */
  now: number;
}

/** "4 min ago", "3 h ago", "2 days ago". */
function ago(at: string, now: number): string {
  const min = Math.max(0, Math.round((now - new Date(at).getTime()) / 60000));
  if (min < 1) return "just now";
  if (min < 60) return `${min} min ago`;
  if (min < 48 * 60) return `${Math.round(min / 60)} h ago`;
  return `${Math.round(min / 1440)} days ago`;
}

const n = (v: number) => v.toLocaleString("en-IN");

/**
 * How the database is doing, on the panel's Home: its size against the
 * plan's disk, the counts that make rank and T-score quick, the light job
 * that keeps them, and the Full Mock sittings left open.
 */
export function HealthCard({ h }: { h: HealthData }) {
  const r = h.review;
  if (!r) {
    return (
      <section className={`${card} mt-4 overflow-hidden`} aria-labelledby="portal-health">
        <div className="h-1 bg-[#ff9933]" aria-hidden="true" />
        <div className="px-4 py-3.5">
          <h2 id="portal-health" className="flex flex-wrap items-center gap-2 text-[15px] font-extrabold tracking-tight text-gray-900">
            <span aria-hidden="true">🩺</span> Portal health
            <Chip tone="amber">{h.installed ? "Could not be read" : "Not set up yet"}</Chip>
          </h2>
          {h.installed ? (
            <p className="mt-1 max-w-3xl text-[12.5px] leading-relaxed text-gray-600">The database did not answer about itself just now. Open this page again in a minute; nothing else on the portal is affected.</p>
          ) : (
            <p className="mt-1 max-w-3xl text-[12.5px] leading-relaxed text-gray-600">
              Run <strong>supabase/review.sql</strong> in the Supabase SQL editor, at a quiet hour (it deletes nothing, but students handing in a test wait while it runs). It gives: a rank and a T-score at every submit without reading every attempt of the paper · this card (database size, the
              night job) · Full Mock sittings left open closed each night · question-wise review of CBT-2 tests. Until then the portal works exactly as before.
            </p>
          )}
        </div>
      </section>
    );
  }

  const limit = h.diskGb * 1024 ** 3;
  const used = Math.min(100, Math.round((r.dbBytes / limit) * 100));
  const diskTone = used >= 85 ? "red" : used >= 70 ? "amber" : "green";
  const job = r.jobs?.find((j) => j.name === TICK_JOB) ?? null;
  const late = !r.tick || h.now - new Date(r.tick.at).getTime() > TICK_LATE_MS;
  const counted = r.counters.papers === 0 ? 100 : Math.round((r.counters.ready / r.counters.papers) * 100);
  const rest = Math.max(0, r.counters.papers - r.counters.ready);
  const fault = diskTone === "red" || late || (r.daily?.differed ?? 0) > 0 || Boolean(r.counters.lastError);
  const others = (r.jobs ?? []).filter((j) => j.name !== TICK_JOB);
  const bar = { green: "bg-green-500", amber: "bg-amber-500", red: "bg-red-500" } as const;

  return (
    <section className={`${card} mt-4 overflow-hidden`} aria-labelledby="portal-health">
      <div className={`h-1 ${fault ? "bg-[#ff9933]" : "bg-green-500"}`} aria-hidden="true" />
      <div className="px-4 py-3.5">
        <h2 id="portal-health" className="flex flex-wrap items-center gap-2 text-[15px] font-extrabold tracking-tight text-gray-900">
          <span aria-hidden="true">🩺</span> Portal health
          <Chip tone={fault ? "amber" : "green"}>{fault ? "Needs a look" : "All good"}</Chip>
          <span className="text-[12px] font-normal text-gray-500">· what the database says about itself</span>
        </h2>

        <div className="mt-3 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          {/* The database's size against the plan's disk. */}
          <div className="rounded-lg border border-gray-200 bg-gray-50 p-3">
            <div className="text-[10.5px] font-bold uppercase tracking-wide text-gray-500">Database size</div>
            <div className="mt-0.5 text-[22px] font-extrabold tabular-nums leading-tight text-gray-900">{formatBytes(r.dbBytes)}</div>
            <div className="text-[11.5px] text-gray-600">
              {used}% of the {h.diskGb} GB disk
            </div>
            <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-gray-200" role="img" aria-label={`${used}% of the disk used`}>
              <div className={`h-full rounded-full ${bar[diskTone]}`} style={{ width: `${Math.max(2, used)}%` }} />
            </div>
            {diskTone !== "green" && (
              <p className={`mt-1.5 text-[11.5px] font-semibold ${diskTone === "red" ? "text-red-700" : "text-amber-800"}`}>
                {diskTone === "red" ? "Nearly full: raise the disk in Supabase before it fills." : "Filling up: plan a bigger disk before the season."}
              </p>
            )}
            <details className="mt-2 text-[11.5px] text-gray-700">
              <summary className="cursor-pointer font-semibold text-[#0d2a6b]">Biggest tables</summary>
              <ul className="mt-1 space-y-0.5">
                {r.tables.map((t) => (
                  <li key={t.name} className="flex justify-between gap-2 tabular-nums">
                    <span className="truncate">{t.name}</span>
                    <span className="shrink-0 text-gray-500">{formatBytes(t.bytes)}</span>
                  </li>
                ))}
              </ul>
            </details>
            <ActForm action={healthSettingsAction} className="mt-2 flex flex-wrap items-center gap-1.5 text-[11.5px] text-gray-600">
              <label htmlFor="disk-gb">Disk of your plan</label>
              <input id="disk-gb" name="disk_gb" type="number" min={1} step="0.1" defaultValue={h.diskGb} className={`${fieldInline} w-[68px]`} />
              <span>GB</span>
              <button type="submit" name="do" value="disk" className={btn}>
                Save
              </button>
            </ActForm>
          </div>

          {/* The counts behind rank and T-score. */}
          <div className="rounded-lg border border-gray-200 bg-gray-50 p-3">
            <div className="flex items-center gap-2 text-[10.5px] font-bold uppercase tracking-wide text-gray-500">
              Quick rank <Chip tone={h.quickRank ? "green" : "gray"}>{h.quickRank ? "On" : "Off"}</Chip>
            </div>
            <div className="mt-0.5 text-[22px] font-extrabold tabular-nums leading-tight text-gray-900">
              {n(r.counters.ready)} <span className="text-[13px] font-semibold text-gray-500">of {n(r.counters.papers)} papers counted</span>
            </div>
            <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-gray-200" role="img" aria-label={`${counted}% of the papers counted`}>
              <div className="h-full rounded-full bg-[#0d2a6b]" style={{ width: `${Math.max(2, counted)}%` }} />
            </div>
            <p className="mt-1.5 text-[11.5px] leading-relaxed text-gray-600">
              {h.quickRank
                ? "A rank and a T-score are read from a paper's counts, not from every attempt of it. A paper not counted yet is answered the old way."
                : "Switched off: every result is worked out over every attempt of the paper, as before."}
            </p>
            {r.counters.waiting > 0 && <p className="mt-1 text-[11.5px] text-gray-600">{n(r.counters.waiting)} new attempt{r.counters.waiting === 1 ? "" : "s"} waiting to be counted in.</p>}
            <p className={`mt-1 text-[11.5px] ${(r.daily?.differed ?? 0) > 0 ? "font-semibold text-amber-800" : "text-gray-600"}`}>
              {r.counters.lastCheckedAt
                ? `Checked against a full count each night: ${n(r.counters.checked)} paper${r.counters.checked === 1 ? "" : "s"} so far, last ${ago(r.counters.lastCheckedAt, h.now)}. ${
                    r.counters.differed === 0 ? "No difference found." : `A difference was found ${n(r.counters.differed)} time${r.counters.differed === 1 ? "" : "s"}; those papers were counted afresh.`
                  }`
                : "The nightly check against a full count has not run yet."}
            </p>
            {r.counters.lastError && <p className="mt-1 break-words text-[11px] text-red-700">Last fault: {r.counters.lastError}</p>}
            <div className="mt-2 flex flex-wrap items-start gap-1.5">
              <ActForm action={healthSettingsAction}>
                {h.quickRank ? (
                  <AskButton value="quick-off" ask="Switch quick rank off? Results will be worked out over every attempt of the paper again, as before. The figures are the same; a busy day is slower." className={btn}>
                    Switch off
                  </AskButton>
                ) : (
                  <button type="submit" name="do" value="quick-on" className={btn}>
                    Switch on
                  </button>
                )}
              </ActForm>
              {/* Always here, so what the press did is still said once the button has nothing left to do. */}
              <ActForm action={healthRunAction} className="min-w-0">
                {rest > 0 && (
                  <button type="submit" name="do" value="count" className={btn} title="Counts the papers that are not counted yet, a few seconds at a time">
                    Count the rest now
                  </button>
                )}
              </ActForm>
            </div>
          </div>

          {/* The light job and the night's chores. */}
          <div className="rounded-lg border border-gray-200 bg-gray-50 p-3">
            <div className="text-[10.5px] font-bold uppercase tracking-wide text-gray-500">Light job</div>
            <div className={`mt-0.5 text-[22px] font-extrabold leading-tight ${late ? "text-amber-700" : "text-gray-900"}`}>{r.tick ? ago(r.tick.at, h.now) : "Not run yet"}</div>
            <p className="text-[11.5px] leading-relaxed text-gray-600">
              {job
                ? job.active
                  ? "The database runs it every 10 minutes."
                  : "It is in the database's scheduler but switched off."
                : r.jobs
                  ? "It is not in the database's scheduler: this page runs it when you open it."
                  : "The database's scheduler could not be read: this page runs it when you open it."}
              {job?.lastStatus && job.lastStatus !== "succeeded" ? ` Its last run there: ${job.lastStatus}.` : ""}
            </p>
            {r.tick && (
              <p className="mt-1 text-[11.5px] text-gray-600">
                Last run: {n(r.tick.folded)} new attempt{r.tick.folded === 1 ? "" : "s"} counted in, {n(r.tick.built)} paper{r.tick.built === 1 ? "" : "s"} counted
                {r.tick.cbt > 0 ? `, ${n(r.tick.cbt)} CBT answer sheet${r.tick.cbt === 1 ? "" : "s"} counted` : ""}, in {n(r.tick.ms)} ms.
              </p>
            )}
            <p className="mt-1 text-[11.5px] text-gray-600">
              {r.daily
                ? `Night chores, ${formatDateTime(r.daily.at)}: ${n(r.daily.closed)} left sitting${r.daily.closed === 1 ? "" : "s"} closed, ${n(r.daily.checked)} paper${r.daily.checked === 1 ? "" : "s"} checked${
                    r.daily.cbt ? `, ${n(r.daily.cbt)} CBT sheet${r.daily.cbt === 1 ? "" : "s"} counted` : ""
                  }.`
                : "Night chores: at its first run after 3 in the morning."}
            </p>
            <ActForm action={healthRunAction} className="mt-2">
              <button type="submit" name="do" value="tick" className={btn}>
                Run it now
              </button>
            </ActForm>
            {others.length > 0 && (
              <details className="mt-2 text-[11.5px] text-gray-700">
                <summary className="cursor-pointer font-semibold text-[#0d2a6b]">Other scheduled jobs ({others.length})</summary>
                <ul className="mt-1 space-y-0.5">
                  {others.map((j) => (
                    <li key={j.name} className="flex justify-between gap-2">
                      <span className="truncate">{j.name}</span>
                      <span className="shrink-0 text-gray-500">{j.active ? (j.lastAt ? `ran ${ago(j.lastAt, h.now)}` : "on") : "off"}</span>
                    </li>
                  ))}
                </ul>
              </details>
            )}
          </div>

          {/* Full Mock sittings never handed in. */}
          <div className="rounded-lg border border-gray-200 bg-gray-50 p-3">
            <div className="text-[10.5px] font-bold uppercase tracking-wide text-gray-500">Full Mock sittings left open</div>
            <div className="mt-0.5 text-[22px] font-extrabold tabular-nums leading-tight text-gray-900">{n(r.sittings.stale)}</div>
            <p className="text-[11.5px] leading-relaxed text-gray-600">
              open for more than a day. The night job closes them with no scorecard and no attempt spent, as when a student leaves a mock; they never counted in a rank.
            </p>
            <p className="mt-1 text-[11.5px] text-gray-600">
              {n(r.sittings.abandoned)} closed this way so far · {n(Math.max(0, r.sittings.open - r.sittings.stale))} opened within the last day.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
