import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { createSihCheckout, quoteSihCheckout, CheckoutError } from "@/lib/sih/checkout";
import { CHECKOUT_CURRENCIES, isCheckoutCurrency } from "@/lib/payments/currency";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

const bodySchema = z.object({
  marketHashName: z.string().min(1).max(256),
  currency: z.enum(CHECKOUT_CURRENCIES),
  expectedAmount: z.number().positive(),
  country: z.string().length(2),
  email: z.string().max(254).optional().nullable(),
  termsAccepted: z.literal(true),
  digitalContentConsent: z.literal(true),
});

// Very small in-memory throttle: one checkout every few seconds per user, to
// stop double-clicks / rapid retries from spawning duplicate pending orders.
const RATE_MS = 4_000;
const lastAttempt = new Map<string, number>();

function baseUrlFrom(req: Request): string {
  const configured = process.env.APP_URL || process.env.NEXT_PUBLIC_APP_URL;
  if (configured) return configured.replace(/\/$/, "");
  const host = req.headers.get("x-forwarded-host") || req.headers.get("host") || "localhost:3000";
  const proto = req.headers.get("x-forwarded-proto") || "http";
  return `${proto}://${host}`;
}

function clientIp(req: Request): string {
  return (
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    "127.0.0.1"
  );
}

// Country of the connection when the edge/proxy reports it (Cloudflare etc.).
function ipCountry(req: Request): string | null {
  const v = req.headers.get("cf-ipcountry") || req.headers.get("x-vercel-ip-country");
  return v && /^[A-Za-z]{2}$/.test(v) ? v.toUpperCase() : null;
}

// Checkout summary for the item page: exact total in the selected currency,
// plus what the order will be delivered to (Steam account + Trade URL).
export async function GET(req: Request) {
  const url = new URL(req.url);
  const marketHashName = url.searchParams.get("marketHashName") ?? "";
  const currency = url.searchParams.get("currency") ?? "USD";
  if (!marketHashName || marketHashName.length > 256 || !isCheckoutCurrency(currency)) {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
  const quote = await quoteSihCheckout(marketHashName, currency);
  const user = await getSessionUser();
  const steam = user
    ? await prisma.steamAccount.findUnique({
        where: { userId: user.id },
        select: { personaName: true, avatar: true, tradeUrl: true, tradeUrlVerified: true },
      })
    : null;
  return NextResponse.json({
    quote,
    signedIn: !!user,
    hasEmail: !!user?.email,
    steam,
    ipCountry: ipCountry(req),
  });
}

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Please sign in to continue." }, { status: 401 });
  }

  const now = Date.now();
  const prev = lastAttempt.get(user.id) ?? 0;
  if (now - prev < RATE_MS) {
    return NextResponse.json(
      { error: "You're going too fast — please wait a moment and try again." },
      { status: 429 },
    );
  }
  lastAttempt.set(user.id, now);

  let body: z.infer<typeof bodySchema>;
  try {
    body = bodySchema.parse(await req.json());
  } catch {
    lastAttempt.delete(user.id);
    return NextResponse.json(
      { error: "Please complete every checkout step, including both confirmations.", code: "invalid" },
      { status: 400 },
    );
  }

  try {
    const result = await createSihCheckout({
      userId: user.id,
      marketHashName: body.marketHashName,
      currency: body.currency,
      expectedAmount: body.expectedAmount,
      country: body.country,
      ipCountry: ipCountry(req),
      email: body.email ?? null,
      termsAccepted: body.termsAccepted,
      digitalContentConsent: body.digitalContentConsent,
      ip: clientIp(req),
      baseUrl: baseUrlFrom(req),
    });
    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    if (err instanceof CheckoutError) {
      // Nothing was started: let the customer correct and retry right away.
      if (err.code !== "payment_failed") lastAttempt.delete(user.id);
      const status =
        err.code === "unauthenticated" ? 401 :
        err.code === "no_steam" || err.code === "no_trade_url" ? 409 :
        err.code === "item_unavailable" || err.code === "price_unavailable" ? 409 :
        err.code === "price_changed" ? 409 :
        err.code === "restricted_country" ? 403 :
        err.code === "consent_required" || err.code === "email_required" ? 400 :
        502;
      return NextResponse.json(
        { error: err.message, code: err.code, quote: err.quote },
        { status },
      );
    }
    console.error(`[sih-checkout] unexpected error: ${String(err)}`);
    return NextResponse.json({ error: "Checkout failed. Please try again." }, { status: 500 });
  }
}
