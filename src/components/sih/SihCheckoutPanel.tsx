"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle, Loader2, Lock } from "lucide-react";
import { TradeUrlForm } from "@/components/account/TradeUrlForm/TradeUrlForm";
import { useCurrency, type Currency } from "@/providers/CurrencyProvider";
import { formatPrice } from "@/lib/utils/format-price";
import { ALL_COUNTRY_OPTIONS } from "@/lib/countries";
import { isRestrictedCountry, RESTRICTED_COUNTRY_SHORT } from "@/lib/restricted-countries";
import { brand } from "@/lib/brand";
import {
  TERMS_CONSENT_TEXT,
  DIGITAL_CONTENT_CONSENT_TEXT,
  DELIVERY_ESTIMATE_TEXT,
} from "@/lib/checkout-consent";

const CURRENCIES: Currency[] = ["EUR", "USD", "GBP"];
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface Summary {
  quote: { amount: number; currency: Currency; available: boolean };
  hasEmail: boolean;
  steam: { personaName: string | null; avatar: string | null; tradeUrl: string | null; tradeUrlVerified: boolean } | null;
  ipCountry: string | null;
}

export function SihCheckoutPanel({ marketHashName, itemName }: { marketHashName: string; itemName: string }) {
  const { currency, setCurrency } = useCurrency();
  const [summary, setSummary] = useState<Summary | null>(null);
  const [loadedFor, setLoadedFor] = useState<Currency | null>(null);
  const [tradeUrl, setTradeUrl] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [country, setCountry] = useState("");
  const [terms, setTerms] = useState(false);
  const [digital, setDigital] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const loading = loadedFor !== currency;

  useEffect(() => {
    let cancelled = false;
    fetch(
      `/api/sih/checkout?marketHashName=${encodeURIComponent(marketHashName)}&currency=${currency}`,
      { cache: "no-store" },
    )
      .then((res) => res.json() as Promise<Summary>)
      .then((data) => {
        if (cancelled) return;
        setSummary(data);
        setTradeUrl(data.steam?.tradeUrlVerified ? data.steam.tradeUrl : null);
        setCountry((c) => c || (data.ipCountry && !isRestrictedCountry(data.ipCountry) ? data.ipCountry : ""));
        setLoadedFor(currency);
      })
      .catch(() => {
        if (!cancelled) setError("Could not load checkout. Please refresh the page.");
      });
    return () => {
      cancelled = true;
    };
  }, [marketHashName, currency]);

  const quote = summary?.quote;
  const restricted = isRestrictedCountry(country) || isRestrictedCountry(summary?.ipCountry);
  const needsEmail = summary ? !summary.hasEmail : false;
  const emailOk = !needsEmail || EMAIL_RE.test(email.trim());
  const ready =
    !!quote?.available && quote.currency === currency && !!tradeUrl && !!country && !restricted && emailOk && terms && digital;

  async function pay() {
    if (!quote || !ready) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/sih/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          marketHashName,
          currency: quote.currency,
          expectedAmount: quote.amount,
          country,
          email: needsEmail ? email.trim() : null,
          termsAccepted: terms,
          digitalContentConsent: digital,
        }),
      });
      const data = (await res.json()) as {
        paymentUrl?: string;
        error?: string;
        code?: string;
        quote?: Summary["quote"];
      };
      if (res.ok && data.paymentUrl) {
        window.location.href = data.paymentUrl;
        return;
      }
      if (data.code === "price_changed" && data.quote && summary) {
        setSummary({ ...summary, quote: data.quote });
        setNotice(
          `The price changed to ${formatPrice(data.quote.amount, data.quote.currency)}. Review the new total and press Pay again to approve it.`,
        );
      } else {
        setError(data.error ?? "Unable to start checkout. Please try again.");
      }
    } catch {
      setError("Network error. Please try again.");
    }
    setBusy(false);
  }

  if (loading && !summary) {
    return (
      <div className="mt-6 flex items-center gap-2 text-sm text-[color:var(--color-text-tertiary)]">
        <Loader2 className="h-4 w-4 animate-spin" /> Loading checkout…
      </div>
    );
  }

  return (
    <section
      id="checkout"
      aria-label="Checkout"
      className="metal-stroke mt-6 rounded-2xl bg-[color:var(--color-bg-elevated)] p-5"
      data-testid="sih-checkout"
    >
      <h2 className="font-display text-lg font-bold text-[color:var(--color-text)]">Checkout</h2>

      {/* 1. Delivery */}
      <div className="mt-4">
        <p className="text-xs font-semibold uppercase tracking-wide text-[color:var(--color-text-tertiary)]">
          1 · Delivery to your Steam account
        </p>
        <p className="mt-1 text-sm text-[color:var(--color-text)]">
          {summary?.steam?.personaName || "Your linked Steam account"}
        </p>
        <div className="mt-2">
          <TradeUrlForm compact initialTradeUrl={tradeUrl} onSaved={setTradeUrl} />
        </div>
      </div>

      {/* 2. Buyer details */}
      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-[color:var(--color-text-tertiary)]">2 · Your details</p>
        </div>
        <label className="block text-sm">
          <span className="mb-1 block font-medium text-[color:var(--color-text-secondary)]">Country of residence</span>
          <select
            value={country}
            onChange={(e) => setCountry(e.target.value)}
            className="w-full rounded-lg border border-[color:var(--color-line)] bg-[color:var(--color-bg-elevated)] px-3 py-2.5 text-sm text-[color:var(--color-text)]"
            required
          >
            <option value="">Select country…</option>
            {ALL_COUNTRY_OPTIONS.map((c) => (
              <option key={c.code} value={c.code}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        {needsEmail && (
          <label className="block text-sm">
            <span className="mb-1 block font-medium text-[color:var(--color-text-secondary)]">Email for order confirmation</span>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              placeholder="you@example.com"
              className="w-full rounded-lg border border-[color:var(--color-line)] bg-[color:var(--color-bg-elevated)] px-3 py-2.5 text-sm text-[color:var(--color-text)]"
            />
          </label>
        )}
        {restricted && (
          <p className="flex items-start gap-1.5 text-sm text-[color:var(--color-danger)] sm:col-span-2" role="alert">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              {RESTRICTED_COUNTRY_SHORT}{" "}
              See our{" "}
              <Link href="/policies/acceptable-use" className="underline">
                Acceptable Use and Restricted Countries Policy
              </Link>
              .
            </span>
          </p>
        )}
      </div>

      {/* 3. Total */}
      <div className="mt-5">
        <p className="text-xs font-semibold uppercase tracking-wide text-[color:var(--color-text-tertiary)]">3 · Total</p>
        <div className="mt-2 flex flex-wrap items-center gap-2" role="radiogroup" aria-label="Currency">
          {CURRENCIES.map((c) => (
            <button
              key={c}
              type="button"
              role="radio"
              aria-checked={currency === c}
              onClick={() => setCurrency(c)}
              className={`h-8 rounded-lg border px-3 text-xs font-bold transition ${
                currency === c
                  ? "border-[color:var(--color-primary)] bg-[color:var(--color-primary-tint)] text-[color:var(--color-primary)]"
                  : "border-[color:var(--color-line)] text-[color:var(--color-text-secondary)] hover:border-[color:var(--color-primary)]"
              }`}
            >
              {c}
            </button>
          ))}
        </div>
        <div className="mt-3 flex items-baseline justify-between gap-3 rounded-lg bg-[color:var(--color-bg-secondary)] px-4 py-3">
          <span className="text-sm text-[color:var(--color-text-secondary)]">
            {itemName}
            <span className="block text-xs text-[color:var(--color-text-tertiary)]">Total incl. VAT and all mandatory charges</span>
          </span>
          <span className="tnum text-xl font-bold text-[color:var(--color-text)]" data-testid="checkout-total">
            {quote && quote.currency === currency && !loading ? formatPrice(quote.amount, quote.currency) : "…"}
          </span>
        </div>
        <p className="mt-2 text-xs leading-relaxed text-[color:var(--color-text-tertiary)]">
          Charged in {currency}, exactly the amount shown. We apply no currency conversion; if your card account uses
          another currency, your card issuer may convert it at its own rate. {DELIVERY_ESTIMATE_TEXT}
        </p>
      </div>

      {/* 4. Confirmations: two separate, unticked boxes */}
      <div className="mt-5 flex flex-col gap-3">
        <p className="text-xs font-semibold uppercase tracking-wide text-[color:var(--color-text-tertiary)]">4 · Confirm</p>
        <label className="flex items-start gap-2.5 text-sm leading-relaxed text-[color:var(--color-text-secondary)]">
          <input
            type="checkbox"
            checked={terms}
            onChange={(e) => setTerms(e.target.checked)}
            className="mt-1 h-4 w-4 shrink-0 accent-[color:var(--color-primary)]"
            data-testid="consent-terms"
          />
          <span>
            {TERMS_CONSENT_TEXT}{" "}
            <span className="whitespace-nowrap">
              (<Link href="/policies/terms" target="_blank" className="underline">Terms</Link>,{" "}
              <Link href="/policies/returns" target="_blank" className="underline">Refunds</Link>,{" "}
              <Link href="/policies/privacy" target="_blank" className="underline">Privacy</Link>)
            </span>
          </span>
        </label>
        <label className="flex items-start gap-2.5 text-sm leading-relaxed text-[color:var(--color-text-secondary)]">
          <input
            type="checkbox"
            checked={digital}
            onChange={(e) => setDigital(e.target.checked)}
            className="mt-1 h-4 w-4 shrink-0 accent-[color:var(--color-primary)]"
            data-testid="consent-digital"
          />
          <span>{DIGITAL_CONTENT_CONSENT_TEXT}</span>
        </label>
        <p className="text-xs text-[color:var(--color-text-tertiary)]">
          We send you a confirmation of these choices with your order confirmation by email.
        </p>
      </div>

      {notice && (
        <p className="mt-4 flex items-start gap-1.5 rounded-lg border border-[color:var(--color-warning)]/50 bg-[color:var(--color-warning)]/10 px-3 py-2 text-sm text-[color:var(--color-text)]" role="status">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[color:var(--color-warning)]" /> {notice}
        </p>
      )}
      {error && (
        <p className="mt-4 flex items-start gap-1.5 text-sm text-[color:var(--color-danger)]" role="alert">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /> {error}
        </p>
      )}
      {quote && !quote.available && (
        <p className="mt-4 text-sm text-[color:var(--color-danger)]">This item is currently unavailable, so it cannot be purchased.</p>
      )}

      <button
        type="button"
        onClick={pay}
        disabled={!ready || busy || loading}
        className="mt-5 inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[color:var(--color-primary)] px-6 text-sm font-semibold text-[color:var(--color-primary-fg)] shadow-[var(--shadow-glow-violet)] transition hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-50"
        data-testid="checkout-pay"
      >
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Lock className="h-4 w-4" />}
        {busy
          ? "Starting secure payment…"
          : quote && quote.currency === currency
            ? `Pay ${formatPrice(quote.amount, quote.currency)}`
            : "Pay"}
      </button>
      <p className="mt-2 text-center text-xs text-[color:var(--color-text-tertiary)]">
        Visa or Mastercard on our payment provider&apos;s secure page. Seller: {brand.company.legalName}.
      </p>
    </section>
  );
}
