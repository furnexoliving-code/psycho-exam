"use server";

import { headers } from "next/headers";
import { createAdminClient } from "@/lib/supabase/admin";
import { isValidPhone, normalisePhone } from "@/lib/phone";
import { clearFailures } from "@/lib/login-guard";
import { logAction } from "@/lib/audit";
import { checkOtp, otpChannels, sendOtp, type OtpChannel } from "@/lib/otp";

/**
 * otp: the form now asks for the code and the new password. done: the
 * password is changed.
 */
export type ResetResult = { ok: true } | { ok: false; error: string; otp?: boolean; via?: OtpChannel };

/** The student's account behind a number, if there is one. The team's own accounts are not reset by SMS. */
async function studentId(phone: string): Promise<string | null> {
  const { data } = await createAdminClient().from("profiles").select("id, role").eq("phone", phone).eq("role", "student").limit(1);
  return data && data.length > 0 ? (data[0].id as string) : null;
}

/**
 * A forgotten password, set again by the student: a code goes to the
 * mobile number, and the code with a new password changes it. Sent
 * twice, as the sign-up form is: once for the code, once with it.
 */
export async function resetPassword(_prev: ResetResult | null, formData: FormData): Promise<ResetResult> {
  if ((await otpChannels()).length === 0) return { ok: false, error: "Password reset by OTP is not available. Message our team on WhatsApp." };
  if (String(formData.get("website") ?? "")) return { ok: false, error: "Could not reset the password." };

  const raw = String(formData.get("phone") ?? "");
  if (!isValidPhone(raw)) return { ok: false, error: "Enter your 10-digit mobile number." };
  const phone = normalisePhone(raw);
  const typed = String(formData.get("otp") ?? "").trim();

  if (!typed || formData.get("resend")) {
    const id = await studentId(phone);
    const asked = String(formData.get("channel") ?? formData.get("resend") ?? "");
    let via: OtpChannel | undefined = asked === "sms" || asked === "whatsapp" ? asked : undefined;
    if (id) {
      const ip = ((await headers()).get("x-forwarded-for") ?? "").split(",")[0].trim();
      const sent = await sendOtp(phone, "reset", ip, asked);
      if (!sent.ok) return { ok: false, error: sent.error, otp: /moment ago/.test(sent.error) };
      via = sent.via;
    }
    // The same answer whether or not the number has an account: a
    // stranger learns nothing from it, and no SMS is paid for.
    return { ok: false, error: "", otp: true, via };
  }

  const password = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirm") ?? "");
  if (password.length < 6) return { ok: false, error: "The new password must be at least 6 characters.", otp: true };
  if (password !== confirm) return { ok: false, error: "The two passwords do not match.", otp: true };

  const checked = await checkOtp(phone, "reset", typed);
  if (!checked.ok) return { ok: false, error: checked.error, otp: true };

  const id = await studentId(phone);
  if (!id) return { ok: false, error: "Could not reset the password. Message our team on WhatsApp." };
  const admin = createAdminClient();
  const { error } = await admin.auth.admin.updateUserById(id, { password });
  if (error) return { ok: false, error: "Could not set the new password. Ask for a new OTP and try again." };

  // Whoever was signed in with the old password is signed out: a new
  // device stamp matches no device until the student signs in again.
  await Promise.all([
    Promise.resolve(admin.from("profiles").update({ session_id: crypto.randomUUID() }).eq("id", id)).catch(() => {}),
    clearFailures(phone).catch(() => {}),
    logAction("Password reset by OTP", phone),
  ]);
  return { ok: true };
}
