"use server";

import { requireUser } from "@/lib/auth";
import { loadPackage, onSale } from "@/lib/packages";
import { createOrder, loadOrder, setGatewayOrder, settleFromGateway, settlePaidOrder } from "@/lib/orders";
import { captureRazorpayPayment, createRazorpayOrder, razorpayKeyId, verifyPaymentSignature } from "@/lib/razorpay";
import { onlineBuyingFor } from "@/lib/payments";
import { logAction } from "@/lib/audit";
import { applyCoupon } from "@/lib/coupons";

export type CheckoutStart =
  | { ok: true; orderId: string; gatewayOrderId: string; amountInr: number; keyId: string; name: string; phone: string; packageName: string }
  | { ok: false; error: string };

/** Makes the order, here and at Razorpay, and hands the checkout what it needs. */
export async function startCheckout(slug: string, couponCode = ""): Promise<CheckoutStart> {
  const who = await requireUser(`/packages`);
  if (!(await onlineBuyingFor(who.role))) return { ok: false, error: "Online payment is not switched on yet. Pay at the office or on WhatsApp." };
  const pkg = await loadPackage(slug);
  // Not on sale: unpublished, or its last day has gone by.
  if (!pkg || !onSale(pkg)) return { ok: false, error: "This package is not on sale." };
  // The code is checked again here: the price the student saw is not trusted.
  let amountInr = pkg.priceInr;
  let discountInr = 0;
  let code: string | null = null;
  if (couponCode.trim()) {
    const applied = await applyCoupon(couponCode, pkg);
    if (!applied.ok) return { ok: false, error: applied.error };
    amountInr = applied.price;
    discountInr = applied.discount;
    code = applied.coupon.code;
  }
  if (amountInr <= 0) return { ok: false, error: "This package is free with that code; ask at the institute to add it." };
  try {
    const order = await createOrder(who.id, pkg, { amountInr, couponCode: code, discountInr });
    const gw = await createRazorpayOrder(amountInr, order.id, { package: pkg.slug, user: who.id, phone: who.phone, coupon: code ?? "" });
    await setGatewayOrder(order.id, gw.id);
    return {
      ok: true,
      orderId: order.id,
      gatewayOrderId: gw.id,
      amountInr,
      keyId: razorpayKeyId() as string,
      name: who.full_name,
      phone: who.phone,
      packageName: pkg.name,
    };
  } catch (error) {
    console.error("startCheckout", error);
    return { ok: false, error: "Could not start the payment. Try again in a moment, or pay at the office." };
  }
}

export type CheckoutDone = { ok: true } | { ok: false; error: string };

/** The checkout says the payment went through: check its signature, then give the package. */
export async function finishCheckout(input: { orderId: string; gatewayOrderId: string; paymentId: string; signature: string }): Promise<CheckoutDone> {
  const who = await requireUser(`/packages`);
  const order = await loadOrder(input.orderId);
  if (!order || order.userId !== who.id) return { ok: false, error: "This order is not yours." };
  if (order.gatewayOrderId !== input.gatewayOrderId) return { ok: false, error: "The order does not match." };
  if (!verifyPaymentSignature(input.gatewayOrderId, input.paymentId, input.signature)) {
    return { ok: false, error: "The payment could not be verified. If money was taken, it is settled automatically within a few minutes; ask at the office otherwise." };
  }
  // The checkout only authorises the amount; the money moves on capture.
  // Until it has, the package is not given: Razorpay's own capture (the
  // account setting) and the webhook finish the job if this call cannot.
  try {
    await captureRazorpayPayment(input.paymentId, order.amountInr);
  } catch (error) {
    console.error("finishCheckout capture", error);
    // Razorpay may well have captured it itself already (UPI, auto-capture),
    // in which case the refusal means nothing: ask Razorpay, and give the
    // package on its word.
    let settled = false;
    try {
      settled = await settleFromGateway(order);
    } catch (again) {
      console.error("finishCheckout settleFromGateway", again);
    }
    if (!settled) {
      return { ok: false, error: "The payment is approved but not yet confirmed by Razorpay. It settles on its own within a few minutes; if the package has not appeared by then, ask at the office with your payment id." };
    }
    await logAction("Package bought", `${who.full_name} (${who.phone}) · order ${order.id} · settled on Razorpay's word`).catch(() => {});
    return { ok: true };
  }
  try {
    await settlePaidOrder(order, input.paymentId);
    await logAction("Package bought", `${who.full_name} (${who.phone}) · order ${order.id}`).catch(() => {});
    return { ok: true };
  } catch (error) {
    console.error("finishCheckout", error);
    return { ok: false, error: "Paid, but the package could not be added. Ask at the office with your payment id." };
  }
}
