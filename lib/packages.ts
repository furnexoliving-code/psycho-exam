import { revalidateTag, unstable_cache } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { packageSections, seriesTree } from "@/lib/series/store";
import { grantExpiry, lastDayAhead, onSale, todayInIndia } from "@/lib/package-validity";

export { onSale, tillEnd, todayInIndia, validityText } from "@/lib/package-validity";

/**
 * Packages: what a student buys, or is given by the institute, and what it
 * opens. A sectional package opens the practice papers of one exam's
 * series, a full package its Full Mocks, a combo both. A custom package
 * opens the sections ticked for it in the panel's Test Series pages. A
 * mock marked free is open to every signed-in student, package or not.
 */
export type PackageKind = "sectional" | "full" | "combo" | "custom";

export interface Package {
  id: string;
  slug: string;
  exam: string;
  name: string;
  nameHi: string;
  kind: PackageKind;
  priceInr: number;
  mrpInr: number | null;
  validityDays: number | null;
  description: string;
  isPublished: boolean;
  sortOrder: number;
  /** The series it is sold under; null on a database the series SQL has not reached. */
  seriesId: string | null;
  /** Its last day (YYYY-MM-DD) when it runs till a date rather than for a number of days; null: none. */
  validTill: string | null;
}

export interface Enrollment {
  id: string;
  userId: string;
  package: Package;
  source: "institute" | "purchase";
  startsAt: string;
  expiresAt: string | null;
  note: string;
}

/** The exams the portal knows, for the admin's selects: kept with the exams themselves. */
export { EXAMS } from "./exams";

export const KIND_LABEL: Record<PackageKind, string> = {
  sectional: "Sectional tests",
  full: "Full Mock Tests",
  combo: "Sectional + Full Mock",
  custom: "Selected sections",
};

const TAG = "packages";

export function packagesChanged(): void {
  revalidateTag(TAG);
}

interface PackageRow {
  id: string;
  slug: string;
  exam: string;
  name: string;
  name_hi: string | null;
  kind: PackageKind;
  price_inr: number;
  mrp_inr: number | null;
  validity_days: number | null;
  description: string | null;
  is_published: boolean;
  sort_order: number;
}

const COLUMNS = "id, slug, exam, name, name_hi, kind, price_inr, mrp_inr, validity_days, description, is_published, sort_order";

/** What supabase/series.sql adds to a package. */
interface PackageExtras {
  seriesId: string | null;
  validTill: string | null;
}

/**
 * The columns the series SQL adds, read apart from the rest: a database
 * that has not run it yet answers with an error here and loses nothing,
 * where one list of columns would take every package down with it.
 */
async function extrasOf(onlyId?: string): Promise<Map<string, PackageExtras>> {
  const map = new Map<string, PackageExtras>();
  try {
    const all = createAdminClient().from("packages").select("id, series_id, valid_till");
    const { data, error } = await (onlyId ? all.eq("id", onlyId) : all);
    if (error || !data) return map;
    for (const r of data as { id: string; series_id: string | null; valid_till: string | null }[]) map.set(r.id, { seriesId: r.series_id ?? null, validTill: r.valid_till ?? null });
  } catch {
    // Without the columns a package simply has neither.
  }
  return map;
}

function toPackage(r: PackageRow, extras?: PackageExtras): Package {
  return {
    id: r.id,
    slug: r.slug,
    exam: r.exam ?? "alp",
    name: r.name,
    nameHi: r.name_hi ?? "",
    kind: r.kind,
    priceInr: Number(r.price_inr ?? 0),
    mrpInr: r.mrp_inr === null ? null : Number(r.mrp_inr),
    validityDays: r.validity_days ?? null,
    description: r.description ?? "",
    isPublished: r.is_published,
    sortOrder: Number(r.sort_order ?? 0),
    seriesId: extras?.seriesId ?? null,
    validTill: extras?.validTill ?? null,
  };
}

