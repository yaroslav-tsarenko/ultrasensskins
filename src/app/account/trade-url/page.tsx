"use client";

import { useEffect, useState } from "react";
import { Link2, Check, Loader2 } from "lucide-react";
import { TradeUrlForm } from "@/components/account/TradeUrlForm/TradeUrlForm";

interface SteamStatus {
  steamId64: string;
  personaName: string | null;
  avatar: string | null;
  tradeUrl: string | null;
  tradeUrlVerified: boolean;
}

export default function TradeUrlPage() {
  const [status, setStatus] = useState<SteamStatus | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/account/trade-url")
      .then((r) => (r.ok ? r.json() : { steam: null }))
      .then((data) => setStatus(data.steam ?? null))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="flex items-center gap-2 py-10 text-[color:var(--color-text-tertiary)]">
        <Loader2 size={16} className="animate-spin" /> Loading…
      </div>
    );
  }

  return (
    <div className="max-w-2xl">
      <div className="flex items-center gap-3">
        <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-[color:var(--color-primary-tint)] text-[color:var(--color-primary)]">
          <Link2 size={20} />
        </span>
        <div>
          <h1 className="font-display text-2xl font-bold text-[color:var(--color-text)]">Trade URL</h1>
          <p className="text-sm text-[color:var(--color-text-secondary)]">
            We send purchased skins to this Trade URL as a Steam trade offer.
          </p>
        </div>
      </div>

      {!status ? (
        <div className="mt-5 rounded-xl border border-[color:var(--color-line)] bg-[color:var(--color-bg-elevated)] p-5 text-sm">
          <p className="text-[color:var(--color-text)]">Link your Steam account first to add a Trade URL.</p>
          <a
            href={`/api/auth/steam?link=1&next=${encodeURIComponent("/account/trade-url")}`}
            className="mt-3 inline-flex h-10 items-center justify-center rounded-lg bg-[#171a21] px-4 text-sm font-bold text-white transition hover:brightness-125"
          >
            Sign in through Steam
          </a>
        </div>
      ) : (
        <div className="mt-5 rounded-xl border border-[color:var(--color-line)] bg-[color:var(--color-bg-elevated)] p-5">
          {status.tradeUrlVerified && (
            <div className="mb-4 flex items-center gap-2 text-sm font-semibold text-[color:var(--color-success)]">
              <Check size={16} /> Trade URL saved for {status.personaName || "your Steam account"} — ready to receive skins.
            </div>
          )}
          <TradeUrlForm
            compact
            initialTradeUrl={status.tradeUrlVerified ? status.tradeUrl : null}
            onSaved={(tradeUrl) => setStatus((s) => (s ? { ...s, tradeUrl, tradeUrlVerified: true } : s))}
          />
        </div>
      )}
    </div>
  );
}
