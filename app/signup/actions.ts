"use server";

import { cookies, headers } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isValidPhone, normalisePhone, phoneToEmail } from "@/lib/phone";
import { DEVICE_COOKIE } from "@/lib/login-guard";
import { logAction } from "@/lib/audit";
import { LAUNCH } from "@/lib/launch";
import { checkOtp, otpChannels, sendOtp, type OtpChannel } from "@/lib/otp";
import { cleanPrep, prepChoices } from "@/lib/series/student";

/**
 * otp: the form now asks for the code. sent: a code has just gone out
 * (there is then no error to show).
 */
export type SignUpResult = { ok: true } | { ok: false; error: string; otp?: boolean; sent?: boolean; via?: OtpChannel };

const NAME_RE = /^[\p{L}\p{M} .'-]+$/u;
/** Sign-ups allowed from one address in an hour: enough for a family, not for a script. */
const PER_HOUR = 5;

/**
 * A student makes their own account: name, mobile number, password.
 * With the SMS service set up, the number is proved first: the form is
 * sent once to get a code by SMS, and again with the code. Without it,
 * nothing is sent and the account is made at once. The account starts
 * with no package; the free mock is open, and a package is bought or
 * added by the institute.
 *
 * The account is made with the server's key and marked issued, as the
 * institute's are, so the profile trigger switches it on; the profile
 * records that the student made it themselves.
 */
export async function signUp(_prev: SignUpResult | null, formData: FormData): Promise<SignUpResult> {
  if (!LAUNCH.signup) return { ok: false, error: "Sign-up is not open yet. Accounts are issued by Kautilya Classes: message our team on WhatsApp." };
  // A field people never see; a script filling every field trips it.
  if (String(formData.get("website") ?? "")) return { ok: false, error: "Could not create the account." };

  const fullName = String(formData.get("full_name") ?? "")
    .trim()
    .replace(/\s+/g, " ");
  const phoneRaw = String(formData.get("phone") ?? "");
  const password = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirm") ?? "");

  if (fullName.length < 2 || fullName.length > 60 || !NAME_RE.test(fullName)) return { ok: false, error: "Enter your name as it is on your ID (letters only)." };
  if (!isValidPhone(phoneRaw)) return { ok: false, error: "Enter your 10-digit mobile number. It becomes your login ID." };
  if (password.length < 6) return { ok: false, error: "The password must be at least 6 characters." };
  if (password !== confirm) return { ok: false, error: "The two passwords do not match." };
  const phone = normalisePhone(phoneRaw);

  // "Which exam are you preparing for?": asked only when there is more than
  // one test series, and only an answer the form could have given is kept.
  const choices = formData.get("prep_asked") ? await prepChoices().catch(() => []) : [];
  const picked = formData.getAll("prep").map(String);
  if (choices.length > 0 && picked.length === 0) return { ok: false, error: "Choose the exam you are preparing for. किस परीक्षा की तैयारी है, वह चुनें।" };
  const prep = cleanPrep(choices, picked, String(formData.get("trade") ?? ""));

  const admin = createAdminClient();

  // A few per address per hour.
  const ip = ((await headers()).get("x-forwarded-for") ?? "").split(",")[0].trim() || "unknown";
  try {
    const since = new Date(Date.now() - 3600000).toISOString();
    const { count } = await admin.from("profiles").select("id", { count: "exact", head: true }).eq("signup_ip", ip).gte("created_at", since);
    if ((count ?? 0) >= PER_HOUR) return { ok: false, error: "Too many accounts from this connection. Try again in an hour, or ask at the institute." };
  } catch {
    // Without the column the check is skipped; the account is still made.
  }

  // The number is proved before the account is made: first a code is
  // sent, then the same form comes back with it.
  if ((await otpChannels()).length > 0) {
    const typed = String(formData.get("otp") ?? "").trim();
    if (!typed || formData.get("resend")) {
      const { data: taken } = await admin.from("profiles").select("id").eq("phone", phone).limit(1);
      if (taken && taken.length > 0) {
        return { ok: false, error: "This mobile number already has an account. Sign in instead, or use Forgot password." };
      }
      const sent = await sendOtp(phone, "signup", ip === "unknown" ? "" : ip, String(formData.get("channel") ?? formData.get("resend") ?? ""));
      // A code sent a moment ago is still good: the form goes on to ask for it.
      if (!sent.ok) return { ok: false, error: sent.error, otp: /moment ago/.test(sent.error) };
      return { ok: false, error: "", otp: true, sent: true, via: sent.via };
    }
    const checked = await checkOtp(phone, "signup", typed);
    if (!checked.ok) return { ok: false, error: checked.error, otp: true };
  }

  const { data: created, error } = await admin.auth.admin.createUser({
    email: phoneToEmail(phone),
    password,
    email_confirm: true,
    user_metadata: { full_name: fullName, phone },
    app_metadata: { issued: true, self: true },
  });
  if (error || !created.user) {
    if (error && /already/i.test(error.message)) {
      return { ok: false, error: "This mobile number already has an account. Sign in instead, or ask at the institute for a new password.", otp: false };
    }
    return { ok: false, error: "Could not create the account. Try again in a moment." };
  }

  // The profile write and the sign-in both need only the account, so they
  // go out together rather than one after the other.
  const supabase = await createClient();
  const [, { data: signed, error: signInError }] = await Promise.all([
    admin
      .from("profiles")
      .update({ full_name: fullName, phone, is_active: true, signup_source: "self", signup_ip: ip })
      .eq("id", created.user.id)
      .then(async (r) => {
        // An older database without signup_source / signup_ip: keep the rest.
        if (r.error) await admin.from("profiles").update({ full_name: fullName, phone, is_active: true }).eq("id", created.user.id);
        // What they are preparing for, on its own: a failure here must not cost the account.
        if (prep.exams.length > 0) {
          await Promise.resolve(admin.from("profiles").update({ prep_exams: prep.exams, trade: prep.trade }).eq("id", created.user.id)).catch(() => undefined);
        }
      }),
    supabase.auth.signInWithPassword({ email: phoneToEmail(phone), password }),
  ]);
  if (signInError || !signed.user) return { ok: true };

  // Signed in at once, on this device: the stamp and the audit line together.
  const device = crypto.randomUUID();
  const [stamped] = await Promise.all([
    Promise.resolve(admin.from("profiles").update({ session_id: device }).eq("id", signed.user.id))
      .then((r) => !r.error)
      .catch(() => false),
    logAction("Student signed up", `${fullName} (${phone})`).catch(() => {}),
  ]);
  if (stamped) {
    (await cookies()).set(DEVICE_COOKIE, device, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    });
  }
  return { ok: true };
}
