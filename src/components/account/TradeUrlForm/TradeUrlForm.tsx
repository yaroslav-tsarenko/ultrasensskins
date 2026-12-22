"use client";

import { useState } from "react";
import { Check, Loader2, ExternalLink, AlertCircle } from "lucide-react";
import {
  parseTradeUrl,
  TRADE_URL_FORMAT_ERROR,
} from "@/lib/trade-url";

const STEAM_TRADE_URL_PAGE = "https://steamcommunity.com/my/tradeoffers/privacy#trade_offer_access_url";

interface TradeUrlFormProps {
  /** The Trade URL currently saved on the account, if any. */
  initialTradeUrl: string | null;
  onSaved?: (tradeUrl: string) => void;
  /** Tighter layout for inline use (profile card, checkout panel). */
  compact?: boolean;
}

export function TradeUrlForm({ initialTradeUrl, onSaved, compact }: TradeUrlFormProps) {
  const [saved, setSaved] = useState<string | null>(initialTradeUrl);
  const [value, setValue] = useState(initialTradeUrl ?? "");
  const [editing, setEditing] = useState(!initialTradeUrl);
  const [touched, setTouched] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [justSaved, setJustSaved] = useState(false);

  const formatInvalid = value.trim() !== "" && !parseTradeUrl(value);
  const showFormatError = touched && formatInvalid;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTouched(true);
    setError(null);
    setJustSaved(false);
    if (!parseTradeUrl(value)) {
      setError(TRADE_URL_FORMAT_ERROR);
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/account/trade-url", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tradeUrl: value.trim() }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string; tradeUrl?: string };
      if (!res.ok || !data.tradeUrl) {
        setError(data.error || "Could not save your Trade URL. Please try again.");
        return;
      }
      setSaved(data.tradeUrl);
      setValue(data.tradeUrl);
      setEditing(false);
      setJustSaved(true);
      onSaved?.(data.tradeUrl);
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const inputCls =
    "w-full rounded-lg border bg-[color:var(--color-bg-elevated)] px-3 py-2.5 text-sm text-[color:var(--color-text)] placeholder:text-[color:var(--color-text-tertiary)] focus:outline-none focus:ring-2 focus:ring-[color:var(--color-primary)]/20 " +
    (showFormatError
      ? "border-[color:var(--color-danger)]"
      : "border-[color:var(--color-line)] focus:border-[color:var(--color-primary)]");

  if (!editing && saved) {
    return (
      <div className={compact ? "" : "mt-2"} data-testid="trade-url-saved">
        <div className="text-[12px] font-semibold uppercase tracking-wide text-[color:var(--color-text-tertiary)]">
          Steam Trade URL
        </div>
        <div className="mt-1 flex flex-col gap-2 sm:flex-row sm:items-center">
          <code className="min-w-0 flex-1 break-all rounded-lg border border-[color:var(--color-line)] bg-[color:var(--color-bg-secondary)] px-3 py-2 text-[12.5px] text-[color:var(--color-text)]">
            {saved}
          </code>
          <button
            type="button"
            onClick={() => {
              setEditing(true);
              setJustSaved(false);
            }}
            className="inline-flex h-9 shrink-0 items-center justify-center rounded-lg border border-[color:var(--color-line)] px-4 text-sm font-semibold text-[color:var(--color-text)] transition hover:border-[color:var(--color-primary)]"
          >
            Update
          </button>
        </div>
        {justSaved && (
          <p className="mt-2 flex items-center gap-1.5 text-sm font-semibold text-[color:var(--color-success)]">
            <Check size={14} /> Trade URL saved.
          </p>
        )}
      </div>
    );
  }

  return (
    <form onSubmit={submit} className={compact ? "" : "mt-2"} noValidate>
      <label htmlFor="trade-url-input" className="mb-1 block text-sm font-medium text-[color:var(--color-text-secondary)]">
        Steam Trade URL
      </label>
      <input
        id="trade-url-input"
        name="tradeUrl"
        type="url"
        inputMode="url"
        autoComplete="off"
        spellCheck={false}
        value={value}
        onChange={(e) => {
          setValue(e.target.value);
          setError(null);
        }}
        onBlur={() => setTouched(true)}
        placeholder="https://steamcommunity.com/tradeoffer/new/?partner=…&token=…"
        aria-invalid={showFormatError || !!error}
        aria-describedby="trade-url-help"
        className={inputCls}
      />
      <p id="trade-url-help" className="mt-1.5 text-xs text-[color:var(--color-text-tertiary)]">
        Use the Trade URL of the Steam account you signed in with.
      </p>

      {(error || showFormatError) && (
        <div className="mt-2 flex items-start gap-2 rounded-lg border border-[color:var(--color-danger)]/40 bg-[color:var(--color-danger)]/10 px-3 py-2 text-sm text-[color:var(--color-danger)]" role="alert">
          <AlertCircle size={15} className="mt-0.5 shrink-0" />
          {error || TRADE_URL_FORMAT_ERROR}
        </div>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={saving || !value.trim()}
          className="inline-flex h-10 items-center gap-2 rounded-lg bg-[color:var(--color-primary)] px-5 text-sm font-bold text-[color:var(--color-primary-fg)] transition hover:brightness-110 disabled:opacity-50"
        >
          {saving && <Loader2 size={15} className="animate-spin" />}
          {saved ? "Save new Trade URL" : "Save Trade URL"}
        </button>
        {saved && (
          <button
            type="button"
            onClick={() => {
              setValue(saved);
              setEditing(false);
              setError(null);
              setTouched(false);
            }}
            className="text-sm font-semibold text-[color:var(--color-text-secondary)] hover:text-[color:var(--color-text)]"
          >
            Cancel
          </button>
        )}
        <a
          href={STEAM_TRADE_URL_PAGE}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[color:var(--color-accent)] hover:underline"
        >
          Find your Trade URL on Steam <ExternalLink size={13} />
        </a>
      </div>
    </form>
  );
}
