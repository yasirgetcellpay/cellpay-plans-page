import { supabase } from "@/integrations/supabase/client";
import { gpApRetryMeta } from "@/lib/gpayApLog"; // GPAY-AP-LOG-1208
import { readRetryCtx } from "@/lib/refundRetry"; // REFUND-RETRY-1018
import { readFunds, readKlarnaSrc } from "@/lib/declineRecovery"; // KLARNA-FUNNEL-1017

const TIMEOUT_MS = 15000;

interface ProxyRequest {
  endpoint: string;
  method?: string;
  payload?: Record<string, unknown>;
  bearerToken?: string;
  /** ADS-FOLLOWUPS-1008: top-level; cellpay-proxy reads it for the log row only. Never part of the payload sent to CellPay. */
  click_ids?: Record<string, string>;
  /** DECLINE-DIALOG-1008: top-level page language ("en" | "es"); cellpay-proxy stores it as transaction_logs.metadata.lang only. Never sent to CellPay. */
  lang?: "en" | "es";
  uiLang?: "en" | "es"; // POSTPAY-SMS-34332-1030
  /** AI-REFERRALS-1010b: top-level; cellpay-proxy stores it in transaction_logs.metadata only (ref_host, utm_source, landing_path). Never sent to CellPay. */
  visit_source?: { ref_host?: string; utm_source?: string; landing_path?: string; gad_source?: string; gad_campaignid?: string; click_id_source?: string }; // CP-PROFIT-COVERAGE-1023
  /** OURSIDE-RETRY-1012: top-level; cellpay-proxy stores it in transaction_logs.metadata only. Never sent to CellPay. */
  retry_meta?: Record<string, unknown>;
  /** KLARNA-LOG-1017: top-level; cellpay-proxy uses it only for a PII-free log row. Never sent to CellPay. */ // KLARNA-LOG-1017
  klarna_log?: { lang?: "en" | "es"; src?: string }; // KLARNA-LOG-1017
}

/** CHECKOUT-TIMEOUT-1023: optional; when omitted the call behaves exactly as before (no signal, no extra timeout). */
export interface ProxyCallOptions { signal?: AbortSignal; timeoutMs?: number }

export async function callProxy(req: ProxyRequest, opts?: ProxyCallOptions): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  // CHECKOUT-TIMEOUT-1023: only callers passing opts get an abort signal.
  let optController: AbortController | undefined; // CHECKOUT-TIMEOUT-1023
  let optTimer: ReturnType<typeof setTimeout> | undefined; // CHECKOUT-TIMEOUT-1023
  if (opts && (opts.signal || opts.timeoutMs)) { // CHECKOUT-TIMEOUT-1023
    optController = new AbortController();
    if (opts.signal) { if (opts.signal.aborted) optController.abort(); else opts.signal.addEventListener("abort", () => optController?.abort(), { once: true }); }
    if (opts.timeoutMs && opts.timeoutMs > 0) optTimer = setTimeout(() => optController?.abort(), opts.timeoutMs);
  }

  // Auto-inject bearer token from localStorage if not explicitly provided
  if (!req.bearerToken) {
    const storedToken = localStorage.getItem("cellpay_token");
    if (storedToken) req.bearerToken = storedToken;
  }

  // Forward caller's hostname so the edge function can derive the X-Cellpay-Domain header
  const callerHost = typeof window !== "undefined" ? window.location.hostname : "";
  const FALLBACK_HOST_SUFFIXES = ["lovable.dev", "lovable.app", "lovableproject.com", "localhost"];
  const cleaned = callerHost.toLowerCase().split(":")[0];
  let resolvedDomain = "www.cellpay.us";
  if (cleaned && !FALLBACK_HOST_SUFFIXES.some((s) => cleaned === s || cleaned.endsWith(`.${s}`))) {
    resolvedDomain = cleaned;
  }
  console.log(`[cellpay-proxy] -> X-Cellpay-Domain="${resolvedDomain}" (callerHost="${callerHost}", endpoint=${req.endpoint})`);

  try {
    const { data, error } = await supabase.functions.invoke("cellpay-proxy", {
      body: { ...req, callerHost, ...(req.uiLang ? { uiLang: req.uiLang } : {}) }, // POSTPAY-SMS-34332-1030
      ...(optController ? { signal: optController.signal } : {}), // CHECKOUT-TIMEOUT-1023
    });


    if (error) { // PLAN-BLOCK-CLEANUP-1017
      const context = (error as { context?: unknown }).context; // DB-OUTAGE-TRACK-1017
      const cpStatus = context instanceof Response ? context.status : undefined; // DB-OUTAGE-TRACK-1017
      let politeMsg = ""; // PLAN-BLOCK-CLEANUP-1017
      try { // PLAN-BLOCK-CLEANUP-1017
        const ctx = (error as { context?: unknown }).context; // PLAN-BLOCK-CLEANUP-1017
        if (ctx && typeof (ctx as Response).clone === "function") { // PLAN-BLOCK-CLEANUP-1017
          const b = (await (ctx as Response).clone().json()) as Record<string, unknown>; // PLAN-BLOCK-CLEANUP-1017
          if (b && b.code === "PLAN_GUARD" && typeof b.message === "string") politeMsg = b.message.trim(); // PLAN-BLOCK-CLEANUP-1017
        } // PLAN-BLOCK-CLEANUP-1017
      } catch { /* keep the original message */ } // PLAN-BLOCK-CLEANUP-1017
      if (politeMsg) { const pe = new Error(politeMsg) as Error & { cpStatus?: number; status?: number }; pe.name = "PlanGuardError"; if (cpStatus !== undefined) { pe.cpStatus = cpStatus; pe.status = cpStatus; } throw pe; } // PLAN-BLOCK-CLEANUP-1017 // DB-OUTAGE-TRACK-1017 // CHECKOUT-TIMEOUT-1023
      const thrownError = new Error(error.message || "Proxy call failed") as Error & { cpStatus?: number; status?: number }; // PLAN-BLOCK-CLEANUP-1017 // DB-OUTAGE-TRACK-1017 // CHECKOUT-TIMEOUT-1023
      if (cpStatus !== undefined) { thrownError.cpStatus = cpStatus; thrownError.status = cpStatus; } // DB-OUTAGE-TRACK-1017 // CHECKOUT-TIMEOUT-1023
      throw thrownError; // DB-OUTAGE-TRACK-1017
    } // PLAN-BLOCK-CLEANUP-1017
    return data;
  } finally {
    clearTimeout(timer);
    if (optTimer) clearTimeout(optTimer); // CHECKOUT-TIMEOUT-1023
  }
}

