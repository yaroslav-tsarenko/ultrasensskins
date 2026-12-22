import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import {
  parseTradeUrl,
  canonicalTradeUrl,
  partnerIdForSteamId64,
  TRADE_URL_FORMAT_ERROR,
} from "@/lib/trade-url";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const steam = await prisma.steamAccount.findUnique({ where: { userId: user.id } });
  if (!steam) {
    return NextResponse.json(
      { error: "Link your Steam account first" },
      { status: 400 },
    );
  }

  let body: { tradeUrl?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid body" }, { status: 400 });
  }

  const parsed = typeof body.tradeUrl === "string" ? parseTradeUrl(body.tradeUrl) : null;
  if (!parsed) {
    return NextResponse.json({ error: TRADE_URL_FORMAT_ERROR }, { status: 400 });
  }

  // The `partner` in a trade URL is the 32-bit account ID; it must resolve to
  // this user's own SteamID64 (base + accountId). This blocks pasting someone
  // else's trade URL.
  if (parsed.partnerId !== partnerIdForSteamId64(steam.steamId64)) {
    return NextResponse.json(
      {
        error:
          "This Trade URL belongs to a different Steam account. Use the Trade URL of the Steam account you signed in with.",
      },
      { status: 400 },
    );
  }

  const tradeUrl = canonicalTradeUrl(parsed);
  await prisma.steamAccount.update({
    where: { userId: user.id },
    data: {
      tradeUrl,
      tradePartnerId: parsed.partnerId,
      tradeToken: parsed.token,
      tradeUrlVerified: true,
    },
  });

  return NextResponse.json({ ok: true, verified: true, tradeUrl });
}

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }
  const steam = await prisma.steamAccount.findUnique({
    where: { userId: user.id },
    select: {
      steamId64: true,
      personaName: true,
      avatar: true,
      tradeUrl: true,
      tradeUrlVerified: true,
    },
  });
  return NextResponse.json({ steam });
}
