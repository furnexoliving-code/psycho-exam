import { createAdminClient } from "@/lib/supabase/admin";
import { normalisePhone } from "@/lib/phone";
import { fetchAll } from "@/lib/wt/cohort";
import { listAllPackages, type PackageKind } from "@/lib/packages";
import { packageSections, seriesTree } from "@/lib/series/store";

/**
 * The Students list, searched, filtered and paged. Name, number, quiet
 * days and sign-up source are filtered in the database. A package filter
 * is not: an enrollment is a row in another table, so the list is read
 * whole and sorted here, which thousands of accounts allow.
 */
export interface StudentRow {
  id: string;
  full_name: string | null;
  phone: string | null;
  created_at: string;
  is_active: boolean;
  last_seen_at: string | null;
  signup_source: string | null;
  valid_until: string | null;
  photo_path?: string | null;
}

export interface Held {
  slug: string;
  name: string;
  kind: PackageKind;
  expiresAt: string | null;
}

export interface ListFilter {
  q: string;
  quietDays: 0 | 7 | 30;
  /** "" all · "none" no package · "self" made their own account · a package slug · "want:<series slug>" preparing for that series, without a package of it. */
  pkg: string;
}

/** The series of a "want:" filter: students who said they are preparing for it and hold no running package of it. "" for any other filter. */
export function wantedSeries(filter: ListFilter): string {
  return filter.pkg.startsWith("want:") ? filter.pkg.slice(5) : "";
}

/** The packages that open any part of a series, by slug: the ones sold under it, and any other that ticks one of its sections. */
async function packagesOfSeries(slug: string): Promise<Set<string>> {
  const [tree, ticks, packages] = await Promise.all([seriesTree(), packageSections(), listAllPackages()]);
  const sections = new Set((tree?.find((s) => s.slug === slug)?.sections ?? []).map((x) => x.id));
  return new Set(packages.filter((p) => p.exam === slug || (ticks?.[p.id] ?? []).some((id) => sections.has(id))).map((p) => p.slug));
}

const COLUMNS = "id, full_name, phone, created_at, is_active, last_seen_at, signup_source, valid_until, photo_path";

/** The filters the database applies, on any query over profiles. */
// A select builder's exact type depends on its column string; the filters
// below are the same on all of them, so the builder is taken as it comes.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type ProfilesQuery = any;
function applyDb(request: ProfilesQuery, filter: ListFilter): ProfilesQuery {
  let q = request.eq("role", "student");
  if (filter.quietDays) {
    const cutoff = new Date(Date.now() - filter.quietDays * 86400000).toISOString();
    q = q.eq("is_active", true).or(`last_seen_at.is.null,last_seen_at.lt.${cutoff}`);
  }
  if (filter.pkg === "self") q = q.eq("signup_source", "self");
  const want = wantedSeries(filter);
  if (want) q = q.contains("prep_exams", [want]);
  const query = filter.q.trim();
  if (query) {
    const digits = normalisePhone(query);
    q = /^\d{4,}$/.test(digits) ? q.like("phone", `%${digits}%`) : q.ilike("full_name", `%${query.replace(/[%_]/g, "")}%`);
  }
  return q;
}

/** Every running enrollment, by student. One paged read of the table; a failed read reads as nobody holding anything, so the list still shows. */
export async function heldByStudent(): Promise<Map<string, Held[]>> {
  return readHeld().catch(() => new Map());
}

/** The same read, which throws when it fails: for the export, where a file saying "No package" of everyone must not leave quietly. */
async function readHeld(): Promise<Map<string, Held[]>> {
  const supabase = createAdminClient();
  const rows = await fetchAll<{ user_id: string; expires_at: string | null; package: { slug: string; name: string; kind: PackageKind } | null }>(
    (from, to) => supabase.from("enrollments").select("user_id, expires_at, package:packages(slug, name, kind)").order("id").range(from, to) as never,
  );
  return groupHeld(rows);
}

/** The running enrollments of these students only. */
export async function heldByThese(ids: string[]): Promise<Map<string, Held[]>> {
  if (ids.length === 0) return new Map();
  const { data } = await createAdminClient().from("enrollments").select("user_id, expires_at, package:packages(slug, name, kind)").in("user_id", ids);
  return groupHeld((data ?? []) as never);
}

function groupHeld(rows: { user_id: string; expires_at: string | null; package: { slug: string; name: string; kind: PackageKind } | null }[]): Map<string, Held[]> {
  const now = Date.now();
  const out = new Map<string, Held[]>();
  for (const r of rows) {
    if (!r.package) continue;
    if (r.expires_at && new Date(r.expires_at).getTime() <= now) continue;
    const list = out.get(r.user_id) ?? [];
    list.push({ slug: r.package.slug, name: r.package.name, kind: r.package.kind, expiresAt: r.expires_at });
    out.set(r.user_id, list);
  }
  return out;
}

async function wantsPackage(filter: ListFilter, held: Map<string, Held[]>): Promise<((id: string) => boolean) | null> {
  if (filter.pkg === "none") return (id) => !held.has(id);
  const want = wantedSeries(filter);
  if (want) {
    const ofSeries = await packagesOfSeries(want);
    return (id) => !(held.get(id) ?? []).some((h) => ofSeries.has(h.slug));
  }
  if (filter.pkg && filter.pkg !== "self") return (id) => (held.get(id) ?? []).some((h) => h.slug === filter.pkg);
  return null;
}