/** The packages on sale, from the shared cache; an empty list before the SQL has run. */
export async function listPackages(exam?: string): Promise<Package[]> {
  return unstable_cache(
    async () => {
      try {
        const [{ data, error }, extras] = await Promise.all([
          createAdminClient().from("packages").select(COLUMNS).eq("is_published", true).order("sort_order").order("created_at"),
          extrasOf(),
        ]);
        if (error) return [];
        const today = todayInIndia();
        // A package whose last day has gone by is no longer on sale.
        return (data as PackageRow[]).map((r) => toPackage(r, extras.get(r.id))).filter((p) => onSale(p, today));
      } catch {
        return [];
      }
    },
    ["published-packages"],
    { tags: [TAG], revalidate: 300 },
  )().then((list) => (exam ? list.filter((p) => p.exam === exam) : list));
}

/** Every package, for the admin. */
export async function listAllPackages(): Promise<Package[]> {
  const [{ data, error }, extras] = await Promise.all([createAdminClient().from("packages").select(COLUMNS).order("exam").order("sort_order").order("created_at"), extrasOf()]);
  if (error) return [];
  return (data as PackageRow[]).map((r) => toPackage(r, extras.get(r.id)));
}

export async function loadPackage(slug: string): Promise<Package | null> {
  const { data, error } = await createAdminClient().from("packages").select(COLUMNS).eq("slug", slug).maybeSingle();
  if (error || !data) return null;
  const id = (data as PackageRow).id;
  return toPackage(data as PackageRow, (await extrasOf(id)).get(id));
}

/**
 * What one student holds, newest first, expired ones included (marked by
 * the date). Null when the packages SQL has not been run on this database
 * yet: the portal then works as before packages existed, everything open.
 */
export async function enrollmentsOf(userId: string): Promise<Enrollment[] | null> {
  try {
    const { data, error } = await createAdminClient().from("enrollments").select(`id, user_id, source, starts_at, expires_at, note, package:packages(${COLUMNS})`).eq("user_id", userId).order("created_at", { ascending: false });
    if (error) {
      if (/enrollments|packages|schema cache|does not exist/i.test(error.message)) {
        console.error(`packages not set up yet (${error.message}); everything stays open`);
        return null;
      }
      return [];
    }
    if (!data) return [];
    return (data as unknown as { id: string; user_id: string; source: "institute" | "purchase"; starts_at: string; expires_at: string | null; note: string; package: PackageRow | null }[])
      .filter((r) => r.package)
      .map((r) => ({ id: r.id, userId: r.user_id, package: toPackage(r.package as PackageRow), source: r.source, startsAt: r.starts_at, expiresAt: r.expires_at, note: r.note ?? "" }));
  } catch {
    return [];
  }
}

export function enrollmentActive(e: Enrollment, now = Date.now()): boolean {
  return e.expiresAt === null || new Date(e.expiresAt).getTime() > now;
}

/** What a student may open right now. */
export interface Access {
  /** Exams whose practice papers are open. */
  sectional: Set<string>;
  /** Exams whose Full Mocks are open. */
  full: Set<string>;
  enrollments: Enrollment[];
  /** True for the admin: everything is open. */
  all: boolean;
}

export async function accessFor(userId: string, role: string): Promise<Access> {
  const held = role === "admin" ? [] : await enrollmentsOf(userId);
  // No packages table yet: nothing is locked, as before packages existed.
  const enrollments = held ?? [];
  const access: Access = { sectional: new Set(), full: new Set(), enrollments, all: role === "admin" || held === null };
  const custom: Enrollment[] = [];
  for (const e of enrollments) {
    if (!enrollmentActive(e)) continue;
    if (e.package.kind === "sectional" || e.package.kind === "combo") access.sectional.add(e.package.exam);
    if (e.package.kind === "full" || e.package.kind === "combo") access.full.add(e.package.exam);
    if (e.package.kind === "custom") custom.push(e);
  }
  // A custom package opens the sections ticked for it: said here the way
  // these pages ask, as the exam whose practice papers or Full Mocks it opens.
  if (custom.length) {
    const [tree, ticks] = await Promise.all([seriesTree(), packageSections()]).catch(() => [null, null] as const);
    if (tree && ticks) {
      const where = new Map<string, { exam: string; holds: string }>();
      for (const series of tree) {
        if (series.archived) continue;
        for (const section of series.sections) if (!section.archived) where.set(section.id, { exam: series.slug, holds: section.holds });
      }
      for (const e of custom) {
        for (const sectionId of ticks[e.package.id] ?? []) {
          const at = where.get(sectionId);
          if (at?.holds === "paper") access.sectional.add(at.exam);
          if (at?.holds === "mock") access.full.add(at.exam);
        }
      }
    }
  }
  return access;
}

