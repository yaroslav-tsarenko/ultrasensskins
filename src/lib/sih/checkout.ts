import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { env } from "@/lib/env";
import { brand } from "@/lib/brand";
import { TransfermitAPI } from "@/lib/payments/transfermit";
import { sendAlert } from "@/lib/alerts/telegram";
import { sihClient } from "./client";
import { computeSellPrice, round2 } from "./pricing";
import { logSihEvent, applySihOrderObject } from "./orders";
import { SihError, userMessageForSih } from "./errors";
import { getRates, priceIn, type CheckoutCurrency } from "@/lib/payments/currency";
import {
  isRestrictedCountry,
  RESTRICTED_COUNTRY_MESSAGE,
} from "@/lib/restricted-countries";
import {
  POLICY_VERSION,
  TERMS_CONSENT_TEXT,
  DIGITAL_CONTENT_CONSENT_TEXT,
} from "@/lib/checkout-consent";

export class CheckoutError extends Error {
  constructor(
    public code:
      | "unauthenticated"
      | "no_steam"
      | "no_trade_url"
      | "item_unavailable"
      | "price_unavailable"
      | "price_changed"
      | "restricted_country"
      | "consent_required"
      | "email_required"
      | "payment_failed",
    message: string,
    public quote?: CheckoutQuote,
  ) {
    super(message);
    this.name = "CheckoutError";
  }
}

// Transfermit rejects names containing digits (validation: ^[a-zA-Z _\W]*$).
// Keep only letters and spaces; fall back to a safe placeholder when empty.
function safeName(raw: string | null | undefined, fallback: string): string {
  const cleaned = (raw ?? "").replace(/[^\p{L} ]/gu, " ").replace(/\s+/g, " ").trim();
  return cleaned || fallback;
}

export interface CheckoutQuote {
  marketHashName: string;
  amount: number;
  currency: CheckoutCurrency;
  available: boolean;
}

/** The exact total (VAT and mandatory charges included) for one item in one currency. */
export async function quoteSihCheckout(
  marketHashName: string,
  currency: CheckoutCurrency,
): Promise<CheckoutQuote> {
  const item = await prisma.sihItem.findUnique({ where: { marketHashName } });
  const available = !!item && item.isAvailable && item.count > 0;
  const rates = await getRates();
  const amount = item ? priceIn(Number(item.sellPrice), currency, rates) : 0;
  return { marketHashName, amount, currency, available };
}

export interface CreateCheckoutParams {
  userId: string;
  marketHashName: string;
  currency: CheckoutCurrency;
  /** The total the customer saw and approved, in `currency`. */
  expectedAmount: number;
  /** Declared country of residence (ISO 3166-1 alpha-2). */
  country: string;
  /** Country of the connection, when the edge reports it. */
  ipCountry?: string | null;
  email?: string | null;
  termsAccepted: boolean;
  digitalContentConsent: boolean;
  ip: string;
  baseUrl: string;
}

export interface CreateCheckoutResult {
  orderId: string;
  paymentUrl: string;
  amount: number;
  currency: string;
}

