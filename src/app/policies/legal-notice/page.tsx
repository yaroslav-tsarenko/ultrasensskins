import type { Metadata } from "next";
import { PolicyLayout } from "@/components/layout/PolicyLayout/PolicyLayout";
import { loadPolicy } from "@/lib/policy-markdown";

const doc = loadPolicy("legal-notice");

export const metadata: Metadata = {
  title: doc.title,
  alternates: { canonical: "/policies/legal-notice" },
};

export default function LegalNoticePolicyPage() {
  return <PolicyLayout title={doc.title}>{doc.body}</PolicyLayout>;
}