// Recursive extraction helper for inconsistent API nesting
function extractArray(data: unknown, key: string): unknown[] {
  if (Array.isArray(data)) return data;
  if (data && typeof data === "object") {
    const obj = data as Record<string, unknown>;
    if (Array.isArray(obj[key])) return obj[key] as unknown[];
    if (obj.data && typeof obj.data === "object") {
      const nested = obj.data as Record<string, unknown>;
      if (Array.isArray(nested[key])) return nested[key] as unknown[];
    }
    // Try direct data array
    if (Array.isArray(obj.data)) return obj.data as unknown[];
  }
  return [];
}

export interface Carrier {
  id: number | string;
  name: string;
  slug: string;
  logo?: string;
  [key: string]: unknown;
}

export interface Plan {
  id: number | string;
  name: string;
  amount: number | string;
  description?: string;
  [key: string]: unknown;
}

export interface ValidationResult {
  success: boolean;
  fee?: number;
  tax?: number;
  total?: number;
  message?: string;
  [key: string]: unknown;
}

export interface CarrierViewData {
  seo_carrier?: {
    carrier?: string;
    carrierId?: number;
    recommended?: { h1?: string; h2?: string };
    support_text?: { option1?: string };
    faqs?: Array<{ question: string; answer: string }>;
    title_for_layout?: string;
    seo_description?: string;
    seo_keywords?: string;
    seo_schema?: string;
  };
  title_for_layout?: string;
  seo_description?: string;
  seo_keywords?: string;
  seo_schema?: string;
  carrier?: {
    id: number;
    name: string;
    carrierId: number;
    slug: string;
    [key: string]: unknown;
  };
  carrier_plans?: Array<Record<string, unknown>> | {
    rangePlan?: boolean | string;
    plans?: Array<Record<string, unknown>>;
    carrier?: {
      ID?: number;
      rangeMin?: number;
      rangeMax?: number;
      rangePlan?: string;
      userMessage?: string;
      [key: string]: unknown;
    };
    [key: string]: unknown;
  };
  fixed_plans?: Array<Record<string, unknown>> | {
    rangePlan?: boolean | string;
    plans?: Array<Record<string, unknown>>;
    [key: string]: unknown;
  };
  [key: string]: unknown;
}

