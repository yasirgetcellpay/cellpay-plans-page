// CLDD59-P6 (Fraud point 6, option b, SPEC-ENCRYPT-FRAUD-GUARDS-POINT6): rebuild the proxy's card guard keys from payment.encrypted_card.
// Format = encrypt-card: Base64(IV[16] + AES-128-CBC(key = SHA-256(UTF-8 CELLPAY_CARD_KEY)[0..16], JSON {cc_number, cvv_number, cc_exp_month, cc_exp_year})).
// The plaintext lives only inside deriveCard(): it is never returned, logged, stored or forwarded, and the CVV is parsed and dropped.
// The output holds only BIN6 / BIN8 / last4 / MMYY and the two fingerprint source strings the raw cc_number path builds today, so
// buildMf / dedupeClaim / memdupKey / logCardFacts produce byte-identical keys. Any failure = { ok: false, reason } (fixed list, no detail).
export type DerivedCard = { bin6: string; bin8: string | null; last4: string; card_exp: string | null; fpSrc: string; dedupeFp: string };
export type DeriveFailReason = "nokey" | "b64" | "len" | "decrypt" | "json" | "field" | "pan" | "mixed";
export type DeriveResult = { ok: true; derived: DerivedCard } | { ok: false; reason: DeriveFailReason };

const RAW_CARD_KEYS = ["cc_number", "cvv_number", "cc_exp_month", "cc_exp_year"] as const;
const B64_RE = /^[A-Za-z0-9+/]+={0,2}$/;
const B64_RUN_RE = /[A-Za-z0-9+\/_-]{60,}={0,2}/g;

function rec(v: unknown): Record<string, unknown> { return v && typeof v === "object" && !Array.isArray(v) ? v as Record<string, unknown> : {}; }
const given = (v: unknown): boolean => v !== undefined && v !== null;
const hasValue = (v: unknown): boolean => given(v) && !(typeof v === "string" && v === "");

/** True when the body carries an encrypted card at all (payment.encrypted_card or top-level encrypted_card), any value type. */
export function encryptedCardPresent(payload: Record<string, unknown>): boolean {
  return given(rec(payload.payment).encrypted_card) || given(payload.encrypted_card);
}
/** Card methods only (same "card*" rule as buildMf). Other methods keep today's behavior. */
export function hasEncryptedCard(payload: Record<string, unknown>, paymentMethod: string | null): boolean {
  return String(paymentMethod || "").toLowerCase().startsWith("card") && encryptedCardPresent(payload);
}

/** Mask long Base64-like runs (an echoed encrypted_card or any token) in free text. */
export function scrubB64(s: string): string { return s.replace(B64_RUN_RE, "[redacted]"); }

/** Calm 200 body for a card the proxy cannot read. Generic: no mention of encryption, keys or which step failed. */
export function cardUnreadableBody(lang: unknown, uiLang?: unknown): Record<string, unknown> {
  const es = String(lang ?? "").toLowerCase().startsWith("es") || uiLang === "es";
  return {
    success: false, blocked: true, code: "CARD_UNREADABLE",
    message: es
      ? "No pudimos procesar esta tarjeta. Vuelva a ingresar los datos de su tarjeta o use otro método de pago. No se le cobró."
      : "We couldn't process this card. Please re-enter your card details or use another payment method. You were not charged.",
  };
}

