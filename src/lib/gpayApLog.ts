// GPAY-AP-LOG-1208 (CLDD-61 step 1): measurement only. No customer-visible change, nothing added to the payload sent to CellPay.
// 1) Why a Google Pay order went through without Auto Pay (gp_ap_drop) plus an explicit on/off (gp_autopay). Checkout sets it right
//    before submitTransaction; apiWrapper adds it to the top-level retry_meta, which cellpay-proxy allow-lists into the log row metadata.
// 2) What an Auto Pay tick did (autopay_tick funnel event): the method, whether the customer stayed or was switched, and the Google Pay gate state.
// The offer/submit gate (gpay_autopay_check) is boolean-only, so the refusal reason (A1/A2/A3) is not known here; it is in proxy_guard_events (gpayap1).
export type GpApDrop = "not_ticked" | "offer_not_ready" | "offer_refused" | "submit_refused" | "submit_timeout";
export type GpGateLike = { ok: boolean; site: string; to?: boolean } | null;
export type ApTickGate = "na" | "no_email" | "pending" | "ok" | "refused" | "off" | "timeout";
export type ApTickResult = "stayed" | "switched_card" | "switched_applepay" | "switched_googlepay" | "pending" | "unavailable";

/** Google Pay Auto Pay gate state at the moment of a tick ("na" for any other method). */
export function gpGateState(method: string, gate: GpGateLike, emailOk: boolean, recurringOk: boolean): ApTickGate {
  if (method !== "googlepay") return "na";
  if (recurringOk) return "ok";
  if (!gate) return emailOk ? "pending" : "no_email";
  if (gate.to === true) return "timeout";
  if (gate.ok === true || gate.site === "off") return "off"; // passed the Fraud gates but a kill switch / config is off, or the RPC failed
  return "refused";
}

/** Result of a tick: stayed on the chosen method, or the method it was switched to. */
export function apTickResult(from: string, to: string): ApTickResult {
  return to === from ? "stayed" : to === "googlepay" ? "switched_googlepay" : to === "applepay" ? "switched_applepay" : "switched_card";
}

/** Why this Google Pay payment carries no Auto Pay flags (null = Auto Pay sent). */
export function gpApDropFor(a: { recurring: boolean; wantAutoPay: boolean; submit: GpGateLike; ticked: boolean; stashedTick: boolean; gate: GpGateLike }): GpApDrop | null {
  if (a.recurring) return null;
  if (a.wantAutoPay) return a.submit && a.submit.to === true ? "submit_timeout" : "submit_refused";
  if (a.ticked || a.stashedTick) return a.gate ? "offer_refused" : "offer_not_ready";
  return "not_ticked";
}

const DROPS = new Set<string>(["not_ticked", "offer_not_ready", "offer_refused", "submit_refused", "submit_timeout"]);
let gpApMeta: { ts: number; drop: GpApDrop | null } | null = null;

/** Called by Checkout right before a Google Pay submitTransaction. Never throws. */
export function setGpApMeta(drop: GpApDrop | null): void {
  try { gpApMeta = { ts: Date.now(), drop: drop && DROPS.has(drop) ? drop : null }; } catch { /* ignore */ }
}

/** retry_meta keys for this payload: only for Google Pay and only within 10 minutes of setGpApMeta. Never throws. */
export function gpApRetryMeta(paymentMethod: unknown): Record<string, string> {
  try {
    if (String(paymentMethod || "").toLowerCase() !== "googlepay" || !gpApMeta) return {};
    const age = Date.now() - gpApMeta.ts;
    if (!(age >= 0 && age < 10 * 60_000)) return {};
    return gpApMeta.drop ? { gp_autopay: "off", gp_ap_drop: gpApMeta.drop } : { gp_autopay: "on" };
  } catch { return {}; }
}