export interface SeoPayload {
  title_for_layout?: string;
  seo_description?: string;
  seo_keywords?: string;
  seo_schema?: string;
}

function extractSeo(source: unknown): SeoPayload {
  if (!source || typeof source !== "object") return {};
  const obj = source as Record<string, unknown>;
  return {
    title_for_layout: obj.title_for_layout as string | undefined,
    seo_description: obj.seo_description as string | undefined,
    seo_keywords: obj.seo_keywords as string | undefined,
    seo_schema: obj.seo_schema as string | undefined,
  };
}

export async function fetchCarriers(): Promise<{ carriers: Carrier[]; seo: SeoPayload }> {
  const raw = await callProxy({ endpoint: "carriers", method: "GET" });
  const carriers = extractArray(raw, "carriers") as Carrier[];

  // Locate the layer that holds SEO fields (top-level or nested under data/data.data)
  const wrapper = (raw || {}) as Record<string, unknown>;
  const layers: unknown[] = [wrapper];
  if (wrapper.data && typeof wrapper.data === "object") {
    layers.push(wrapper.data);
    const inner = wrapper.data as Record<string, unknown>;
    if (inner.data && typeof inner.data === "object") layers.push(inner.data);
  }
  let seo: SeoPayload = {};
  for (const layer of layers) {
    const candidate = extractSeo(layer);
    if (candidate.title_for_layout || candidate.seo_description || candidate.seo_keywords || candidate.seo_schema) {
      seo = candidate;
      break;
    }
  }

  return { carriers, seo };
}

export async function fetchCarrierView(slug: string): Promise<CarrierViewData> {
  const raw = await callProxy({ endpoint: `carriers/view/${slug}`, method: "GET" });
  const wrapper = raw as Record<string, unknown>;
  if (wrapper.success === false) {
    throw new Error((wrapper.error as string) || "Failed to load carrier");
  }
  // Handle double-nested { data: { data: { ... } } } structure
  let result = (wrapper.data || wrapper) as Record<string, unknown>;
  if (result.data && typeof result.data === "object" && !Array.isArray(result.data)) {
    const inner = result.data as Record<string, unknown>;
    if (inner.carrier || inner.carrier_plans || inner.seo_carrier) {
      result = inner;
    }
  }
  return result as CarrierViewData;
}

export async function fetchPlans(carrierSlug: string): Promise<Plan[]> {
  const data = await callProxy({ endpoint: `carriers/${carrierSlug}/plans`, method: "GET" });
  return extractArray(data, "plans") as Plan[];
}

export async function verifyPhone(
  carrierSlug: string,
  phoneNumber: string
): Promise<{ success: boolean; message?: string }> {
  try {
    const raw = await callProxy({
      endpoint: `carriers/verify-phone/${carrierSlug}`,
      method: "POST",
      payload: { phone_number: phoneNumber, confirm_phone_number: phoneNumber },
    });
    const wrapper = raw as Record<string, unknown>;
    if (wrapper.success === false) {
      const inner = wrapper.data as Record<string, unknown> | undefined;
      const innerSuccess = inner && typeof inner === "object" ? inner.success : undefined;
      if (innerSuccess === true) return { success: true };
      const msg =
        (wrapper.error as string) ||
        (inner?.message as string) ||
        "Couldn't verify the phone number";
      return { success: false, message: msg };
    }
    let result = (wrapper.data || wrapper) as Record<string, unknown>;
    if (result.data && typeof result.data === "object" && !Array.isArray(result.data)) {
      result = result.data as Record<string, unknown>;
    }
    const resultField = typeof result.Result === "string" ? (result.Result as string).toLowerCase() : "";
    const statusFalse = result.status === false || result.status === "false";
    if (result.success === false || resultField === "error" || resultField === "fail" || resultField === "failed" || statusFalse) {
      const msg =
        (result.Message as string) ||
        (result.message as string) ||
        (result.msg as string) ||
        "Invalid phone number";
      return { success: false, message: msg };
    }
    return { success: true };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Couldn't verify the phone number";
    return { success: false, message: msg };
  }
}

