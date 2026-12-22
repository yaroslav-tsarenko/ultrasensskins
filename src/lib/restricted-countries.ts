// Countries where purchases are unavailable, as listed in the Acceptable Use
// and Restricted Countries Policy (/policies/acceptable-use) and section 2 of
// the Terms. Keep this list identical to the policy text.
export const RESTRICTED_COUNTRIES: ReadonlyArray<{ code: string; name: string }> = [
  { code: "AF", name: "Afghanistan" },
  { code: "BY", name: "Belarus" },
  { code: "CF", name: "Central African Republic" },
  { code: "CU", name: "Cuba" },
  { code: "CD", name: "Democratic Republic of the Congo" },
  { code: "HT", name: "Haiti" },
  { code: "IR", name: "Iran" },
  { code: "IQ", name: "Iraq" },
  { code: "ML", name: "Mali" },
  { code: "MM", name: "Myanmar (Burma)" },
  { code: "KP", name: "North Korea" },
  { code: "RU", name: "Russia" },
  { code: "SO", name: "Somalia" },
  { code: "SS", name: "South Sudan" },
  { code: "SD", name: "Sudan" },
  { code: "SY", name: "Syria" },
  { code: "VE", name: "Venezuela" },
  { code: "YE", name: "Yemen" },
  { code: "ZW", name: "Zimbabwe" },
];

const CODES = new Set(RESTRICTED_COUNTRIES.map((c) => c.code));

export function isRestrictedCountry(code: string | null | undefined): boolean {
  return !!code && CODES.has(code.trim().toUpperCase());
}

export const RESTRICTED_COUNTRY_SHORT =
  "Purchases are unavailable to persons located in or ordinarily resident in this country.";

export const RESTRICTED_COUNTRY_MESSAGE = `${RESTRICTED_COUNTRY_SHORT} See our Acceptable Use and Restricted Countries Policy.`;
