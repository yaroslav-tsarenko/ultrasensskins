import type { Metadata } from "next";
import { Link } from "@/i18n/routing";
import { Breadcrumbs } from "@/components/layout/Breadcrumbs/Breadcrumbs";
import { brand } from "@/lib/brand";
import {
  ArrowRight,
  Search,
  CreditCard,
  PackageCheck,
  ShieldCheck,
  Link2,
  Clock,
} from "lucide-react";

export const metadata: Metadata = {
  title: "How It Works",
  description: `How buying CS2 skins works on ${brand.displayName} — find your skin, pay securely by card, receive it as a Steam trade offer.`,
};

const steps = [
  {
    Icon: Search,
    title: "Find your skin",
    body: "Browse the catalogue with live float, pattern index and cross-market pricing. Filter by weapon, wear, rarity and price to land on exactly what you want.",
  },
  {
    Icon: CreditCard,
    title: "Pay securely",
    body: "Check out and pay by Visa or Mastercard. Your order is confirmed the moment payment clears — no wallet top-ups, no stored balance.",
  },
  {
    Icon: PackageCheck,
    title: "Receive on Steam",
    body: "A Steam trade offer is sent to your linked account once payment is confirmed. Delivery is usually immediate once you accept the correct offer — allow up to 24 hours.",
  },
];

const faqs = [
  {
    Icon: Clock,
    q: "Why do some trades have a hold?",
    a: "Steam may apply a trade hold before transfer or trade protection after transfer. We show known restrictions that affect an item before you pay.",
  },
  {
    Icon: ShieldCheck,
    q: "Is my purchase protected?",
    a: "Your card payment is processed securely. If we cannot deliver your item, we cancel the purchase and refund it in full automatically.",
  },
  {
    Icon: Link2,
    q: "Do I need a Steam account?",
    a: "Yes. You sign in through Steam and add your Steam Trade URL, so the item can be delivered to your inventory.",
  },
];

export default function HowItWorksPage() {
  return (
    <div className="mx-auto w-full max-w-[var(--max-width)] px-4 pb-16">
      <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "How it works" }]} />

      {/* Hero */}
      <section className="mb-10 text-center">
        <span className="eyebrow">How it works</span>
        <h1 className="mx-auto mt-3 max-w-2xl font-serif text-3xl font-medium tracking-tight text-[color:var(--color-text)] sm:text-[44px] sm:leading-[1.05]">
          Buy a skin in{" "}
          <span className="text-[color:var(--color-accent)]">three steps</span>.
        </h1>
        <p className="mx-auto mt-4 max-w-xl text-base leading-relaxed text-[color:var(--color-text-secondary)] sm:text-lg">
          Simple and transparent. Here&apos;s exactly what happens from
          browse to inventory.
        </p>
      </section>

      {/* Buying steps */}
      <section className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {steps.map(({ Icon, title, body }, i) => (
          <div
            key={title}
            className="relative rounded-2xl border border-[color:var(--color-line)] bg-[color:var(--color-bg-elevated)] p-6"
          >
            <span className="spec-value absolute right-5 top-5 text-4xl font-semibold text-[color:var(--color-line-strong)]">
              {String(i + 1).padStart(2, "0")}
            </span>
            <div className="mb-4 inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[color:var(--color-primary-tint)] text-[color:var(--color-primary)]">
              <Icon size={22} strokeWidth={1.5} />
            </div>
            <h3 className="mb-2 text-lg font-semibold text-[color:var(--color-text)]">{title}</h3>
            <p className="text-sm leading-relaxed text-[color:var(--color-text-secondary)]">{body}</p>
          </div>
        ))}
      </section>

      {/* Quick answers */}
      <section className="mt-12">
        <div className="mb-6 text-center">
          <span className="eyebrow">Good to know</span>
          <h2 className="mt-2 font-serif text-2xl font-medium tracking-tight text-[color:var(--color-text)] sm:text-3xl">
            Quick answers
          </h2>
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {faqs.map(({ Icon, q, a }) => (
            <div
              key={q}
              className="rounded-2xl border border-[color:var(--color-line)] bg-[color:var(--color-bg-elevated)] p-6"
            >
              <div className="mb-3 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[color:var(--color-primary-tint)] text-[color:var(--color-primary)]">
                <Icon size={18} strokeWidth={1.5} />
              </div>
              <h3 className="mb-1.5 text-[15px] font-semibold text-[color:var(--color-text)]">{q}</h3>
              <p className="text-sm leading-relaxed text-[color:var(--color-text-secondary)]">{a}</p>
            </div>
          ))}
        </div>
        <div className="mt-5 text-center">
          <Link
            href="/faq"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[color:var(--color-primary)] transition-colors hover:text-[color:var(--color-primary-hover)]"
          >
            See the full FAQ <ArrowRight size={14} />
          </Link>
        </div>
      </section>

      {/* CTA */}
      <section className="mt-12 overflow-hidden rounded-3xl bg-[color:var(--color-primary)] px-6 py-12 text-center text-[color:var(--color-primary-fg)] sm:px-10">
        <h2 className="mx-auto max-w-xl font-serif text-2xl font-medium tracking-tight sm:text-3xl">
          Start buying in minutes
        </h2>
        <p className="mx-auto mt-3 max-w-md text-sm opacity-90 sm:text-base">
          Sign in through Steam, add your Trade URL and receive your skin as
          a Steam trade offer.
        </p>
        <Link
          href="/store"
          className="mt-6 inline-flex items-center gap-2 rounded-full bg-[color:var(--color-bg)] px-6 py-3 text-sm font-bold text-[color:var(--color-text)] transition-transform hover:scale-[1.02]"
        >
          Browse the store <ArrowRight size={15} />
        </Link>
      </section>
    </div>
  );
}
