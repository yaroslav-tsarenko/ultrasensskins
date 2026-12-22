import { test } from "node:test";
import assert from "node:assert/strict";
import { parseTradeUrl } from "@/lib/steam";

test("parses a valid trade URL", () => {
  const r = parseTradeUrl(
    "https://steamcommunity.com/tradeoffer/new/?partner=123456&token=aBc-1_2X",
  );
  assert.deepEqual(r, { partnerId: "123456", token: "aBc-1_2X" });
});

test("trims surrounding whitespace", () => {
  const r = parseTradeUrl(
    "   https://steamcommunity.com/tradeoffer/new/?partner=1&token=abcdef   ",
  );
  assert.deepEqual(r, { partnerId: "1", token: "abcdef" });
});

test("rejects the wrong host", () => {
  assert.equal(
    parseTradeUrl("https://evil.com/tradeoffer/new/?partner=1&token=abcdef"),
    null,
  );
});

test("rejects the wrong path", () => {
  assert.equal(
    parseTradeUrl("https://steamcommunity.com/profiles/1?partner=1&token=abcdef"),
    null,
  );
});

test("rejects a non-numeric partner", () => {
  assert.equal(
    parseTradeUrl("https://steamcommunity.com/tradeoffer/new/?partner=abc&token=abcdef"),
    null,
  );
});

test("rejects a too-short token", () => {
  assert.equal(
    parseTradeUrl("https://steamcommunity.com/tradeoffer/new/?partner=1&token=abc"),
    null,
  );
});

test("rejects a missing token", () => {
  assert.equal(
    parseTradeUrl("https://steamcommunity.com/tradeoffer/new/?partner=1"),
    null,
  );
});

test("rejects garbage input", () => {
  assert.equal(parseTradeUrl("not a url"), null);
  assert.equal(parseTradeUrl(""), null);
});

test("rejects plain http", () => {
  assert.equal(
    parseTradeUrl("http://steamcommunity.com/tradeoffer/new/?partner=1&token=abcdef"),
    null,
  );
});

test("rejects look-alike paths", () => {
  assert.equal(
    parseTradeUrl("https://steamcommunity.com/tradeoffer/newfoo/?partner=1&token=abcdef"),
    null,
  );
});

test("canonicalises the stored URL", async () => {
  const { canonicalTradeUrl } = await import("@/lib/trade-url");
  const r = parseTradeUrl("https://www.steamcommunity.com/tradeoffer/new?token=abcdef&partner=42");
  assert.ok(r);
  assert.equal(canonicalTradeUrl(r), "https://steamcommunity.com/tradeoffer/new/?partner=42&token=abcdef");
});

test("maps SteamID64 to trade partner id", async () => {
  const { partnerIdForSteamId64 } = await import("@/lib/trade-url");
  assert.equal(partnerIdForSteamId64("76561198000000000"), "39734272");
});
