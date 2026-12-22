// Steam trade URL validation, shared by the browser form and the API.
// Accepted format: https://steamcommunity.com/tradeoffer/new/?partner=<digits>&token=<token>

export interface ParsedTradeUrl {
  partnerId: string;
  token: string;
}

export const TRADE_URL_EXAMPLE =
  "https://steamcommunity.com/tradeoffer/new/?partner=123456789&token=AbCdEf12";

export const TRADE_URL_FORMAT_ERROR =
  "Enter a valid Steam Trade URL in the format https://steamcommunity.com/tradeoffer/new/?partner=…&token=…";

const STEAMID64_BASE = BigInt("76561197960265728");

export function parseTradeUrl(raw: string): ParsedTradeUrl | null {
  try {
    const url = new URL(raw.trim());
    if (url.protocol !== "https:") return null;
    if (url.hostname !== "steamcommunity.com" && url.hostname !== "www.steamcommunity.com") return null;
    if (url.pathname !== "/tradeoffer/new/" && url.pathname !== "/tradeoffer/new") return null;
    const partnerId = url.searchParams.get("partner");
    const token = url.searchParams.get("token");
    if (!partnerId || !/^\d{1,10}$/.test(partnerId)) return null;
    if (!token || !/^[A-Za-z0-9_-]{6,32}$/.test(token)) return null;
    return { partnerId, token };
  } catch {
    return null;
  }
}

/** The canonical form we store and show back to the customer. */
export function canonicalTradeUrl({ partnerId, token }: ParsedTradeUrl): string {
  return `https://steamcommunity.com/tradeoffer/new/?partner=${partnerId}&token=${token}`;
}

/** The trade URL `partner` is the 32-bit account ID of the SteamID64. */
export function partnerIdForSteamId64(steamId64: string): string {
  return (BigInt(steamId64) - STEAMID64_BASE).toString();
}