// Billing address for Transfermit: the customer's saved address, else the
// registered company particulars (Transfermit requires every field).
async function resolveBilling(userId: string) {
  const addr = await prisma.address.findFirst({
    where: { userId },
    orderBy: [{ isDefault: "desc" }, { updatedAt: "desc" }],
  });
  if (addr) {
    return {
      addressLine1: addr.address1,
      addressLine2: addr.address2 || undefined,
      city: addr.city,
      countryCode: addr.country,
      postalCode: addr.postalCode,
      state: addr.province || undefined,
    };
  }
  return {
    addressLine1: brand.company.address.line1,
    addressLine2: brand.company.address.line2 || undefined,
    city: brand.company.address.city,
    countryCode: "GB",
    postalCode: brand.company.address.postcode,
    state: brand.company.address.region || undefined,
  };
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Create an order + start a Transfermit payment, in the currency the customer
// selected, for exactly the amount they approved. Re-confirms the live SIH
// price first: if it moved so that the total would change, nothing is charged
// and the customer is shown the new total to approve again. Never touches
// SIH's create-order here — that happens only after payment succeeds.
export async function createSihCheckout(
  params: CreateCheckoutParams,
): Promise<CreateCheckoutResult> {
  const { userId, marketHashName, currency, expectedAmount, ip, baseUrl } = params;

  if (!params.termsAccepted || !params.digitalContentConsent) {
    throw new CheckoutError(
      "consent_required",
      "Please tick both confirmations before paying.",
    );
  }

  const country = params.country.trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(country)) {
    throw new CheckoutError("restricted_country", "Select your country of residence.");
  }
  if (isRestrictedCountry(country) || isRestrictedCountry(params.ipCountry)) {
    throw new CheckoutError("restricted_country", RESTRICTED_COUNTRY_MESSAGE);
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: { steamAccount: true },
  });
  if (!user) throw new CheckoutError("unauthenticated", "Please sign in to continue.");

  const steam = user.steamAccount;
  if (!steam) throw new CheckoutError("no_steam", "Sign in with Steam first.");
  if (!steam.tradeUrlVerified || !steam.tradeToken || !steam.steamId64) {
    throw new CheckoutError("no_trade_url", "Add your Steam Trade URL first.");
  }

  // An order confirmation must reach the customer: Steam sign-in gives no email.
  let email = user.email;
  if (!email) {
    const given = (params.email ?? "").trim().toLowerCase();
    if (!EMAIL_RE.test(given) || given.length > 254) {
      throw new CheckoutError(
        "email_required",
        "Enter the email address where we should send your order confirmation.",
      );
    }
    email = given;
    const taken = await prisma.user.findUnique({ where: { email }, select: { id: true } });
    if (!taken) {
      await prisma.user.update({ where: { id: userId }, data: { email } }).catch(() => {});
    }
  }

  const item = await prisma.sihItem.findUnique({ where: { marketHashName } });
  if (!item || !item.isAvailable || item.count <= 0) {
    throw new CheckoutError("item_unavailable", "This item is no longer available.");
  }

  // Re-confirm live price/stock at the supplier.
  let liveCost: number;
  let liveCount: number;
  try {
    const min = await sihClient.getMinItem(marketHashName, item.appId);
    if (!min.found || min.price == null || min.count <= 0) {
      throw new CheckoutError("item_unavailable", "This item just went out of stock.");
    }
    liveCost = round2(min.price);
    liveCount = min.count;
  } catch (err) {
    if (err instanceof CheckoutError) throw err;
    throw new CheckoutError(
      "price_unavailable",
      "Could not confirm the live price. Please try again.",
    );
  }

  const storedCost = Number(item.costPrice);
  const grew = liveCost > storedCost * (1 + env.SIH_PRICE_TOLERANCE);

  // Storefront price (USD list price): recompute from live cost when it moved
  // materially, else honor the synced sellPrice the user was shown.
  const costPrice = liveCost;
  const usdPrice = grew ? computeSellPrice(liveCost) : Number(item.sellPrice);
  const margin = round2(usdPrice - costPrice);

  // Keep the catalog row honest if the price/stock moved.
  if (grew || liveCount !== item.count) {
    await prisma.sihItem.update({
      where: { marketHashName },
      data: {
        costPrice: new Prisma.Decimal(costPrice),
        sellPrice: new Prisma.Decimal(usdPrice),
        count: liveCount,
        syncedAt: new Date(),
      },
    });
  }

  const amount = priceIn(usdPrice, currency, await getRates());
  if (Math.abs(amount - expectedAmount) >= 0.005) {
    // Never charge an amount the customer has not approved.
    throw new CheckoutError(
      "price_changed",
      "The price of this item has changed. Please review the new total and confirm again.",
      { marketHashName, amount, currency, available: true },
    );
  }

  const order = await prisma.sihOrder.create({
    data: {
      userId,
      marketHashName,
      shownPrice: new Prisma.Decimal(amount),
      costPrice: new Prisma.Decimal(costPrice),
      margin: new Prisma.Decimal(margin),
      currency,
      status: "awaiting_payment",
      steamId: steam.steamId64,
      tradeToken: steam.tradeToken,
    },
  });
  await logSihEvent({ orderId: order.id, source: "system", toStatus: "awaiting_payment" });
  // Consent record: what the customer confirmed, when, and the exact wording.
  await logSihEvent({
    orderId: order.id,
    source: "checkout",
    payload: {
      type: "checkout_consent",
      at: new Date().toISOString(),
      policyVersion: POLICY_VERSION,
      termsAccepted: true,
      termsText: TERMS_CONSENT_TEXT,
      digitalContentConsent: true,
      digitalContentConsentText: DIGITAL_CONTENT_CONSENT_TEXT,
      country,
      ipCountry: params.ipCountry ?? null,
      currency,
      amount,
      usdListPrice: usdPrice,
      email,
      ip,
    },
  });

  // Start the payment. On any failure the order is discarded (no money moved).
  try {
    const api = new TransfermitAPI();
    const first = safeName(user.firstName || user.name?.split(" ")[0], "Customer");
    const last = safeName(user.lastName || user.name?.split(" ").slice(1).join(" "), "Buyer");
    const billing = await resolveBilling(userId);

    const res = await api.createPayment({
      amount,
      currency,
      referenceId: order.id,
      customer: {
        referenceId: order.id,
        firstName: first,
        lastName: last,
        email,
        phone: user.phone || undefined,
        ip,
      },
      billingAddress: billing,
      returnUrl: `${baseUrl}/my-purchases?order=${order.id}`,
      webhookUrl: `${baseUrl}/api/webhooks/sih-payment`,
    });

    const paymentId = res.result?.id;
    const paymentUrl = res.result?.redirectUrl;
    if (!paymentId || !paymentUrl) {
      throw new Error(res.error || res.message || "Transfermit returned no redirect URL");
    }

    await prisma.sihOrder.update({
      where: { id: order.id },
      data: { paymentProviderId: paymentId },
    });

    return { orderId: order.id, paymentUrl, amount, currency };
  } catch (err) {
    console.error(`[sih-checkout] payment init failed for order ${order.id}: ${String(err)}`);
    // Nothing has been charged; drop the pending order so stock isn't held.
    await prisma.sihOrder.delete({ where: { id: order.id } }).catch(() => {});
    throw new CheckoutError("payment_failed", "Payment could not be started. Please try again.");
  }
}

