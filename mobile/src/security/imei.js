// Client-side IMEI help. The server validates again and is authoritative —
// this only catches typos before a round trip, and never relaxes the rule.
//
// Note for the report: the IMEI is stored in rewritable modem firmware and can
// be reflashed, so it is treated as a CLAIMED attribute, not a trusted
// identifier. Validation proves the number is well-formed, not that it is
// genuinely this handset's.
export function luhnOk(digits) {
  const s = String(digits || "").replace(/\D/g, "");
  if (s.length !== 15) return false;
  let sum = 0;
  for (let i = 0; i < 15; i++) {
    let d = Number(s[14 - i]);
    if (i % 2 === 1) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
  }
  return sum % 10 === 0;
}

export function imeiError(value) {
  const s = String(value || "").replace(/\D/g, "");
  if (!s) return null;
  if (s.length < 15) return null;
  if (s.length > 15) return "An IMEI is exactly 15 digits.";
  if (!luhnOk(s)) return "That IMEI fails its checksum \u2014 check for a mistyped digit.";
  return null;
}

export function groupImei(value) {
  const s = String(value || "").replace(/\D/g, "").slice(0, 15);
  return s.replace(/(.{4})/g, "$1 ").trim();
}

// Where to find it, shown in the UI because people genuinely do not know.
export const IMEI_HELP =
  "Dial *#06# on the handset, or look in Settings \u2192 About phone. " +
  "Write it down now \u2014 after the phone is gone you cannot look it up.";
