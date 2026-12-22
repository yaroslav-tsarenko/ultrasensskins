import type { Metadata } from "next";
import { PolicyLayout } from "@/components/layout/PolicyLayout/PolicyLayout";
import { loadPolicy } from "@/lib/policy-markdown";

const doc = loadPolicy("payment");

export const metadata: Metadata = {
  title: doc.title,
  alternates: { canonical: "/policies/payment" },
};

export default function PaymentPolicyPage() {
  return <PolicyLayout title={doc.title}>{doc.body}</PolicyLayout>;
}