export function canPractice(access: Access, exam: string): boolean {
  return access.all || access.sectional.has(exam);
}

export function canSitMock(access: Access, mock: { exam: string; isFree: boolean }): boolean {
  return access.all || mock.isFree || access.full.has(mock.exam);
}

/**
 * Gives a student a package. An enrollment they already hold is extended or
 * refreshed rather than duplicated: the end date moves to the later of the
 * two, and a package with no end stays endless.
 */
export async function grantEnrollment(
  userId: string,
  pkg: Package,
  opts: {
    source: "institute" | "purchase";
    validityDays?: number | null;
    expiresAt?: string | null;
    orderId?: string | null;
    note?: string;
    /** Refuse, rather than rewrite, a package the student bought: for a caller who may not touch a payment's record. */
    keepPurchase?: boolean;
  },
): Promise<void> {
  const supabase = createAdminClient();
  const days = opts.validityDays === undefined ? pkg.validityDays : opts.validityDays;
  const when = (current: string | null | undefined) => grantExpiry({ now: Date.now(), days, validTill: pkg.validTill, explicit: opts.expiresAt, current });
  const { data: existing, error: readError } = await supabase.from("enrollments").select("id, expires_at, order_id, source").eq("user_id", userId).eq("package_id", pkg.id).maybeSingle();
  if (readError) throw new Error(readError.message);
  if (existing) {
    // The same purchase, granted already (its reply was lost, or a second
    // caller got here first): one payment buys one validity.
    if (opts.orderId && existing.order_id === opts.orderId) return;
    if (opts.keepPurchase && existing.source === "purchase") throw new Error("The student bought this package online; only the admin changes it");
    const expiresAt = when(existing.expires_at as string | null);
    const { error } = await supabase
      .from("enrollments")
      .update({ expires_at: expiresAt, source: opts.source, order_id: opts.orderId ?? null, note: opts.note ?? "" })
      .eq("id", existing.id);
    if (error) throw new Error(error.message);
    return;
  }
  const { error } = await supabase.from("enrollments").insert({
    user_id: userId,
    package_id: pkg.id,
    source: opts.source,
    expires_at: when(undefined),
    order_id: opts.orderId ?? null,
    note: opts.note ?? "",
  });
  if (error) throw new Error(error.message);
}

export async function revokeEnrollment(enrollmentId: string): Promise<void> {
  const { error } = await createAdminClient().from("enrollments").delete().eq("id", enrollmentId);
  if (error) throw new Error(error.message);
}

export function rupees(n: number): string {
  return `₹${n.toLocaleString("en-IN")}`;
}

/** What a new institute student starts with: the published Sectional + Full Mock package of the exam, else its first published package. */
export async function defaultPackage(exam = "alp"): Promise<Package | null> {
  const all = await listPackages(exam);
  return all.find((p) => p.kind === "combo") ?? all[0] ?? null;
}

/** The value of the package field that gives a new student nothing. */
export const NO_PACKAGE = "none";

/**
 * Gives a new institute student their starting package: the one named by
 * slug, the default when the slug is blank, nothing for NO_PACKAGE. The
 * package runs till the account's validity date when it has one, else
 * without expiry: the institute decides, not the package's own days. A
 * database without the packages tables is left alone.
 */
