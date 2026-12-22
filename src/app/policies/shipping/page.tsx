import type { Metadata } from "next";
import { PolicyLayout } from "@/components/layout/PolicyLayout/PolicyLayout";
import { loadPolicy } from "@/lib/policy-markdown";

const doc = loadPolicy("shipping");

export const metadata: Metadata = {
  title: doc.title,
  alternates: { canonical: "/policies/shipping" },
};

export default function ShippingPolicyPage() {
  return <PolicyLayout title={doc.title}>{doc.body}</PolicyLayout>;
}