export async function deriveCard(payload: Record<string, unknown>, keyString: string | undefined | null): Promise<DeriveResult> {
  const fail = (reason: DeriveFailReason): DeriveResult => ({ ok: false, reason });
  const pay = rec(payload.payment);
  // Never accept raw card fields next to the encrypted string (payment or top level).
  for (const k of RAW_CARD_KEYS) if (hasValue(pay[k]) || hasValue(payload[k])) return fail("mixed");
  if (!keyString) return fail("nokey");
  const enc = given(pay.encrypted_card) ? pay.encrypted_card : payload.encrypted_card;
  if (typeof enc !== "string" || enc.length % 4 !== 0 || !B64_RE.test(enc)) return fail("b64");
  let bytes: Uint8Array;
  try { bytes = Uint8Array.from(atob(enc), (c) => c.charCodeAt(0)); } catch { return fail("b64"); }
  if (bytes.length < 32 || (bytes.length - 16) % 16 !== 0) return fail("len");
  let keyBytes: Uint8Array | null = null;
  let plainBytes: Uint8Array | null = null;
  try {
    const full = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(keyString)));
    keyBytes = full.slice(0, 16);
    full.fill(0);
    const key = await crypto.subtle.importKey("raw", keyBytes.buffer as ArrayBuffer, { name: "AES-CBC" }, false, ["decrypt"]); // slice() = own 16-byte buffer
    try {
      plainBytes = new Uint8Array(await crypto.subtle.decrypt({ name: "AES-CBC", iv: bytes.slice(0, 16) }, key, bytes.slice(16)));
    } catch { return fail("decrypt"); }
    let obj: Record<string, unknown>;
    try {
      const o = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(plainBytes));
      if (!o || typeof o !== "object" || Array.isArray(o)) return fail("json");
      obj = o as Record<string, unknown>;
    } catch { return fail("json"); }
    try {
      if (RAW_CARD_KEYS.some((k) => typeof obj[k] !== "string")) return fail("field");
      const pan = (obj.cc_number as string).replace(/\D/g, "");
      if (pan.length < 12) return fail("pan");
      const monthRaw = obj.cc_exp_month as string, yearRaw = obj.cc_exp_year as string;
      // buildMf rules (cellpay-proxy 1602-1605), unchanged.
      const mm = monthRaw.replace(/\D/g, "").padStart(2, "0").slice(-2);
      const yy = yearRaw.replace(/\D/g, "").slice(-2);
      const card_exp = /^(0[1-9]|1[0-2])$/.test(mm) && /^\d{2}$/.test(yy) ? mm + yy : null;
      // dedupeClaim rule (1836-1838): digits(month) + "/" + digits(year); the browser sends "20YY", encrypt-card keeps "YY".
      const yDigits = yearRaw.replace(/\D/g, "");
      const dedupeYear = yDigits.length === 2 ? "20" + yDigits : yDigits;
      return { ok: true, derived: {
        bin6: pan.slice(0, 6), bin8: pan.length >= 16 ? pan.slice(0, 8) : null, last4: pan.slice(-4), card_exp,
        fpSrc: "fpc1:" + pan + (card_exp ?? ""), dedupeFp: `pan:${pan}:${monthRaw.replace(/\D/g, "")}/${dedupeYear}`,
      } };
    } finally {
      for (const k of RAW_CARD_KEYS) obj[k] = ""; // drop plaintext references (JS cannot guarantee memory zeroing)
    }
  } catch {
    return fail("decrypt");
  } finally {
    plainBytes?.fill(0);
    keyBytes?.fill(0);
    bytes.fill(0);
  }
}

const ECHO_KEY_RE = /encrypt|cipher|^cc_|cvv|cvc|card_?num|cc_?number/i;
/** Text copy with an echoed encrypted card / card number masked (key=value forms, long Base64 runs, 13-19 digit runs). */
export function redactCardText(s: string): string {
  return scrubB64(s.replace(/[\w.-]*(?:encrypt|cipher)[\w.-]*\s*[:=]\s*\S+/gi, "[redacted]")).replace(/\b\d{13,19}\b/g, "[redacted]");
}
/** Deep copy of a CellPay reply for storage on encrypted-card requests: card-ish keys -> "[redacted]", strings via redactCardText. */
export function redactCardEcho(v: unknown, depth = 0): unknown {
  if (depth > 12) return "[depth]";
  if (typeof v === "string") return redactCardText(v);
  if (Array.isArray(v)) return v.map((x) => redactCardEcho(x, depth + 1));
  if (v && typeof v === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, x] of Object.entries(v as Record<string, unknown>)) out[k] = ECHO_KEY_RE.test(k) ? "[redacted]" : redactCardEcho(x, depth + 1);
    return out;
  }
  return v;
}
