import type { Metadata } from "next";
import { PolicyLayout } from "@/components/layout/PolicyLayout/PolicyLayout";
import { loadPolicy } from "@/lib/policy-markdown";

const doc = loadPolicy("steam-trading-safety");

export const metadata: Metadata = {
  title: doc.title,
  alternates: { canonical: "/policies/steam-trading-safety" },
};

export default function SteamTradingSafetyPolicyPage() {
  return <PolicyLayout title={doc.title}>{doc.body}</PolicyLayout>;
}
