import type { Metadata } from "next";
import { PolicyLayout } from "@/components/layout/PolicyLayout/PolicyLayout";
import { loadPolicy } from "@/lib/policy-markdown";

const doc = loadPolicy("acceptable-use");

export const metadata: Metadata = {
  title: doc.title,
  alternates: { canonical: "/policies/acceptable-use" },
};

export default function AcceptableUsePolicyPage() {
  return <PolicyLayout title={doc.title}>{doc.body}</PolicyLayout>;
}