export async function enrollNewStudent(userId: string, slug: string, validUntil: string | null): Promise<Package | null> {
  if (slug === NO_PACKAGE) return null;
  try {
    const pkg = slug ? await loadPackage(slug) : await defaultPackage();
    if (!pkg) return null;
    const expiresAt = validUntil ? new Date(`${validUntil}T23:59:59+05:30`).toISOString() : null;
    await grantEnrollment(userId, pkg, { source: "institute", expiresAt, note: "Given with the account" });
    return pkg;
  } catch {
    return null;
  }
}

/** Every switched-on student with no package at all, oldest first; empty when the tables are missing. */
export async function studentsWithoutPackage(): Promise<{ id: string; fullName: string; validUntil: string | null; self: boolean }[]> {
  try {
    const supabase = createAdminClient();
    // Listed by the database in one call (supabase/admin-home.sql), as one
    // JSON array so the API's thousand-row cap cannot cut it; by paging,
    // below, on a database without the function yet.
    const listed = await supabase.rpc("admin_students_without_package");
    if (!listed.error && listed.data) {
      return (listed.data as { id: string; full_name: string | null; valid_until: string | null; self: boolean | null }[]).map((s) => ({
        id: s.id,
        fullName: s.full_name || "Unnamed",
        validUntil: s.valid_until ?? null,
        self: s.self === true,
      }));
    }
    // Page by page: the database hands back at most a thousand rows per
    // call, and both lists have grown past that. A list cut short would
    // count enrolled students as having none.
    const enrolled: { user_id: string }[] = [];
    for (let from = 0; ; from += 1000) {
      const { data, error } = await supabase
        .from("enrollments")
        .select("user_id")
        .order("id")
        .range(from, from + 999);
      if (error) return [];
      enrolled.push(...((data ?? []) as { user_id: string }[]));
      if ((data ?? []).length < 1000) break;
    }
    const has = new Set(enrolled.map((e) => e.user_id));
    const students: Record<string, unknown>[] = [];
    for (let from = 0; ; from += 1000) {
      const { data } = await supabase
        .from("profiles")
        .select("id, full_name, valid_until, signup_source")
        .eq("role", "student")
        .eq("is_active", true)
        .order("created_at")
        .order("id")
        .range(from, from + 999);
      students.push(...((data ?? []) as Record<string, unknown>[]));
      if ((data ?? []).length < 1000) break;
    }
    return students.filter((s) => !has.has(s.id as string)).map((s) => ({ id: s.id as string, fullName: (s.full_name as string) || "Unnamed", validUntil: (s.valid_until as string | null) ?? null, self: s.signup_source === "self" }));
  } catch {
    return [];
  }
}

/**
 * Gives one package to many students at once, in a few inserts rather
 * than one round trip per student: hundreds of accounts in seconds, well
 * inside the time a server action is allowed. Each runs till the
 * account's validity date, or without expiry. A student who already
 * holds the package is left as they are and not counted.
 */
export async function grantToMany(students: { id: string; validUntil: string | null }[], pkg: Package, note: string): Promise<number> {
  const supabase = createAdminClient();
  // A student with no end date of their own holds it without one, or till the package's last day.
  const lastDay = lastDayAhead(pkg.validTill);
  const open = lastDay === null ? null : new Date(lastDay).toISOString();
  let given = 0;
  for (let i = 0; i < students.length; i += 200) {
    const rows = students.slice(i, i + 200).map((s) => ({
      user_id: s.id,
      package_id: pkg.id,
      source: "institute",
      expires_at: s.validUntil ? new Date(`${s.validUntil}T23:59:59+05:30`).toISOString() : open,
      order_id: null,
      note,
    }));
    // A student who already holds the package is skipped, not an error:
    // one such row must not stop the whole batch.
    const { data, error } = await supabase.from("enrollments").upsert(rows, { onConflict: "user_id,package_id", ignoreDuplicates: true }).select("id");
    if (error) throw new Error(error.message);
    given += data?.length ?? 0;
  }
  return given;
}
