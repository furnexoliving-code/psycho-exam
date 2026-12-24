import { cache } from "react";
import { cookies } from "next/headers";
import { DEVICE_COOKIE } from "@/lib/login-guard";
import { notFound, redirect } from "next/navigation";
import { createClient } from "./supabase/server";
import { indianDay } from "./format-time";

/** True once the validity date is behind today's date in India. */
export function hasExpired(validUntil: string | null | undefined): boolean {
  if (!validUntil) return false;
  return validUntil < indianDay(Date.now());
}

/**
 * Who an account is. Beyond the student and the admin there are helpers,
 * each with their job: staff reset students' passwords, an editor writes
 * and publishes papers and looks after the student accounts, a viewer
 * sees results. None opens the admin's own pages.
 */
export type Role = "student" | "admin" | "staff" | "editor" | "viewer";

export interface Profile {
  id: string;
  full_name: string;
  roll_no: string;
  phone: string;
  role: Role;
  is_active: boolean;
  /** The last day the account may sign in, as YYYY-MM-DD; null for no end. */
  valid_until: string | null;
  /** Where the candidate's photo is kept, in the private bucket; null without one. */
  photo_path: string | null;
  /** When the student was last on the portal, to the hour; null before the column existed. */
  last_seen_at: string | null;
  /** The test series the student says they are preparing for, by slug; absent before the series SQL. */
  prep_exams?: string[] | null;
  /** Their trade, for CBT-2 Part B; absent before the series SQL. */
  trade?: string | null;
}

/**
 * The panel's sections and who may open each. The admin opens everything;
 * a helper opens only the section that is their job. Every page and every
 * action names its section, so the rule lives here once.
 */
export type Section = "admin" | "students" | "papers" | "passwords" | "results";

const SECTION_ROLES: Record<Section, readonly Role[]> = {
  admin: ["admin"],
  // The student accounts: adding them (one, or a pasted list), their
  // details and switches, a package given to or taken from one of them.
  // What touches every student at once, deletes an account, touches a
  // package the student bought, or concerns the team stays in "admin".
  students: ["admin", "editor"],
  papers: ["admin", "editor"],
  passwords: ["admin", "staff"],
  results: ["admin", "viewer"],
};

/** Every role that may enter the panel at all. */
export const PANEL_ROLES: readonly Role[] = ["admin", "staff", "editor", "viewer"];

/** True when this role may open the section. */
export function mayOpen(role: Role, section: Section): boolean {
  return SECTION_ROLES[section].includes(role);
}

/** Where an account lands after signing in, or after passing the second factor. */
export function panelHome(role: Role): string {
  if (role === "staff") return "/admin/passwords";
  if (role === "editor") return "/admin/papers";
  if (role === "viewer") return "/admin/results";
  return "/admin";
}

/** True once the Supabase environment variables are present. */
export function isConfigured(): boolean {
  return missingConfig().length === 0;
}

/** Which environment variables still need setting, for the setup guide. */
export function missingConfig(): string[] {
  const required = [
    "NEXT_PUBLIC_SUPABASE_URL",
    "NEXT_PUBLIC_SUPABASE_ANON_KEY",
    "SUPABASE_SERVICE_ROLE_KEY",
  ];
  return required.filter((name) => !process.env[name]);
}

/**
 * The signed-in user's profile, or null when signed out.
 *
 * An account the institute has switched off counts as signed out here, on
 * every request. The ban at the auth layer only stops NEW sign-ins; a session
 * issued before the switch was flipped stays valid until its token expires,
 * so without this check a switched-off student kept sitting papers — and
 * their attempts kept entering the cohort — for up to an hour.
 */
export async function getProfile(): Promise<Profile | null> {
  const { profile } = await readProfile();
  return profile;
}

interface Session {
  profile: Profile | null;
  inactive: boolean;
  /** True when the account's validity date has passed. */
  expired: boolean;
  /** True when the account was signed in on another device since this one. */
  elsewhere?: boolean;
  /** The session's assurance level: aal2 once a second factor has been passed. */
  aal: string | null;
}