// ULTRA-MDN-1029: Ultra Mobile plans for one MDN (source B). Never mixed with carriers/view plans.
export type UltraMdnPlan = { planId: string; carrierId: string | number; barcode: string; purchaseType?: string; name?: string; amount?: number; rangeMin?: number; rangeMax?: number; kind: "fixed" | "range" }; // ULTRA-MDN-1029 // PREP-META-1029
export type UltraMdnResult = { ok: true; subscriber: string | null; fixed: UltraMdnPlan[]; range: UltraMdnPlan[] } | { ok: false; status: number; message?: string }; // ULTRA-MDN-1029
const ULTRA_MDN_MEMO = new Map<string, { at: number; r: UltraMdnResult }>(); // ULTRA-MDN-1029
const ULTRA_MDN_INFLIGHT = new Map<string, Promise<UltraMdnResult>>(); // ULTRA-MDN-1029
const numOrU = (v: unknown): number | undefined => { const n = Number(v); return v !== undefined && v !== null && v !== "" && Number.isFinite(n) ? n : undefined; }; // ULTRA-MDN-1029
function mapUltraMdnPlans(v: unknown, kind: "fixed" | "range"): UltraMdnPlan[] { // ULTRA-MDN-1029
  if (!Array.isArray(v)) return []; // ULTRA-MDN-1029
  const out: UltraMdnPlan[] = []; // ULTRA-MDN-1029
  for (const it of v) { // ULTRA-MDN-1029
    if (!it || typeof it !== "object") continue; // ULTRA-MDN-1029
    const p = it as Record<string, unknown>; // ULTRA-MDN-1029
    const planId = p.plan_id ?? p.planId; const bc = p.barcode; // ULTRA-MDN-1029
    if (planId === undefined || planId === null || planId === "" || bc === undefined || bc === null || bc === "") continue; // ULTRA-MDN-1029: never a B plan without barcode
    out.push({ planId: String(planId), carrierId: (p.carrierId ?? p.carrier_id ?? "") as string | number, barcode: typeof bc === "string" ? bc : String(bc), ...(typeof p.purchase_type === "string" && /^[A-Z_]{1,20}$/.test(p.purchase_type) ? { purchaseType: p.purchase_type } : {}), name: typeof p.name === "string" ? p.name : typeof p.plan_name === "string" ? p.plan_name : typeof p.description === "string" ? p.description : undefined, /* ULTRA-MDN-1029: + description */ amount: numOrU(p.amount), rangeMin: numOrU(p.rangeMin ?? p.range_min), rangeMax: numOrU(p.rangeMax ?? p.range_max), kind }); // ULTRA-MDN-1029 // PREP-META-1029
  } // ULTRA-MDN-1029
  return out; // ULTRA-MDN-1029
} // ULTRA-MDN-1029
export function fetchUltraMdnPlans(mdn: string, refresh = false): Promise<UltraMdnResult> { // ULTRA-BPATH-FIX-1029
  const m = ULTRA_MDN_MEMO.get(mdn); // ULTRA-MDN-1029
  if (!refresh && m && Date.now() - m.at < 5 * 60 * 1000) return Promise.resolve(m.r); // ULTRA-BPATH-FIX-1029
  const f = ULTRA_MDN_INFLIGHT.get(mdn); if (f) return f; // ULTRA-MDN-1029
  const p = (async (): Promise<UltraMdnResult> => { // ULTRA-MDN-1029
    try { // ULTRA-MDN-1029
      const raw = (await callProxy({ endpoint: "plans/ultra-plans", method: "POST", payload: { mdn } })) as Record<string, unknown>; // ULTRA-MDN-1029
      if (!raw || raw.success !== true) return { ok: false, status: Number(raw?.status) || 502, message: typeof raw?.message === "string" ? raw.message : undefined }; // ULTRA-MDN-1029
      const d = (raw.data && typeof raw.data === "object" ? raw.data : {}) as Record<string, unknown>; // ULTRA-MDN-1029
      const r: UltraMdnResult = { ok: true, subscriber: typeof d.subscriber === "string" ? d.subscriber : null, fixed: mapUltraMdnPlans(d.fixed_plans, "fixed"), range: mapUltraMdnPlans(d.range_plans, "range") }; // ULTRA-MDN-1029
      ULTRA_MDN_MEMO.set(mdn, { at: Date.now(), r }); // ULTRA-MDN-1029
      return r; // ULTRA-MDN-1029
    } catch { return { ok: false, status: 502 }; } finally { ULTRA_MDN_INFLIGHT.delete(mdn); } // ULTRA-MDN-1029
  })(); // ULTRA-MDN-1029
  ULTRA_MDN_INFLIGHT.set(mdn, p); // ULTRA-MDN-1029
  return p; // ULTRA-MDN-1029
} // ULTRA-MDN-1029

