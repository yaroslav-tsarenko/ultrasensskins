import { NextResponse } from "next/server";
import { getRates } from "@/lib/payments/currency";

// Same rate table the checkout uses, so the storefront price in EUR/GBP is the
// price charged at checkout.
export async function GET() {
  return NextResponse.json({ rates: await getRates() });
}
