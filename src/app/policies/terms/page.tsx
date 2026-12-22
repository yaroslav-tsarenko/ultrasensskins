import type { Metadata } from "next";
import { PolicyLayout } from "@/components/layout/PolicyLayout/PolicyLayout";
import { loadPolicy } from "@/lib/policy-markdown";

const doc = loadPolicy("terms");

export const metadata: Metadata = {
  title: doc.title,
  alternates: { canonical: "/policies/terms" },
};

export default function TermsPolicyPage() {
  return <PolicyLayout title={doc.title}>{doc.body}</PolicyLayout>;
}