export async function validateRecharge(
  carrierSlug: string,
  phoneNumber: string,
  planId?: string | number,
  amount?: number,
  mdn?: { barcode: string; kind: "fixed" | "range" } // ULTRA-MDN-1029
): Promise<ValidationResult> {
  const payload: Record<string, unknown> = { phone_number: phoneNumber };
  if (planId) payload.plan_id = planId;
  if (mdn) { // ULTRA-MDN-1029: MDN plan -> barcode (string); amount only for range plans
    payload.barcode = String(mdn.barcode); // ULTRA-MDN-1029
    if (mdn.kind === "range" && amount !== undefined && amount !== null) payload.amount = amount; // ULTRA-MDN-1029
  } else if (amount !== undefined && amount !== null) payload.amount = amount; // ULTRA-MDN-1029 (unchanged behavior without mdn)

  const raw = await callProxy({
    endpoint: `carriers/validate/${carrierSlug}`,
    method: "POST",
    payload,
  });

  // Proxy wraps responses: { success, data, error }
  const wrapper = raw as Record<string, unknown>;
  if (wrapper.success === false) {
    return { success: false, message: (wrapper.error as string) || "Validation failed" } as ValidationResult;
  }
  // Handle double-nested { data: { data: { amount, fee, tax, total } } }
  let result = (wrapper.data || wrapper) as Record<string, unknown>;
  if (result.data && typeof result.data === "object" && !Array.isArray(result.data)) {
    const inner = result.data as Record<string, unknown>;
    if (inner.amount !== undefined || inner.fee !== undefined || inner.total !== undefined) {
      result = inner;
    }
  }
  return result as ValidationResult;
}

// ADS-FOLLOWUPS-1008: Google Ads click IDs saved by the inline script in index.html (localStorage "cp_gclk": last click,
// 90 days). Only well-formed gclid / gbraid / wbraid, nothing else; undefined when there are none (then nothing is sent).
let clickIdSource: "url" | "cookie" | undefined; // CP-PROFIT-COVERAGE-1023: set by adClickIds(), read by storedVisitSource()
// CP-PROFIT-COVERAGE-1023: Google conversion-linker cookies (_gcl_aw/_gcl_gb/_gcl_ag = GCL.<ts>.<id>) when nothing is stored.
function gclCookieIds(): Record<string, string> {
  const out: Record<string, string> = {};
  try {
    const map: Record<string, string> = { _gcl_aw: "gclid", _gcl_gb: "gbraid", _gcl_ag: "wbraid" };
    for (const part of document.cookie.split(";")) {
      const i = part.indexOf("=");
      if (i < 0) continue;
      const name = part.slice(0, i).trim();
      const key = map[name];
      if (!key || out[key]) continue;
      const bits = decodeURIComponent(part.slice(i + 1).trim()).split(".");
      const id = bits.length >= 3 ? bits.slice(2).join(".") : "";
      if (bits[0] === "GCL" && /^[\w.~-]{1,512}$/.test(id)) out[key] = id;
    }
  } catch { /* ignore */ }
  return out;
}
function adClickIds(): Record<string, string> | undefined {
  clickIdSource = undefined; // CP-PROFIT-COVERAGE-1023
  try {
    const out: Record<string, string> = {};
    try { // CP-PROFIT-COVERAGE-1023: storage read kept as before, now inside its own try so the cookie fallback still runs
      const s = JSON.parse(localStorage.getItem("cp_gclk") || "null") as Record<string, unknown> | null;
      if (s && typeof s === "object" && Date.now() - Number(s.t) < 90 * 864e5) {
        for (const k of ["gclid", "gbraid", "wbraid"]) {
          const v = s[k];
          if (typeof v === "string" && /^[\w.~-]{1,512}$/.test(v)) out[k] = v;
        }
      }
    } catch { /* ignore */ }
    if (Object.keys(out).length) { clickIdSource = "url"; return out; } // CP-PROFIT-COVERAGE-1023
    const c = gclCookieIds(); // CP-PROFIT-COVERAGE-1023
    if (Object.keys(c).length) { clickIdSource = "cookie"; return c; } // CP-PROFIT-COVERAGE-1023
    return undefined;
  } catch {
    return undefined;
  }
}

// DECLINE-DIALOG-1008: same rule as useLang() (/es, /es/... or *-espanol pages are Spanish), read from the address bar.
function pageLang(): "en" | "es" {
  try {
    const p = window.location.pathname;
    return p === "/es" || p.startsWith("/es/") || /-espanol(\.html)?$/.test(p) ? "es" : "en";
  } catch {
    return "en";
  }
}

