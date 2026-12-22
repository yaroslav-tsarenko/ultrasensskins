// Single list of published policy documents (client-safe: no fs). Used by the
// footer, the /policies index and the sitemap. Text lives verbatim in
// src/content/policies/<slug>.md and is rendered by src/lib/policy-markdown.tsx.
export const POLICY_LINKS = [
  { slug: "terms", href: "/policies/terms", label: "Terms and Conditions" },
  { slug: "shipping", href: "/policies/shipping", label: "Digital Item Delivery Policy" },
  { slug: "returns", href: "/policies/returns", label: "Refund, Cancellation and Withdrawal Policy" },
  { slug: "payment", href: "/policies/payment", label: "Payment Policy" },
  { slug: "privacy", href: "/policies/privacy", label: "Privacy Policy" },
  { slug: "cookies", href: "/policies/cookies", label: "Cookie Policy" },
  { slug: "legal-notice", href: "/policies/legal-notice", label: "Legal Notice and Complaints Procedure" },
  { slug: "acceptable-use", href: "/policies/acceptable-use", label: "Acceptable Use and Restricted Countries Policy" },
  { slug: "steam-trading-safety", href: "/policies/steam-trading-safety", label: "Steam Trading Safety Notice" },
] as const;