// Called once the payment webhook confirms funds. Idempotent + single-flight:
// it atomically claims the order (paid -> submitted) so a duplicate webhook /
// retry can never submit to SIH twice. On a SIH failure the order is parked in
// `refund_pending` and an operator is alerted (Transfermit has no refund API).
export async function submitOrderToSih(orderId: string): Promise<void> {
  // Atomic claim: only the caller that flips paid -> submitted proceeds.
  const claim = await prisma.sihOrder.updateMany({
    where: { id: orderId, status: "paid" },
    data: { status: "submitted", submittedAt: new Date() },
  });
  if (claim.count === 0) {
    // Not in `paid` (already submitted, or not paid yet) — nothing to do.
    return;
  }

  const order = await prisma.sihOrder.findUnique({ where: { id: orderId } });
  if (!order) return;

  await logSihEvent({
    orderId,
    source: "payment",
    fromStatus: "paid",
    toStatus: "submitted",
  });

  try {
    const result = await sihClient.createOrder({
      steamId: order.steamId,
      token: order.tradeToken,
      amount: Number(order.costPrice),
      item: order.marketHashName,
      customId: order.id,
    });
    await applySihOrderObject(orderId, result, "system");
  } catch (err) {
    const message =
      err instanceof SihError ? userMessageForSih(err.code) : "unexpected SIH failure";
    await prisma.sihOrder.update({
      where: { id: orderId },
      data: {
        status: "refund_pending",
        sihError: err instanceof SihError ? err.code : String(err),
      },
    });
    await logSihEvent({
      orderId,
      source: "system",
      fromStatus: "submitted",
      toStatus: "refund_pending",
      payload: { error: err instanceof SihError ? err.code : String(err) },
    });
    await sendAlert(
      `SIH order <b>${orderId}</b> failed after payment (${message}). ` +
        `Item: ${order.marketHashName}. Manual refund required — parked as refund_pending.`,
      "critical",
    );
  }
}