/**
 * One lookup per request. A layout and its page both ask who is signed in,
 * and without this each asked the auth server and the database again.
 *
 * The token is verified here, against the project's public signing key, so
 * a valid session costs no round trip to the auth server. (A project still
 * on a shared secret is verified by the auth server instead — the same cost
 * as before, never less safe.) A deleted account has no profile row and a
 * switched-off one is refused below, so a token that outlives its account
 * still opens nothing.
 */
const readProfile = cache(async (): Promise<Session> => {
  if (!isConfigured()) return { profile: null, inactive: false, expired: false, aal: null };

  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims?.sub) return { profile: null, inactive: false, expired: false, aal: null };

  // Every column rather than a list: a column added by a later schema file
  // (photo_path, valid_until) must not lock everyone out of a database the
  // file has not been run on yet. The ones not there yet read as absent.
  const { data: row } = await supabase.from("profiles").select("*").eq("id", claims.sub).single();

  const profile = row
    ? ({ valid_until: null, photo_path: null, last_seen_at: null, ...(row as Record<string, unknown>) } as Profile)
    : null;
  const aal = typeof claims.aal === "string" ? claims.aal : "aal1";
  if (!profile) return { profile: null, inactive: false, expired: false, aal };
  if (profile.is_active === false) return { profile: null, inactive: true, expired: false, aal };
  // Accounts carry no end date for now: every Kautilya student has the
  // portal as long as the account is on. A paid batch or test series,
  // when it comes, will carry its own validity.
  // One device at a time: a student's sign-in stamps the account with the
  // device's id, and a request carrying another id, or none, is signed
  // out. An account never stamped (signed in before this existed) is left
  // alone until its next sign-in.
  const stamp = (row as Record<string, unknown>).session_id;
  if (profile.role === "student" && typeof stamp === "string" && stamp) {
    const mine = (await cookies()).get(DEVICE_COOKIE)?.value ?? null;
    if (mine !== stamp) return { profile: null, inactive: false, expired: false, elsewhere: true, aal };
  }
  return { profile, inactive: false, expired: false, aal };
});

/**
 * Who the request's token says is signed in, with no profile lookup: for
 * the autosave, which runs every minute and only ever writes the
 * caller's own open sitting. A switched-off or elsewhere-signed-in account
 * can at most keep saving its own sheet until the token runs out; the
 * pages, which decide what may be seen, keep the full check.
 */
export async function signedInUserId(): Promise<string | null> {
  if (!isConfigured()) return null;
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const sub = data?.claims?.sub;
  return typeof sub === "string" && sub ? sub : null;
}

/**
 * Sends signed-out visitors to the login page. A switched-off account is told
 * so there, rather than shown a login form that will refuse it without saying
 * why.
 */
export async function requireUser(next = "/dashboard"): Promise<Profile> {
  const { profile, inactive, expired, elsewhere } = await readProfile();
  if (inactive) redirect("/login?error=inactive");
  if (expired) redirect("/login?error=expired");
  if (elsewhere) redirect("/auth/elsewhere");
  if (!profile) redirect(`/login?next=${encodeURIComponent(next)}`);
  await touchLastSeen(profile);
  return profile;
}

/**
 * Any panel account, by role alone — the first of the two locks. Only the
 * pages that SET UP or PASS the second lock use this; everything else names
 * its section and uses requireSection below.
 *
 * A signed-in student who types /admin gets a plain "not found". Nothing links
 * to the panel, and a redirect that said "not an admin" would confirm to a
 * curious student that the panel exists at that address.
 */
export async function requirePanelRole(next = "/admin"): Promise<Profile> {
  const profile = await requireUser(next);
  if (!PANEL_ROLES.includes(profile.role)) notFound();
  return profile;
}

/**
 * Guards one section of the panel: a role that may open it AND a second
 * factor passed in this session. This runs on the server on every panel
 * page and inside every panel action — the middleware redirect is only a
 * convenience, never the real check.
 *
 * A password can be guessed, phished or reused; the six-digit code from the
 * account holder's own phone cannot. One who has not set the factor up yet
 * is sent to do so; one who has, but has not passed it in this session, is
 * sent to enter the code. Until then the section — and every action behind
 * it — is closed.
 *
 * A helper who types the address of a section that is not theirs gets the
 * same "not found" a student would: the panel never confirms what else it
 * holds.
 */
