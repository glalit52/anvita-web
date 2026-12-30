"use client";
import { useEffect, useState } from "react";
import { get, isLive, post } from "./api";
import { load } from "./backend";

export interface BillingInfo {
  razorpay: boolean;
  stripe: boolean;
  currency: string;
  taxRate: number;
  packs: { credits: number; price: number; total: number; discount: number }[];
}

export interface PaymentRow { id: string; provider: string; credits: number; amount: number; currency: string; status: "created" | "paid" | "failed"; createdAt: string; paidAt: string | null }

/** Live mode: payment providers, server-priced packs and payment history. */
export function useBillingInfo() {
  const [info, setInfo] = useState<BillingInfo | null>(null);
  const [payments, setPayments] = useState<PaymentRow[]>([]);
  const refresh = () => {

    get<BillingInfo>("/billing/providers").then(setInfo).catch(() => {});
    get<{ data: PaymentRow[] }>("/billing/payments").then((r) => setPayments(r.data)).catch(() => {});
  };
  useEffect(() => {
    refresh();
    window.addEventListener(BILLING_CHANGED, refresh);
    return () => window.removeEventListener(BILLING_CHANGED, refresh);
  }, []);
  return { info, payments, refresh };
}

declare global {
  interface Window {
    Razorpay?: new (opts: Record<string, unknown>) => { open: () => void; on: (ev: string, fn: (r: { error: { description: string } }) => void) => void };
  }
}

function loadRazorpay(): Promise<void> {
  if (window.Razorpay) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "https://checkout.razorpay.com/v1/checkout.js";
    s.onload = () => resolve();
    s.onerror = () => reject(new Error("Couldn't load Razorpay Checkout"));
    document.body.appendChild(s);
  });
}

export type PayProvider = "razorpay" | "stripe";
export type CheckoutOutcome = "paid" | "pending" | "redirected" | "dismissed";
export interface VerifyResult { kind: "credits" | "subscription"; status: "paid" | "pending" | "failed"; credits?: number; plan?: string }

/** Tell billing widgets on the page to reload (credits, plan, invoices, payments). */
export const BILLING_CHANGED = "medha:billing-changed";
const announce = () => window.dispatchEvent(new Event(BILLING_CHANGED));

async function settled(r: VerifyResult): Promise<CheckoutOutcome> {
  await load.workspace().catch(() => {});
  announce();
  if (r.status === "failed") throw new Error("The payment didn't go through");
  return r.status;
}

/**
 * Buy credits: Razorpay Checkout in-page (UPI, cards, netbanking, wallets) or a redirect to Stripe
 * Checkout. The server confirms every payment with the provider before granting credits.
 */
export async function checkout(credits: number, prefill: { name?: string; email?: string } = {}, provider?: PayProvider): Promise<CheckoutOutcome> {
  const r = await post<{ provider: PayProvider; url?: string; orderId?: string; keyId?: string; amount?: number; currency?: string }>("/billing/checkout", { credits, provider });
  if (r.provider === "stripe") {
    window.location.assign(r.url!);
    return "redirected";
  }
  await loadRazorpay();
  return new Promise((resolve, reject) => {
    const rz = new window.Razorpay!({
      key: r.keyId,
      order_id: r.orderId,
      amount: r.amount,
      currency: r.currency,
      name: "Medha",
      description: `${credits.toLocaleString("en-IN")} credits`,
      prefill,
      theme: { color: "#0066FF" },
      handler: async (resp: { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }) => {
        try {
          resolve(await settled(await post<VerifyResult>("/billing/razorpay/verify", { orderId: resp.razorpay_order_id, paymentId: resp.razorpay_payment_id, signature: resp.razorpay_signature })));
        } catch (e) {
          reject(e);
        }
      },
      modal: { ondismiss: () => resolve("dismissed") },
    });
    rz.on("payment.failed", (f) => reject(new Error(f.error.description)));
    rz.open();
  });
}

/**
 * Change plan. Free / no-provider changes apply at once; paid plans open Razorpay Checkout for the
 * subscription (UPI AutoPay, cards, e-mandate) or redirect to Stripe Checkout. The server confirms
 * the first charge with the provider and activates the plan.
 */
export async function subscribeCheckout(plan: string, interval: "month" | "year", prefill: { name?: string; email?: string } = {}, provider?: PayProvider): Promise<"activated" | "scheduled" | CheckoutOutcome> {
  const r = await post<{ mode: "activated" | "scheduled" | "checkout"; provider?: PayProvider; url?: string; subscriptionId?: string; orderId?: string; amount?: number; currency?: string; keyId?: string }>("/billing/subscribe", { plan, interval, provider });
  if (r.mode !== "checkout") return r.mode;
  if (r.provider === "stripe") {
    window.location.assign(r.url!);
    return "redirected";
  }
  await loadRazorpay();
  const label = `${plan[0].toUpperCase()}${plan.slice(1)} plan`;
  if (r.orderId) {
    // Prepaid: one month or year paid up front (UPI, cards, netbanking, wallets); renewed from the billing page.
    return new Promise((resolve, reject) => {
      const rz = new window.Razorpay!({
        key: r.keyId,
        order_id: r.orderId,
        amount: r.amount,
        currency: r.currency,
        name: "Medha",
        description: `${label} · 1 ${interval}`,
        prefill,
        theme: { color: "#0066FF" },
        handler: async (resp: { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }) => {
          try {
            resolve(await settled(await post<VerifyResult>("/billing/razorpay/plan/verify", { orderId: resp.razorpay_order_id, paymentId: resp.razorpay_payment_id, signature: resp.razorpay_signature })));
          } catch (e) {
            reject(e);
          }
        },
        modal: { ondismiss: () => resolve("dismissed") },
      });
      rz.on("payment.failed", (f) => reject(new Error(f.error.description)));
      rz.open();
    });
  }
  return new Promise((resolve, reject) => {
    const rz = new window.Razorpay!({
      key: r.keyId,
      subscription_id: r.subscriptionId,
      name: "Medha",
      description: `${label} (${interval}ly)`,
      prefill,
      theme: { color: "#0066FF" },
      handler: async (resp: { razorpay_subscription_id: string; razorpay_payment_id: string; razorpay_signature: string }) => {
        try {
          resolve(await settled(await post<VerifyResult>("/billing/razorpay/subscription/verify", { subscriptionId: resp.razorpay_subscription_id ?? r.subscriptionId, paymentId: resp.razorpay_payment_id, signature: resp.razorpay_signature })));
        } catch (e) {
          reject(e);
        }
      },
      modal: { ondismiss: () => resolve("dismissed") },
    });
    rz.on("payment.failed", (f) => reject(new Error(f.error.description)));
    rz.open();
  });
}

/** Stripe Checkout sent the user back with ?session_id=…: confirm it with the server. */
export async function verifyStripeReturn(sessionId: string): Promise<VerifyResult> {
  const r = await post<VerifyResult>("/billing/stripe/verify", { sessionId });
  await load.workspace().catch(() => {});
  announce();
  return r;
}

/** Ask the server to re-check unfinished checkouts (tab closed mid-payment, slow payment methods). */
export async function reconcileBilling(): Promise<number> {
  const r = await post<{ completed: number }>("/billing/reconcile", {});
  if (r.completed > 0) {
    await load.workspace().catch(() => {});
    announce();
  }
  return r.completed;
}