// AI-REFERRALS-1010b: where this visit came from, saved at landing by src/lib/visitSource.ts (sessionStorage "cp_vs"): referrer host,
// utm_source and landing path only (no query string, no click IDs, no PII). A synchronous storage read, no network call; undefined when
// nothing was saved (then nothing is sent). Never throws, never blocks the payment.
type VisitSource = { ref_host?: string; utm_source?: string; landing_path?: string; gad_source?: string; gad_campaignid?: string; click_id_source?: string }; // CP-PROFIT-COVERAGE-1023
function storedVisitSource(): VisitSource | undefined {
  const out: VisitSource = {};
  try {
    const s = JSON.parse(sessionStorage.getItem("cp_vs") || "null") as Record<string, unknown> | null;
    if (s && typeof s === "object") {
      for (const k of ["ref_host", "utm_source", "landing_path", "gad_source", "gad_campaignid"] as const) { // CP-PROFIT-COVERAGE-1023
        const v = s[k];
        if (typeof v === "string" && v.length > 0 && v.length <= 200) out[k] = v;
      }
    }
  } catch { /* ignore */ }
  try { if (clickIdSource) out.click_id_source = clickIdSource; } catch { /* ignore */ } // CP-PROFIT-COVERAGE-1023
  return Object.keys(out).length ? out : undefined;
}

// OURSIDE-RETRY-1012: retry context for this checkout session (sessionStorage "cp_ors:<kount_ssid>", written by Checkout after a
// data-error / refill-error reply). Booleans + method word only; undefined when nothing was recorded. Never throws.
function storedRetryMeta(payload: Record<string, unknown>): Record<string, unknown> | undefined {
  const out: Record<string, unknown> = {};
  try {
    const sid = typeof payload.kount_ssid === "string" ? payload.kount_ssid : "";
    const s = sid ? (JSON.parse(sessionStorage.getItem(`cp_ors:${sid}`) || "null") as Record<string, unknown> | null) : null;
    if (s && typeof s === "object") {
      const m = String(payload.payment_method || "").toLowerCase();
      const now = m.startsWith("card") ? "card" : m === "pockyt" ? "cashapp" : m;
      const prior = typeof s.failed_method === "string" ? s.failed_method : "";
      if (s.fallback_shown === true) { out.retry_after_data_err = true; out.method_switched = !!prior && prior !== now; }
      if (prior) out.prior_failed_method = prior;
      if (s.retry_offered === true) out.retry_offered = true;
      if (s.retry_clicked === true) out.retry_clicked = true;
    }
  } catch { /* ignore */ }
  // DECLINE-AB-1016: decline dialog A/B arm (session first, then per-phone)
  try {
    let ab = sessionStorage.getItem("cp_decline_ab_v1");
    if (ab !== "control" && ab !== "variant") {
      const d = String(payload.phone_number || "").replace(/\D/g, "");
      ab = d.length >= 10 ? localStorage.getItem(`cp_decline_ab_phone_v1:${d}`) : null;
    }
    if (ab === "control" || ab === "variant") out.decline_ab = ab;
  } catch { /* ignore */ }
  // CONSENT-EVERY-ATTEMPT-1016: checkout consent flag (+ browser language) so cellpay-proxy can record consent on this attempt's log row
  try {
    if (sessionStorage.getItem("cp_mkt_consent_v1") === "1") {
      out.mkt_consent = true;
      const bl = typeof navigator !== "undefined" && typeof navigator.language === "string" ? navigator.language.slice(0, 35) : "";
      if (/^[A-Za-z]{2,3}(-[A-Za-z0-9]{2,8})*$/.test(bl)) out.browser_language = bl;
    }
  } catch { /* ignore */ }
  // FUNDS-DECLINE-1016: recovery metadata only, never added to the CellPay payload.
  try {
    const f = readFunds(String(payload.phone_number || "").replace(/\D/g, "")); // KLARNA-FUNNEL-1017
    if (f && typeof f === "object" && !Array.isArray(f) && typeof f.ts === "number" && Date.now() - f.ts >= 0 && Date.now() - f.ts < 30 * 60_000) {
      out.decline_cls = "nsf";
      out.funds_ui = "v1";
      for (const k of ["klarna_offered", "klarna_clicked", "klarna_auth_declined"]) out[k] = f[k] === true;
    }
  } catch { /* ignore */ }
  try { if (String(payload.payment_method).toLowerCase() === "klarna") out.klarna_src = readKlarnaSrc(String(payload.phone_number || "").replace(/\D/g, "")); } catch { /* ignore */ } // KLARNA-FUNNEL-1017
  try { const rr = readRetryCtx(); if (rr) { out.retry_src = "refund_retry"; out.retry_from_carrier = rr.from_carrier; out.retry_action = rr.action; out.retry_cause = rr.cause; if (rr.stage === "late") out.retry_stage = "late"; } } catch { /* ignore */ } // REFUND-RETRY-1018 // REFUND-RETRY-LATE-1018
  try { Object.assign(out, gpApRetryMeta(payload.payment_method)); } catch { /* ignore */ } // GPAY-AP-LOG-1208: gp_autopay / gp_ap_drop (Google Pay only; never in the payload)
  return Object.keys(out).length ? out : undefined;
}