/** One page of the list and the total, with what each student on the page holds. */
export async function loadStudents(filter: ListFilter, page: number, pageSize: number): Promise<{ rows: StudentRow[]; total: number; held: Map<string, Held[]> }> {
  const supabase = createAdminClient();
  const from = (page - 1) * pageSize;
  const byPackage = filter.pkg && filter.pkg !== "self";
  if (!byPackage) {
    const { data, count } = await applyDb(supabase.from("profiles").select(COLUMNS, { count: "exact" }), filter)
      .order("created_at", { ascending: false })
      .order("id")
      .range(from, from + pageSize - 1);
    const rows = (data ?? []) as StudentRow[];
    return { rows, total: count ?? 0, held: await heldByThese(rows.map((r) => r.id)) };
  }
  const held = await heldByStudent();
  const keep = (await wantsPackage(filter, held))!;
  const all = await fetchAll<StudentRow>((a, b) => applyDb(supabase.from("profiles").select(COLUMNS), filter).order("created_at", { ascending: false }).order("id").range(a, b)).catch((error) => {
    // "Preparing for" is asked on a database that has the series; on one that has not, nobody has said anything yet.
    if (wantedSeries(filter)) return [] as StudentRow[];
    throw error;
  });
  const matching = all.filter((r) => keep(r.id));
  return { rows: matching.slice(from, from + pageSize), total: matching.length, held };
}

/** Every student the filter matches, for a package given to all of them. */
export async function studentsMatching(filter: ListFilter): Promise<{ id: string; validUntil: string | null }[]> {
  const supabase = createAdminClient();
  const all = await fetchAll<{ id: string; valid_until: string | null }>((a, b) => applyDb(supabase.from("profiles").select("id, valid_until"), filter).order("created_at").order("id").range(a, b));
  const keep = await wantsPackage(filter, filter.pkg && filter.pkg !== "self" ? await heldByStudent() : new Map());
  return all.filter((r) => !keep || keep(r.id)).map((r) => ({ id: r.id, validUntil: r.valid_until }));
}

/**
 * Every student the filter matches, oldest account first, with what each
 * holds: the list as a file. Read whole, as the package filter already
 * reads it, which thousands of accounts allow.
 */
export async function studentsForExport(filter: ListFilter): Promise<{ rows: StudentRow[]; held: Map<string, Held[]> }> {
  const supabase = createAdminClient();
  const [all, held] = await Promise.all([
    fetchAll<StudentRow>((a, b) => applyDb(supabase.from("profiles").select(COLUMNS), filter).order("created_at", { ascending: true }).order("id").range(a, b)),
    readHeld(),
  ]);
  const keep = await wantsPackage(filter, held);
  return { rows: keep ? all.filter((r) => keep(r.id)) : all, held };
}

/**
 * What each of these students said they are preparing for, and their
 * trade: for the file. Read apart from the list, and empty on a database
 * the series SQL has not reached, where nobody has been asked.
 */
export async function prepOf(ids: string[]): Promise<Map<string, { exams: string[]; trade: string }>> {
  const out = new Map<string, { exams: string[]; trade: string }>();
  if (ids.length === 0) return out;
  const wanted = new Set(ids);
  try {
    const rows = await fetchAll<{ id: string; prep_exams: string[] | null; trade: string | null }>(
      (a, b) => createAdminClient().from("profiles").select("id, prep_exams, trade").eq("role", "student").neq("prep_exams", "{}").order("id").range(a, b) as never,
    );
    for (const r of rows) if (wanted.has(r.id)) out.set(r.id, { exams: r.prep_exams ?? [], trade: r.trade ?? "" });
  } catch {
    // No such columns yet: nothing to add to the file.
  }
  return out;
}

/** How many students said they are preparing for a series. Null: not known (the columns are not there yet). */
export async function preparingCount(slug: string): Promise<number | null> {
  const { count, error } = await createAdminClient().from("profiles").select("id", { count: "exact", head: true }).eq("role", "student").contains("prep_exams", [slug]);
  return error ? null : (count ?? 0);
}

/** The filter off the page's query string. */
export function filterOf(params: { q?: string; quiet?: string; pkg?: string }): ListFilter {
  return { q: (params.q ?? "").trim(), quietDays: params.quiet === "7" ? 7 : params.quiet === "30" ? 30 : 0, pkg: (params.pkg ?? "").trim() };
}

/** The filter as a query string's parameters. */
function filterParams(filter: ListFilter): URLSearchParams {
  const p = new URLSearchParams();
  if (filter.q) p.set("q", filter.q);
  if (filter.quietDays) p.set("quiet", String(filter.quietDays));
  if (filter.pkg) p.set("pkg", filter.pkg);
  return p;
}

/** The query string for a filter, with the page. */
export function listHref(filter: ListFilter, page = 1): string {
  const p = filterParams(filter);
  if (page > 1) p.set("page", String(page));
  const qs = p.toString();
  return `/admin/students${qs ? `?${qs}` : ""}#list`;
}

/** The address of the list as a CSV file, under the same filter. */
export function exportHref(filter: ListFilter): string {
  const qs = filterParams(filter).toString();
  return `/admin/export/students${qs ? `?${qs}` : ""}`;
}

/** A word for the filter in a file's name: "quiet-30", "no-package", "self", a package's slug, "preparing-<series>". */
export function filterSlug(filter: ListFilter): string {
  const want = wantedSeries(filter);
  const pkg = filter.pkg === "none" ? "no-package" : want ? `preparing-${want}` : filter.pkg;
  return [filter.quietDays ? `quiet-${filter.quietDays}` : "", pkg.replace(/[^a-z0-9-]+/gi, "-"), filter.q ? "search" : ""].filter(Boolean).join("-");
}
