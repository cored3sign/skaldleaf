// Shared normalization for privacy-scan.mjs and build-private-terms.mjs.

// Text and terms go through the same function, so a term matches however it is written:
// "Lighthouse Ledger", "lighthouse-ledger", "lighthouseLedger", "LIGHTHOUSE_LEDGER", "lighthouseledger".

export const MAX_N = 6; // longest phrase (in words) matched; longer terms are cut to their first MAX_N words

export function tokens(text) {
  return String(text)
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")            // camelCase -> camel Case
    .normalize("NFKD").replace(/[\u0300-\u036f]/g, "") // strip accents
    .toLowerCase()
    .replace(/['\u2019]/g, "")                      // don't -> dont
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
}
export function termKeys(term) {
  const t = tokens(term).slice(0, MAX_N);
  if (!t.length || t.join("").length < 4) return [];
  const keys = [t.join(" ")];
  const glued = t.join("");
  if (t.length > 1 && glued.length >= 8) keys.push(glued); // catches slugs/ids like "lighthouseledger"
  return keys;
}