// ULTRA-MDN-1029: active MDN plan set by Checkout only when state matches; adds barcode/carrierId/plan_id/MDN to checkout/transaction.
let ultraMdnActive: { mdn: string; barcode: string; planId: string; carrierId: string | number; purchaseType?: string } | null = null; // ULTRA-MDN-1029 // PREP-META-1029
export function setUltraMdnActive(v: { mdn: string; barcode: string; planId: string; carrierId: string | number; purchaseType?: string } | null): void { ultraMdnActive = v; } // ULTRA-MDN-1029 // PREP-META-1029
export function applyUltraMdn(payload: Record<string, unknown>): Record<string, unknown> { // ULTRA-MDN-1029
  const u = ultraMdnActive; // ULTRA-MDN-1029
  if (!u || !u.barcode || String(payload.carrier_slug ?? "") !== "ultra-mobile") return payload; // ULTRA-MDN-1029
  let d = String(payload.phone_number ?? "").replace(/\D/g, ""); while (d.length > 10 && d.startsWith("1")) d = d.slice(1); // ULTRA-MDN-1029
  if (d !== u.mdn || String(payload.plan_id ?? payload.planId ?? "") !== u.planId) return payload; // ULTRA-MDN-1029: A path as today
  return { ...payload, barcode: String(u.barcode), carrierId: u.carrierId, plan_id: u.planId, phone_number: u.mdn, ...(u.purchaseType !== undefined ? { ultraPurchaseType: u.purchaseType } : {}) }; // ULTRA-MDN-1029 // PREP-META-1029
} // ULTRA-MDN-1029

// UA-BLANK-FIX-1130: the shared gateway drops the User-Agent header before cellpay-proxy (since Nov 28 11:40 AM CT). Send the browser's
// own navigator.userAgent inside site-only cp_dev (the proxy reads and deletes cp_dev; CellPay never sees it). Never throws.
export function withClientUa(payload: Record<string, unknown>): Record<string, unknown> { // UA-BLANK-FIX-1130
  try {
    const ua = typeof navigator !== "undefined" ? String(navigator.userAgent || "").slice(0, 512) : "";
    if (!ua) return payload;
    const dev = payload.cp_dev && typeof payload.cp_dev === "object" && !Array.isArray(payload.cp_dev) ? payload.cp_dev as Record<string, unknown> : {};
    return { ...payload, cp_dev: { ...dev, ua } };
  } catch { return payload; }
} // UA-BLANK-FIX-1130

export async function submitTransaction(
  payload: Record<string, unknown>,
  bearerToken?: string,
  opts?: ProxyCallOptions, // CHECKOUT-TIMEOUT-1023: optional; omitted = unchanged behavior
  uiLang?: "en" | "es", // POSTPAY-SMS-34332-1030
): Promise<unknown> {
  payload = applyUltraMdn(payload); // ULTRA-MDN-1029
  payload = withClientUa(payload); // UA-BLANK-FIX-1130
  return callProxy({ endpoint: "checkout/transaction", method: "POST", payload, bearerToken, click_ids: adClickIds(), lang: pageLang(), uiLang, visit_source: storedVisitSource(), retry_meta: storedRetryMeta(payload) }, opts); // CHECKOUT-TIMEOUT-1023 // POSTPAY-SMS-34332-1030
}

export async function fetchCheckoutConfig(): Promise<Record<string, unknown>> {
  const raw = await callProxy({ endpoint: "payments/checkout-client-config", method: "GET" });
  const wrapper = raw as Record<string, unknown>;
  let result = (wrapper.data || wrapper) as Record<string, unknown>;
  if (result.data && typeof result.data === "object" && !Array.isArray(result.data)) {
    result = result.data as Record<string, unknown>;
  }
  return result;
}

