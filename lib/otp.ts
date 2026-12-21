import { createHmac, randomInt } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * One-time codes by SMS, for making an account and for a forgotten
 * password. Signing in never sends one.
 *
 * Off until the SMS service's key and template are set in the server's
 * environment: without them sign-up works as it always has, and the
 * forgotten-password link goes to the team on WhatsApp.
 *
 * Every code is money, so the limits live in the database
 * (supabase/otp.sql), counted under a lock.
 */
export type OtpPurpose = "signup" | "reset";

const TTL_SEC = 300;
const MAX_TRIES = 5;
/** Codes one number may be sent: in an hour, in a day. */
const PHONE_HOUR = 3;
const PHONE_DAY = 6;
/** Codes one connection may ask for in an hour: a hostel shares one. */
const IP_HOUR = 15;
/** The portal's codes in a day, whatever happens: the ceiling on the bill. */
const DAY_CAP = Math.max(1, Number(process.env.OTP_DAILY_CAP) || 2000);

export function otpOn(): boolean {
  return Boolean(process.env.MSG91_AUTH_KEY && process.env.MSG91_OTP_TEMPLATE_ID);
}

/** The code is kept only as this: useless without the server's secret. */
function hashOf(phone: string, purpose: OtpPurpose, code: string): string {
  const secret = process.env.OTP_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY || "";
  return createHmac("sha256", secret).update(`${purpose}:${phone}:${code}`).digest("hex");
}

async function sendSms(phone: string, code: string): Promise<boolean> {
  const url = new URL("https://control.msg91.com/api/v5/otp");
  url.searchParams.set("template_id", process.env.MSG91_OTP_TEMPLATE_ID as string);
  url.searchParams.set("mobile", `91${phone}`);
  url.searchParams.set("otp", code);
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { authkey: process.env.MSG91_AUTH_KEY as string, "content-type": "application/json" },
      body: "{}",
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    const body = (await res.json().catch(() => null)) as { type?: string } | null;
    return res.ok && body?.type === "success";
  } catch {
    return false;
  }
}

export type OtpSent = { ok: true } | { ok: false; error: string };

/** Sends a fresh code to the number, if the limits allow one. */
export async function sendOtp(phone: string, purpose: OtpPurpose, ip: string): Promise<OtpSent> {
  const code = String(randomInt(0, 1000000)).padStart(6, "0");
  const hash = hashOf(phone, purpose, code);
  const admin = createAdminClient();
  const { data, error } = await admin.rpc("otp_issue", {
    p_phone: phone,
    p_purpose: purpose,
    p_hash: hash,
    p_ip: ip,
    p_ttl_sec: TTL_SEC,
    p_phone_hour: PHONE_HOUR,
    p_phone_day: PHONE_DAY,
    p_ip_hour: IP_HOUR,
    p_day_cap: DAY_CAP,
  });
  if (error) return { ok: false, error: "Could not send the OTP just now. Try again in a moment." };
  if (data === "wait") return { ok: false, error: "An OTP was sent to this number a moment ago. Wait a minute before asking for another." };
  if (data === "phone") return { ok: false, error: "Too many OTPs for this number. Try again after an hour, or message our team on WhatsApp." };
  if (data === "ip") return { ok: false, error: "Too many OTPs from this connection. Try again after an hour." };
  if (data !== "ok") return { ok: false, error: "OTPs are not available right now. Message our team on WhatsApp." };

  if (!(await sendSms(phone, code))) {
    // Not sent: the row goes, so it neither counts nor can be guessed at.
    await admin.from("phone_otps").delete().eq("phone", phone).eq("code_hash", hash);
    return { ok: false, error: "The SMS could not be sent. Check the number and try again." };
  }
  return { ok: true };
}

export type OtpChecked = { ok: true } | { ok: false; error: string };

/** True once for the right code; a wrong one costs a try. */
export async function checkOtp(phone: string, purpose: OtpPurpose, typed: string): Promise<OtpChecked> {
  const code = typed.replace(/\D/g, "");
  if (code.length !== 6) return { ok: false, error: "Enter the 6-digit OTP sent to your mobile number." };
  const { data, error } = await createAdminClient().rpc("otp_check", {
    p_phone: phone,
    p_purpose: purpose,
    p_hash: hashOf(phone, purpose, code),
    p_max_tries: MAX_TRIES,
  });
  if (error) return { ok: false, error: "Could not check the OTP just now. Try again in a moment." };
  if (data === "ok") return { ok: true };
  if (data === "wrong") return { ok: false, error: "That OTP is not right. Check the SMS and try again." };
  if (data === "locked") return { ok: false, error: "Too many wrong OTPs. Ask for a new one." };
  return { ok: false, error: "This OTP is used or out of time. Ask for a new one." };
}
