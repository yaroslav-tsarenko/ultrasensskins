// Checkout currencies and the price list for each. Catalogue prices are kept in
// USD; the EUR and GBP price of an item is set from it with the rate table
// below (cached for an hour) and rounded to the cent. The storefront shows
// exactly this amount and the card is charged exactly this amount in exactly
// this currency: no conversion happens at payment time.

export const CHECKOUT_CURRENCIES = ["EUR", "USD", "GBP"] as const;
export type CheckoutCurrency = (typeof CHECKOUT_CURRENCIES)[number];

export function isCheckoutCurrency(v: unknown): v is CheckoutCurrency {
  return typeof v === "string" && (CHECKOUT_CURRENCIES as readonly string[]).includes(v);
}

/** EUR-based multipliers: rates[X] converts EUR -> X (rates.EUR === 1). */
export type Rates = Record<CheckoutCurrency, number>;

const FALLBACK: Rates = { EUR: 1, USD: 1.08, GBP: 0.85 };
const CACHE_MS = 60 * 60 * 1000;
let cache: { rates: Rates; at: number } | null = null;

export async function getRates(): Promise<Rates> {
  if (cache && Date.now() - cache.at < CACHE_MS) return cache.rates;
  try {
    const res = await fetch("https://api.frankfurter.dev/v1/latest?base=EUR&symbols=USD,GBP", {
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) throw new Error(`rates ${res.status}`);
    const data = (await res.json()) as { rates?: { USD?: number; GBP?: number } };
    const usd = Number(data.rates?.USD);
    const gbp = Number(data.rates?.GBP);
    if (!(usd > 0) || !(gbp > 0)) throw new Error("rates malformed");
    cache = { rates: { EUR: 1, USD: usd, GBP: gbp }, at: Date.now() };
    return cache.rates;
  } catch {
    return cache?.rates ?? FALLBACK;
  }
}

/** Price of a USD-listed item in the given checkout currency (2 dp). */
export function priceIn(usdAmount: number, currency: CheckoutCurrency, rates: Rates): number {
  const v = currency === "USD" ? usdAmount : (usdAmount * rates[currency]) / rates.USD;
  return Math.round(v * 100) / 100;
}
