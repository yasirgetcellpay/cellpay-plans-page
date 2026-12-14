// GPAY-AP-STAY-1208 (CLDD-61 step 2; Fraud SPEC-GPAY-AUTOPAY-OPTIN-1206 Rev 2 A1-A3): keep a Google Pay customer's Auto Pay tick on Google Pay.
// While gpay_autopay_check is still answering, the tick is shown as pending (the customer can untick it) and paying is blocked.
// When the check passes, the pending tick becomes the Auto Pay tick (never the Auto Pay terms tick, which stays the customer's own).
// Refused, kill switch off, or timed out: the pending tick is cleared, the customer stays on Google Pay and sees a short note; no switch to card.
// CellPay's googlePay.recurringSupported === false keeps today's behavior (Fraud A3). Card and Apple Pay never use this.
import type { GpGateLike } from "./gpayApLog";

export const GP_AP_COPY = {
  en: {
    pending: "Checking Auto Pay for Google Pay…",
    unavailable: "Auto Pay isn't available with Google Pay for this payment. You'll be charged one time only.",
    needEmail: "Enter your email above to turn on Auto Pay with Google Pay.", // GPAY-AP-1214
  },
  es: {
    pending: "Verificando el pago automático para Google Pay…",
    unavailable: "El pago automático no está disponible con Google Pay para este pago. Se le cobrará solo una vez.",
    needEmail: "Escriba su correo electrónico arriba para activar el pago automático con Google Pay.", // GPAY-AP-1214
  },
} as const;

/** Longest a pending tick can block paying, counted from the tick itself (the check fails closed at 3 s). */
export const GP_PENDING_MAX_MS = 4000;
/** A valid email is committed (the check starts) this long after the last keystroke, without needing blur. */
export const GP_EMAIL_COMMIT_MS = 600;

export type GpTickAction = { kind: "legacy" } | { kind: "set"; value: boolean } | { kind: "pending" } | { kind: "unavailable" } | { kind: "clear_pending" };

/** What a tap on the Auto Pay box does. "legacy" = today's code path (every method except Google Pay, or CellPay's config is false). */
export function gpStayTick(a: { checked: boolean; method: string; cfg: unknown; recurringOk: boolean; gate: GpGateLike; pending: boolean }): GpTickAction {
  if (a.method !== "googlepay" || a.cfg === false) return { kind: "legacy" };
  if (!a.checked) return a.pending ? { kind: "clear_pending" } : { kind: "set", value: false };
  if (a.recurringOk) return { kind: "set", value: true };
  if (!a.gate) return { kind: "pending" };
  return { kind: "unavailable" };
}

/** What happens to a pending tick when the check answers or the method changes. */
export function gpStayResolve(a: { pending: boolean; method: string; gate: GpGateLike; recurringOk: boolean }): "wait" | "promote" | "unavailable" | "drop" {
  if (!a.pending) return "wait";
  if (a.method !== "googlepay") return "drop";
  if (!a.gate) return "wait";
  return a.recurringOk ? "promote" : "unavailable";
}

/** The check runs on the committed email (email field blur, a 600 ms typing pause, Google Pay selected with a valid email, or a pending tick). */
export function gpEmailUsable(email: string): boolean {
  return email.length > 0 && email.includes("@") && email.includes(".");
}
