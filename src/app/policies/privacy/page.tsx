import type { Metadata } from "next";
import { PolicyLayout } from "@/components/layout/PolicyLayout/PolicyLayout";
import { loadPolicy } from "@/lib/policy-markdown";

const doc = loadPolicy("privacy");

export const metadata: Metadata = {
  title: doc.title,
  alternates: { canonical: "/policies/privacy" },
};

export default function PrivacyPolicyPage() {
  return <PolicyLayout title={doc.title}>{doc.body}</PolicyLayout>;
}