// Auth
export async function loginUser(email: string, password: string): Promise<unknown> {
  return callProxy({
    endpoint: "auth/login",
    method: "POST",
    payload: { email, password },
  });
}

export async function registerUser(email: string, password: string, name: string): Promise<unknown> {
  return callProxy({
    endpoint: "auth/register",
    method: "POST",
    payload: { email, password, name },
  });
}

// PayPal
export async function createPayPalOrder(payload: Record<string, unknown>): Promise<unknown> {
  return callProxy({ endpoint: "payments/paypal/create-order", method: "POST", payload });
}

export async function capturePayPalOrder(payload: Record<string, unknown>): Promise<unknown> {
  return callProxy({ endpoint: "payments/paypal/capture-order", method: "POST", payload });
}

// Plaid
export async function createPlaidLinkToken(payload: Record<string, unknown>): Promise<unknown> {
  return callProxy({ endpoint: "payments/plaid/link-token", method: "POST", payload });
}

export async function exchangePlaidToken(payload: Record<string, unknown>): Promise<unknown> {
  return callProxy({ endpoint: "payments/plaid/exchange-token", method: "POST", payload });
}

// Plaid v2 (Pay by Bank): dedicated cellpay-proxy actions; the proxy calls CellPay. Raw payments/plaid/exchange-token stays blocked.
export async function plaidV2LinkToken(payload: Record<string, unknown>): Promise<unknown> {
  return callProxy({ endpoint: "plaid-v2/link-token", method: "POST", payload });
}

export async function plaidV2Exchange(payload: Record<string, unknown>): Promise<unknown> {
  return callProxy({ endpoint: "plaid-v2/exchange", method: "POST", payload });
}

// Apple Pay session
export async function createApplePaySession(payload: Record<string, unknown>): Promise<unknown> {
  return callProxy({ endpoint: "payments/apple-pay/session", method: "POST", payload });
}

// Klarna session
export async function createKlarnaSession(payload: Record<string, unknown>): Promise<unknown> {
  let klarna_log: { lang?: "en" | "es"; src?: string } | undefined; // KLARNA-LOG-1017
  try { klarna_log = { lang: pageLang(), src: readKlarnaSrc(String(payload.phone_number || "").replace(/\D/g, "")) }; } catch { klarna_log = undefined; } // KLARNA-LOG-1017
  return callProxy({ endpoint: "payments/klarna/session", method: "POST", payload, klarna_log }); // KLARNA-LOG-1017
}

// Pockyt (Cash App) session status
export async function fetchPockytSessionStatus(
  sessionId: string,
  pendingLogId?: string,
): Promise<Record<string, unknown>> {
  const raw = await callProxy({
    endpoint: `payments/pockyt/session/${sessionId}/status`,
    method: "GET",
    payload: pendingLogId ? { pending_log_id: pendingLogId } : undefined,
  });
  const wrapper = raw as Record<string, unknown>;
  let result = (wrapper.data || wrapper) as Record<string, unknown>;
  if (result.data && typeof result.data === "object" && !Array.isArray(result.data)) {
    result = result.data as Record<string, unknown>;
  }
  return result;
}

// User profile
export async function fetchUserProfile(): Promise<Record<string, unknown>> {
  const raw = await callProxy({ endpoint: "users/profile", method: "GET" });
  const wrapper = raw as Record<string, unknown>;
  let result = (wrapper.data || wrapper) as Record<string, unknown>;
  // Unwrap nested data layers: { data: { data: { user: {...} } } }
  if (result.data && typeof result.data === "object" && !Array.isArray(result.data)) {
    result = result.data as Record<string, unknown>;
  }
  if (result.user && typeof result.user === "object") {
    result = result.user as Record<string, unknown>;
  }
  return result;
}

export async function updateUserProfile(payload: Record<string, unknown>): Promise<Record<string, unknown>> {
  const raw = await callProxy({ endpoint: "users/profile", method: "PATCH", payload });
  const wrapper = raw as Record<string, unknown>;
  if (wrapper.success === false) {
    throw new Error((wrapper.error as string) || "Failed to update profile");
  }
  let result = (wrapper.data || wrapper) as Record<string, unknown>;
  if (result.data && typeof result.data === "object" && !Array.isArray(result.data)) {
    result = result.data as Record<string, unknown>;
  }
  return result;
}
