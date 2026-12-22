import { createHmac, randomInt } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { otpSettings } from "@/lib/settings";

/**
 * One-time codes, by SMS or on WhatsApp, for making an account and for a
 * forgotten password. Signing in never sends one.
 *
 * Two ways out, so that one failing does not stop a student: when the
 * way asked for cannot send, the other is tried at once. The admin turns
 * each on or off in the panel (Settings & team); with both off, no code
 * is asked for and sign-up works as it did before.
 *
 * Off until the SMS service's key and the DLT template's ID are set in
 * the server's environment: without them sign-up works as it always has, and the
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

export type OtpChannel = "sms" | "whatsapp";

/** The words of the SMS: they must match the template passed on the DLT portal, letter for letter. {otp} is the code. */
const TEXT = process.env.SMS_OTP_TEXT || "Your OTP for KAUTILYA CLASSES is {otp}. It is valid for 5 minutes. Do not share it with anyone. - KAUTILYA CLASSES";

/** Whether the server holds what each way needs. Says nothing of the keys themselves. */
export function otpReady(): Record<OtpChannel, boolean> {
  return {
    sms: Boolean(process.env.PARKEN_API_KEY && process.env.SMS_OTP_TEMPLATE_ID && TEXT.includes("{otp}")),
    whatsapp: Boolean(process.env.WA_TOKEN && process.env.WA_PHONE_NUMBER_ID && process.env.WA_OTP_TEMPLATE),
  };
}

/** The ways a code can go out right now: set up on the server, and switched on in the panel. SMS first. */
export async function otpChannels(): Promise<OtpChannel[]> {
  const ready = otpReady();
  if (!ready.sms && !ready.whatsapp) return [];
  const on = await otpSettings();
  return (["sms", "whatsapp"] as const).filter((c) => ready[c] && on[c]);
}

/** The code is kept only as this: useless without the server's secret. */
function hashOf(phone: string, purpose: OtpPurpose, code: string): string {
  const secret = process.env.OTP_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY || "";
  return createHmac("sha256", secret).update(`${purpose}:${phone}:${code}`).digest("hex");
}

/**
 * Parken's HTTP API (sms.par-ken.com): one GET, the account's key in
 * the query. It answers a three-digit number for a refusal (101 invalid
 * user, 102 invalid sender ID, ...) and something else when it has
 * taken the message.
 */
async function sendSms(phone: string, code: string): Promise<boolean> {
  const url = new URL("https://sms.par-ken.com/api/smsapi");
  url.searchParams.set("key", process.env.PARKEN_API_KEY as string);
  // 4 is the service's "Trans OTP" route.
  url.searchParams.set("route", process.env.SMS_ROUTE || "4");
  url.searchParams.set("type", "1");
  url.searchParams.set("sender", process.env.SMS_SENDER_ID || "kautly");
  url.searchParams.set("number", phone);
  url.searchParams.set("sms", TEXT.replace("{otp}", code));
  url.searchParams.set("templateid", process.env.SMS_OTP_TEMPLATE_ID as string);
  try {
    const res = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(8000) });
    const body = (await res.text()).trim();
    const refused = !res.ok || body === "" || /^\d{3}$/.test(body) || /\b(err|error|invalid|insufficient|fail)/i.test(body);
    // The answer is kept in the log (never the key, never the code) so a
    // refusal can be looked up in the service's list of error codes.
    if (refused) console.error("otp sms refused:", res.status, body.replace(code, "******").slice(0, 200));
    return !refused;
  } catch {
    console.error("otp sms: no answer from the SMS service");
    return false;
  }
}

/**
 * WhatsApp's Cloud API: the approved "authentication" template, which
 * carries the code in its body and in its copy-code button.
 */
async function sendWhatsApp(phone: string, code: string): Promise<boolean> {
  const version = process.env.WA_API_VERSION || "v21.0";
  try {
    const res = await fetch(`https://graph.facebook.com/${version}/${process.env.WA_PHONE_NUMBER_ID}/messages`, {
      method: "POST",
      headers: { authorization: `Bearer ${process.env.WA_TOKEN}`, "content-type": "application/json" },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        to: `91${phone}`,
        type: "template",
        template: {
          name: process.env.WA_OTP_TEMPLATE,
          language: { code: process.env.WA_OTP_LANG || "en" },
          components: [
            { type: "body", parameters: [{ type: "text", text: code }] },
            { type: "button", sub_type: "url", index: "0", parameters: [{ type: "text", text: code }] },
          ],
        },
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    const body = (await res.json().catch(() => null)) as { messages?: { id?: string }[]; error?: { code?: number; message?: string } } | null;
    const sent = res.ok && Boolean(body?.messages?.[0]?.id);
    if (!sent) console.error("otp whatsapp refused:", res.status, body?.error?.code ?? "", String(body?.error?.message ?? "").replace(code, "******").slice(0, 200));
    return sent;
  } catch {
    console.error("otp whatsapp: no answer from WhatsApp");
    return false;
  }
}

const SENDERS: Record<OtpChannel, (phone: string, code: string) => Promise<boolean>> = { sms: sendSms, whatsapp: sendWhatsApp };

export type OtpSent = { ok: true; via: OtpChannel } | { ok: false; error: string };

/**
 * Sends a fresh code to the number, if the limits allow one: by the way
 * asked for when it is open, and by the other if that one cannot send.
 */
export async function sendOtp(phone: string, purpose: OtpPurpose, ip: string, prefer?: string): Promise<OtpSent> {
  const open = await otpChannels();
  if (open.length === 0) return { ok: false, error: "OTPs are not available right now. Message our team on WhatsApp." };
  const order = prefer && open.includes(prefer as OtpChannel) ? [prefer as OtpChannel, ...open.filter((c) => c !== prefer)] : open;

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

  for (const channel of order) {
    if (await SENDERS[channel](phone, code)) return { ok: true, via: channel };
  }
  // Not sent: the row goes, so it neither counts nor can be guessed at.
  await admin.from("phone_otps").delete().eq("phone", phone).eq("code_hash", hash);
  return { ok: false, error: "The OTP could not be sent. Check the number and try again, or message our team on WhatsApp." };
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
  if (data === "wrong") return { ok: false, error: "That OTP is not right. Check the message and try again." };
  if (data === "locked") return { ok: false, error: "Too many wrong OTPs. Ask for a new one." };
  return { ok: false, error: "This OTP is used or out of time. Ask for a new one." };
}