export async function requireSection(section: Section, next?: string): Promise<Profile> {
  const profile = await requirePanelRole(next ?? "/admin");
  if (!mayOpen(profile.role, section)) notFound();

  const back = next ?? panelHome(profile.role);
  const { enrolled, passed } = await secondFactor();
  if (!enrolled) redirect(`/admin/setup-2fa?next=${encodeURIComponent(back)}`);
  if (!passed) redirect(`/admin/verify?next=${encodeURIComponent(back)}`);
  return profile;
}

/**
 * The panel's frame, shared by every section: any panel role, and the
 * second factor passed. Which section the account may open is each page's
 * own check — a request can ask for a page without its layout.
 */
export async function requirePanel(): Promise<Profile> {
  const profile = await requirePanelRole("/admin");
  const back = panelHome(profile.role);
  const { enrolled, passed } = await secondFactor();
  if (!enrolled) redirect(`/admin/setup-2fa?next=${encodeURIComponent(back)}`);
  if (!passed) redirect(`/admin/verify?next=${encodeURIComponent(back)}`);
  return profile;
}

/** The admin alone: deleting an account, a package for all or a bought one, results, the team, deleting a paper. */
export async function requireAdmin(next = "/admin"): Promise<Profile> {
  return requireSection("admin", next);
}

/** The admin or an editor: writing papers. */
export async function requireEditor(next = "/admin/papers"): Promise<Profile> {
  return requireSection("papers", next);
}

/** The admin or an editor: the student accounts, one at a time. */
export async function requireStudents(next = "/admin/students"): Promise<Profile> {
  return requireSection("students", next);
}

/** The admin or a result viewer: results, never accounts or papers. */
export async function requireResults(next = "/admin/results"): Promise<Profile> {
  return requireSection("results", next);
}

/** The admin or staff: resetting a student's password. */
export async function requireStaff(next = "/admin/passwords"): Promise<Profile> {
  return requireSection("passwords", next);
}

export interface SecondFactor {
  /** A verified authenticator is on the account. */
  enrolled: boolean;
  /** This session has passed it. */
  passed: boolean;
}

/**
 * Where the admin stands with the second factor. The list of factors comes
 * from the auth server — one call per request, for admins only.
 */
export const secondFactor = cache(async (): Promise<SecondFactor> => {
  const { aal } = await readProfile();
  const supabase = await createClient();
  const { data, error } = await supabase.auth.mfa.listFactors();
  // Fail closed, and say so: an auth-server hiccup read as "not enrolled"
  // would send an enrolled admin into a set-up the server then refuses.
  if (error || !data) {
    throw new Error(`Could not check the authenticator: ${error?.message ?? "no answer"}`);
  }
  const enrolled = data.all.some((factor) => factor.status === "verified");
  return { enrolled, passed: enrolled && aal === "aal2" };
});

/**
 * True only for an admin or editor who has passed the second factor in this
 * session. Anything that hands them more than a student gets — a draft
 * paper to preview, a marking with no sitting behind it — asks this, never
 * the role alone.
 */
export async function isVerifiedEditor(): Promise<boolean> {
  const { profile } = await readProfile();
  if (!profile || !mayOpen(profile.role, "papers")) return false;
  return (await secondFactor()).passed;
}

/**
 * Notes that the student is on the portal, at most once an hour: one small
 * write per student per hour, not one per page. Never the page's problem.
 */
const touched = new Set<string>();
async function touchLastSeen(profile: Profile): Promise<void> {
  if (profile.role !== "student" || touched.has(profile.id)) return;
  const last = profile.last_seen_at ? new Date(profile.last_seen_at).getTime() : 0;
  if (Date.now() - last < 3600000) return;
  touched.add(profile.id);
  try {
    const { createAdminClient } = await import("@/lib/supabase/admin");
    await createAdminClient().from("profiles").update({ last_seen_at: new Date().toISOString() }).eq("id", profile.id);
  } catch {
    // No column yet, or a blip: tried again next hour.
  }
}
