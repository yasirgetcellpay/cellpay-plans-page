import { tmoCapMax, tmoCapBlocked, tmoCapMsg } from "@/lib/tmoCap"; // TMO-CAP-200-1022
import { useState, useCallback, useEffect, useRef } from "react"; // VZ-PREPAID-GUARD-1017
import { Phone, DollarSign, Loader2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useNavigate, useSearchParams, useLocation } from "react-router-dom"; // VZ-PREPAID-GUARD-1017
import { isCarrierPaused, pausedCarrierText } from "@/config/pausedCarriers"; // EMERG-PAUSE-TMO-BOOST-ATT-1213
import { PaymentBar } from "@/components/PaymentBar";
// PAYCOPY-1008: shared payment list (follows src/config/paymentFlags.ts)
import { payBrandsComma, PAYPAL_SHOWN } from "@/content/paymentMethods";
// LPX-1010 (SPEC-LPX-3): FAQ text moved to src/content/goPage.ts (shared with the static shell), carrier sentence, plan names.
import { GO_AD_NAMES, goFaqsEn, goFaqsEs, goCarrierSentence, goTileName, goUsesPayWording, goAutoPayLine, goKeywordsFor, goIndepLine } from "@/content/goPage"; // LPX-1017 // SPEC-DISCLOSURE-1201
// TOP4-T1-1009: customer-facing carrier names in labels (display only)
import { displayCarrierName, trademarkCarrierName, activeLineNote, refundFaq } from "@/content/carrierHero";
// LPX-1010: guest/phone wording for the H1, title and subline (same table the static shell uses).
import { goLpxForCarrier } from "@/content/goCopy";
import { PlanGrid } from "@/components/PlanGrid";
import { ultraPlanLabel } from "@/content/ultraPlanLabel"; // ULTRA-MSG-1024
import { useUltraSmart } from "@/hooks/useUltraSmart"; // ULTRA-SMART-PREVENT-1024
import { useTmoLastPlan } from "@/hooks/useTmoLastPlan"; // REFILL-PREVENT-TMO-1026
import { TmoLastPlanNotice } from "@/components/TmoLastPlanNotice"; // REFILL-PREVENT-TMO-1026
import { tmoText } from "@/lib/tmoLastPlan"; // REFILL-PREVENT-TMO-1026
import { ultraHealthText } from "@/lib/ultraSmart"; // ULTRA-SMART-PREVENT-1024
import { UltraSmartNotice } from "@/components/UltraSmartNotice"; // ULTRA-SMART-PREVENT-1024
import { RP_P4_DEAD_AMOUNTS, RP_P2c_DISC_24H } from "@/lib/refillPreventFlags"; // LYCA-SKU-FIX-1024
import { fetchDeadAmounts, isDeadAmount, deadLabel, type DeadAmount, checkDiscBlock, discBlockText, withTimeout, rpEvent, rpVariant } from "@/lib/refillPrevent"; // LYCA-SKU-FIX-1024
import { Button } from "@/components/ui/button"; // METRO-FIRSTSCREEN-1023b
import { fetchCarrierView, verifyPhone, type CarrierViewData } from "@/services/apiWrapper";
import { applySeoHead } from "@/lib/seo";
import { feeCopy1019 } from "@/lib/feeCopy1019"; // METRO-FEECOPY-1019
import { takeCheckoutPrefill } from "@/lib/checkoutResume";
import { t, type Language } from "@/lib/i18n";
import cellpayLogo from "@/assets/cellpay-logo.svg";
import { a11yFill, a11yText } from "@/lib/a11yColor"; // A11Y-WCAG-1201-D4
const PRIMARY_FILL = a11yFill("#55bb25"); // A11Y-WCAG-1201-D4: shadcn Button (bg-primary) fill behind white text
const okGreen = a11yText("#55bb25"); // A11Y-WCAG-1201-D4: "✓ Paying" line on bg-card
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";

/**
 * GO-1 / GO-1b / GO-2 dedicated paid-ad lander (refill.cellpay.us/go/* and /es/go/*).
 * noindex, ads only. No carrier nav. Legal footer only.
 * Same 3-step checkout hand-off as DynamicCarrier (number → amount → pay).
 * Auto Pay: optional unchecked checkbox + benefit line; never required, never pre-checked.
 * GO-2: guest/phone FAQs first; tighter above-fold phone+amount/plan; ES chrome.
 */

const formatPhone = (value: string): string => {
  let raw = value.replace(/\D/g, "");
  if (raw.length === 11 && raw.startsWith("1")) raw = raw.slice(1);
  if (raw.length >= 10 && raw.startsWith("1")) raw = raw.slice(1);
  const digits = raw.slice(0, 10);
  if (digits.length === 0) return "";
  if (digits.length <= 3) return `(${digits}`;
  if (digits.length <= 6) return `(${digits.slice(0, 3)}) ${digits.slice(3)}`;
  return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
};

interface NormalizedPlan {
  plan_id: string;
  price: string;
  highlight: string;
  amount: number;
  name: string;
  carrierId?: number;
}

const sanitizeText = (s: string): string =>
  s.replace(/[\uFFFD\u0000-\u001F\u007F-\u009F]/g, "").replace(/\s+/g, " ").trim();

const normalizeHighlight = (raw: string, amount: number): string => {
  const cleaned = sanitizeText(raw);
  if (!cleaned) return amount > 0 ? `$${amount} Refill` : "Prepaid Refill";
  if (/^topup/i.test(cleaned)) return amount > 0 ? `$${amount} Refill` : cleaned;
  return cleaned;
};

// PLAN-RANGES-1016: per-carrier amount limits on top of the API range, hidden plans, and range messages.
const PR_LIMITS: Record<string, { min?: number; max: number }> = { "topup-at": { min: 15, max: 100 }, verizon: { min: 15, max: 150 }, boost: { max: 199 } }; // PLAN-RANGES-1016
const prMin = (slug: string, apiMin: number): number => Math.max(apiMin, PR_LIMITS[slug]?.min ?? apiMin); // PLAN-RANGES-1016
const prMax = (slug: string, apiMax: number): number => Math.min(apiMax, PR_LIMITS[slug]?.max ?? apiMax); // PLAN-RANGES-1016
const prRangeMsg = (slug: string, lang: string): string | null => // PLAN-RANGES-1016
  slug === "topup-at" ? (lang === "es" ? "Pagos de AT&T: de $15 a $100" : "AT&T payments: $15 to $100")
  : slug === "verizon" ? (lang === "es" ? "Pagos de Verizon: de $15 a $150" : "Verizon payments: $15 to $150")
  : null;
const dropHiddenPlans = <T extends { plan_id: string; amount: number }>(slug: string, list: T[]): T[] => // PLAN-RANGES-1016
  list.filter((p) => p.plan_id !== "8282" && p.plan_id !== "325635" && p.plan_id !== "547871" && p.plan_id !== "32993000" && p.plan_id !== "8947005" && !(PR_LIMITS[slug] && slug !== "boost" && p.amount > PR_LIMITS[slug].max) && !tmoCapBlocked(slug, p.amount)); /* TMO-CAP-200-1022 */ // H2O-HIDE-325635-1017 // PLAN-BLOCK-CLEANUP-1017 // ULTRA64-HIDE-1017 // LYCA10-HIDE-1017

function normalizePlans(plans: Array<Record<string, unknown>>): NormalizedPlan[] {
  return plans.map((p) => {
    const id = String(p.plan_id || p.planId || p.id || p.ID || "");
    const amt = Number(p.amount || p.price || p.Amount || 0);
    const rawName = String(p.name || p.Name || p.description || "");
    const carrier = p.carrier;
    const carrierIdNum =
      typeof carrier === "number"
        ? carrier
        : typeof carrier === "string" && carrier !== ""
        ? Number(carrier)
        : undefined;
    const cleanName = normalizeHighlight(rawName, amt);
    return {
      plan_id: id,
      price: `$${amt}`,
      highlight: cleanName,
      amount: amt,
      name: cleanName,
      carrierId: Number.isFinite(carrierIdNum) ? (carrierIdNum as number) : undefined,
    };
  });
}

const sanitizeAmountInput = (raw: string): string => {
  let s = (raw || "").replace(/[^0-9.]/g, "");
  const dot = s.indexOf(".");
  if (dot !== -1) s = s.slice(0, dot + 1) + s.slice(dot + 1).replace(/\./g, "").slice(0, 2);
  s = s.replace(/^0+(?=\d)/, "");
  if (s.startsWith(".")) s = "0" + s;
  const [intPart, dec] = s.split(".");
  return intPart.slice(0, 6) + (dec !== undefined ? "." + dec : "");
};

const parsePastedAmount = (text: string): string => {
  const m = (text || "").replace(/[$\s]/g, "").match(/\d[\d,]*(?:\.\d*)?|\.\d+/);
  return m ? sanitizeAmountInput(m[0].replace(/,/g, "")) : "";
};

const parseAmountDollars = (s: string): number => {
  if (!s) return NaN;
  const n = Number(s);
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : NaN;
};

const normalizeAmountOnBlur = (s: string): string => {
  const n = parseAmountDollars(s);
  if (!Number.isFinite(n)) return "";
  return s.includes(".") ? n.toFixed(2) : String(n);
};

const AMOUNT_STEP_CENTS = 100;

const getAmountProblem = (
  text: string,
  n: number,
  min: number,
  max: number,
): "empty" | "range" | "step" | null => {
  if (!text || !Number.isFinite(n)) return "empty";
  if (n < min || n > max) return "range";
  if (Math.round(n * 100) % AMOUNT_STEP_CENTS !== 0) return "step";
  return null;
};

const formatDollars = (n: number): string => (Number.isInteger(n) ? String(n) : n.toFixed(2));

const wholeDollarMessage = (lang: string, n: number): string =>
  lang === "es"
    ? `Ingrese un monto en dólares enteros (por ejemplo $${Math.floor(n)} o $${Math.ceil(n)}).`
    : `Please enter a whole-dollar amount (for example $${Math.floor(n)} or $${Math.ceil(n)}).`;

/** PAY-1 canonical list (card brands + wallets checkout really accepts). PAYCOPY-1008: from the shared list. */
// CLS-FIX-1124: intrinsic /go header logo size per carrier slug (same numbers as LOGO_DIMS in DynamicCarrier.tsx / vite.config.ts), so the
// logo box is reserved before the image arrives. CSS still sets the height (28 / 36 px); unknown slugs keep 94x28.
const GO_LOGO_DIMS: Record<string, [number, number]> = {
  s1: [479, 105], "topup-crc": [234, 52], metropcs: [94, 41], tmobile: [52, 52], "topup-at": [560, 120], verizon: [475, 106],
  boost: [225, 225], h2o: [241, 76], lyca: [314, 123], net10: [140, 64], pageplus: [265, 73], pageplusadd: [265, 73],
  tracfone: [180, 84], "ultra-mobile": [801, 501], "straight-talk": [117, 75],
};
const PAY_METHODS = payBrandsComma();

/**
 * GO-COPY-1008: wallet marks under the fee line (Cash App, PayPal, Apple Pay, Google Pay, Klarna = live checkout tabs).
 * Small inline SVGs, fixed 16px height. Keep byte-identical with GO_PAY_MARKS in vite.config.ts (goFirstScreen) so nothing moves.
 */
const GO_PAY_MARKS =
  '<svg width="16" height="16" viewBox="0 0 20 20" role="img" aria-label="Cash App"><rect width="20" height="20" rx="4" fill="#00D632"/><text x="10" y="14.5" text-anchor="middle" font-family="Arial,sans-serif" font-weight="900" font-size="13" fill="#fff">$</text></svg>' +
  (PAYPAL_SHOWN ? '<svg width="46" height="16" viewBox="0 0 46 16" role="img" aria-label="PayPal"><text x="0" y="12.5" font-family="Arial,sans-serif" font-weight="900" font-size="13" font-style="italic" fill="#003087">Pay</text><text x="23" y="12.5" font-family="Arial,sans-serif" font-weight="900" font-size="13" font-style="italic" fill="#009cde">Pal</text></svg>' : "") + // PAYCOPY-1008: PayPal mark only while PayPal is offered
  '<svg width="38" height="16" viewBox="0 0 48 20" role="img" aria-label="Apple Pay"><rect width="48" height="20" rx="4" fill="#000"/><path d="M11.4 7.1c-.4.5-1 .9-1.6.8-.1-.6.2-1.3.6-1.7.4-.5 1.1-.8 1.6-.9.1.7-.2 1.3-.6 1.8zm.6.9c-.9-.1-1.6.5-2 .5s-1-.5-1.7-.5c-.9 0-1.7.5-2.1 1.3-.9 1.6-.2 4 .7 5.3.4.6.9 1.3 1.6 1.3.6 0 .9-.4 1.7-.4s1 .4 1.7.4c.7 0 1.2-.6 1.6-1.3.5-.7.7-1.4.7-1.5-.1 0-1.4-.5-1.4-2.1 0-1.3 1.1-1.9 1.1-2-.6-.9-1.5-1-1.9-1z" fill="#fff"/><text x="18" y="14" font-family="Arial,sans-serif" font-weight="700" font-size="10" fill="#fff">Pay</text></svg>' +
  '<svg width="32" height="16" viewBox="0 0 40 20" role="img" aria-label="Google Pay"><rect x=".5" y=".5" width="39" height="19" rx="4" fill="#fff" stroke="#dadce0"/><text x="5" y="14" font-family="Arial,sans-serif" font-weight="700" font-size="11" fill="#4285F4">G</text><text x="16" y="14" font-family="Arial,sans-serif" font-weight="700" font-size="10" fill="#5f6368">Pay</text></svg>' +
  '<svg width="45" height="16" viewBox="0 0 56 20" role="img" aria-label="Klarna"><rect width="56" height="20" rx="4" fill="#FFA8CD"/><text x="28" y="14" text-anchor="middle" font-family="Arial,sans-serif" font-weight="900" font-size="10" fill="#0A0A0A">Klarna.</text></svg>';

/** GO-COPY-1008: route descriptions say "Low service fee"; show "Service fee shown before you pay" (EN/ES). Same as goFeeCopy in vite.config.ts. */
const goFeeCopy = (s: string): string =>
  s
    .replace("Low service fee shown before you pay", "Service fee shown before you pay")
    .replace("Cargo por servicio bajo, mostrado antes de pagar", "Cargo por servicio mostrado antes de pagar");

// LPX-1010 (SPEC-LPX-3): GO_AD_NAMES, goFaqsEn and goFaqsEs now live in src/content/goPage.ts (unchanged text).

export interface GoLanderProps {
  carrierName: string;
  carrierSlug: string;
  carrierId: number;
  brandColor: string;
  logo?: string;
  /** Keyword-matched H1, e.g. "Pay Your Boost Mobile Bill Online" */
  h1: string;
  title: string;
  description: string;
  lang?: Language;
  metroFirstScreen?: boolean; // METRO-FIRSTSCREEN-1023b
  firstScreenPhoneLabel?: string; // FIRSTSCREEN-PAY-EXTEND-1026
  firstScreenCta?: string; // FIRSTSCREEN-PAY-EXTEND-1026
}

// STICKY-CONSENT-CLEAR-1118: the mobile Total / Pay bar stays hidden (no paint, no taps, no focus) until the SMS consent label
// is fully above the bar's top edge (or scrolled off the top), and hides again if consent comes back into the bar zone. Visibility
// only: Pay handler, disabled logic, prices and copy are unchanged. IntersectionObserver plus a scroll/resize fallback. Fail-safe:
// if the consent label is not found after 3 s the bar shows, with console.warn + dataLayer event sticky_consent_fallback.
const STICKY_HIDDEN: React.CSSProperties = { visibility: "hidden", opacity: 0, pointerEvents: "none" }; // STICKY-CONSENT-CLEAR-1118
function useStickyConsentClear(barRef: { current: HTMLDivElement | null }, active: boolean): boolean { // STICKY-CONSENT-CLEAR-1118
  const [clear, setClear] = useState(false); // STICKY-CONSENT-CLEAR-1118
  useEffect(() => { // STICKY-CONSENT-CLEAR-1118
    if (!active || typeof window === "undefined") return; // STICKY-CONSENT-CLEAR-1118
    const findLabel = () => document.querySelector<HTMLElement>("label[data-sms-optin]"); // STICKY-CONSENT-CLEAR-1118
    const barHeight = () => (barRef.current && barRef.current.offsetHeight > 0 ? barRef.current.offsetHeight : 64); // STICKY-CONSENT-CLEAR-1118
    let raf = 0; // STICKY-CONSENT-CLEAR-1118
    let io: IntersectionObserver | null = null; // STICKY-CONSENT-CLEAR-1118
    const update = () => { // STICKY-CONSENT-CLEAR-1118
      raf = 0; // STICKY-CONSENT-CLEAR-1118
      const label = findLabel(); // STICKY-CONSENT-CLEAR-1118
      if (!label) return; // STICKY-CONSENT-CLEAR-1118
      const bar = barRef.current; // STICKY-CONSENT-CLEAR-1118
      const barTop = bar && bar.offsetHeight > 0 ? bar.getBoundingClientRect().top : window.innerHeight - barHeight(); // STICKY-CONSENT-CLEAR-1118
      const lr = label.getBoundingClientRect(); // CONSENT-OVERLAY-CLEAR-1119
      const bottom = lr.bottom; // STICKY-CONSENT-CLEAR-1118 // CONSENT-OVERLAY-CLEAR-1119
      const ban = document.querySelector<HTMLElement>('[data-ccpa-dock="top"]'); // CONSENT-OVERLAY-CLEAR-1119: top-docked privacy notice
      const banBottom = ban ? ban.getBoundingClientRect().bottom : 0; // CONSENT-OVERLAY-CLEAR-1119
      const underBanner = banBottom > 0 && lr.top < banBottom && bottom > banBottom; // CONSENT-OVERLAY-CLEAR-1119: consent partly under the notice = bar hidden (notice bottom acts as viewport top)
      setClear((bottom <= barTop || bottom <= 0) && !underBanner); // STICKY-CONSENT-CLEAR-1118 // CONSENT-OVERLAY-CLEAR-1119
      if (!io && typeof IntersectionObserver !== "undefined") { // STICKY-CONSENT-CLEAR-1118
        io = new IntersectionObserver(() => schedule(), { rootMargin: `0px 0px -${barHeight()}px 0px`, threshold: [0, 1] }); // STICKY-CONSENT-CLEAR-1118
        io.observe(label); // STICKY-CONSENT-CLEAR-1118
      } // STICKY-CONSENT-CLEAR-1118
    }; // STICKY-CONSENT-CLEAR-1118
    const schedule = () => { if (!raf) raf = window.requestAnimationFrame(update); }; // STICKY-CONSENT-CLEAR-1118
    const timer = window.setTimeout(() => { // STICKY-CONSENT-CLEAR-1118
      if (findLabel()) return; // STICKY-CONSENT-CLEAR-1118
      setClear(true); // STICKY-CONSENT-CLEAR-1118
      console.warn("sticky_consent_fallback: SMS consent label not found after 3 s; showing the Pay bar"); // STICKY-CONSENT-CLEAR-1118
      const w = window as unknown as { dataLayer?: unknown[] }; // STICKY-CONSENT-CLEAR-1118
      (w.dataLayer = w.dataLayer || []).push({ event: "sticky_consent_fallback", page_path: window.location.pathname }); // STICKY-CONSENT-CLEAR-1118
    }, 3000); // STICKY-CONSENT-CLEAR-1118
    window.addEventListener("scroll", schedule, { passive: true }); // STICKY-CONSENT-CLEAR-1118
    window.addEventListener("resize", schedule); // STICKY-CONSENT-CLEAR-1118
    window.addEventListener("orientationchange", schedule); // STICKY-CONSENT-CLEAR-1118
    schedule(); // STICKY-CONSENT-CLEAR-1118
    return () => { // STICKY-CONSENT-CLEAR-1118
      window.clearTimeout(timer); // STICKY-CONSENT-CLEAR-1118
      if (raf) window.cancelAnimationFrame(raf); // STICKY-CONSENT-CLEAR-1118
      window.removeEventListener("scroll", schedule); // STICKY-CONSENT-CLEAR-1118
      window.removeEventListener("resize", schedule); // STICKY-CONSENT-CLEAR-1118
      window.removeEventListener("orientationchange", schedule); // STICKY-CONSENT-CLEAR-1118
      if (io) io.disconnect(); // STICKY-CONSENT-CLEAR-1118
    }; // STICKY-CONSENT-CLEAR-1118
  }, [active, barRef]); // STICKY-CONSENT-CLEAR-1118
  return clear; // STICKY-CONSENT-CLEAR-1118
} // STICKY-CONSENT-CLEAR-1118

const GoLander = ({
  carrierName: initialName,
  carrierSlug,
  carrierId: initialCarrierId,
  brandColor,
  logo,
  h1,
  title,
  description,
  lang = "en",
  metroFirstScreen = false, // METRO-FIRSTSCREEN-1023b
  firstScreenPhoneLabel, // FIRSTSCREEN-PAY-EXTEND-1026
  firstScreenCta, // FIRSTSCREEN-PAY-EXTEND-1026
}: GoLanderProps) => {
  const navigate = useNavigate();
  const location = useLocation(); // VZ-PREPAID-GUARD-1017
  const focusedPhone = useRef<string | null>(null); // VZ-PREPAID-GUARD-1017
  const [searchParams] = useSearchParams();
  const tr = t(lang);
  const lpx = goLpxForCarrier(carrierSlug, lang === "es" ? "es" : "en"); // LPX-1010
  const { toast } = useToast();

  const [phone, setPhone] = useState(() => formatPhone(takeCheckoutPrefill(carrierSlug)));
  const [smsOptIn, setSmsOptIn] = useState(false); // SMS-34332-PHONE-1106
  const smsOptInRef = useRef(false); // SMS-34332-PHONE-1106
  const [amount, setAmount] = useState("");
  const [loading, setLoading] = useState(true);
  const [verifying, setVerifying] = useState(false);
  const [inlineError, setInlineError] = useState<string | null>(null);
  const [phoneErr, setPhoneErr] = useState<string | null>(null); // A11Y-WCAG-1201 A9: same words as the phone error toast/inline error
  const [amountTouched, setAmountTouched] = useState(false);
  // Optional Auto Pay interest on the lander — never pre-checked, never required to pay.
  // Real Auto Pay opt-in stays unchecked-by-default on Checkout.
  const [autoPayInterest, setAutoPayInterest] = useState(false);

  const isEs = lang === "es"; // CLS-FIX-1124-v2: moved up (was below) so the initial label name can use it
  // CLS-FIX-1124-v2 (1A): start EN AT&T / Boost with the short name the API settles to, so the phone label does not wrap then unwrap (16.5 px jump).
  const initialLabelName = !isEs && initialName === "AT&T Prepaid" ? "AT&T" : !isEs && initialName === "Boost Mobile" ? "Boost" : initialName;
  const [carrierName, setCarrierName] = useState(initialLabelName);
  // TOP4-T1-1009: "T-Mobile Prepaid" / "Verizon Prepaid" in labels; carrierName (API name) still goes to checkout unchanged.
  const shownName = displayCarrierName(carrierName, lang === "es" ? "es" : "en");
  const [carrierId, setCarrierId] = useState(initialCarrierId);
  const carrierPaused = isCarrierPaused(carrierSlug, carrierId); // EMERG-PAUSE-TMO-BOOST-ATT-1213
  const [showRange, setShowRange] = useState(false);
  const [showFixedPlans, setShowFixedPlans] = useState(false);
  const [rangeMin, setRangeMin] = useState(5);
  const [rangeMax, setRangeMax] = useState(300);
  const [rangePlanId, setRangePlanId] = useState<string>("");
  const [rangeCarrierId, setRangeCarrierId] = useState<number | undefined>(undefined);
  const [plans, setPlans] = useState<NormalizedPlan[]>([]);
  const [deadList, setDeadList] = useState<DeadAmount[]>([]); // LYCA-SKU-FIX-1024
  useEffect(() => { // LYCA-SKU-FIX-1024
    if (!RP_P4_DEAD_AMOUNTS || carrierSlug === "ultra-mobile") return; // LYCA-SKU-FIX-1024
    let cancelled = false; void fetchDeadAmounts().then((items) => { if (!cancelled) setDeadList(items); }).catch(() => {}); return () => { cancelled = true; }; // LYCA-SKU-FIX-1024
  }, [carrierSlug]); // LYCA-SKU-FIX-1024
  const deadShown = RP_P4_DEAD_AMOUNTS && plans.some((p) => isDeadAmount(deadList, carrierSlug, p.plan_id, p.amount)); // LYCA-SKU-FIX-1024
  const deadLogged = useRef(false); // LYCA-SKU-FIX-1024
  useEffect(() => { if (deadShown && !deadLogged.current) { deadLogged.current = true; rpEvent("rp_dead_amount_shown", carrierSlug, rpVariant()); } }, [deadShown, carrierSlug]); // LYCA-SKU-FIX-1024

  // noindex + ads SEO (static shells also ship noindex)
  useEffect(() => {
    const seoPath = typeof window !== "undefined" ? window.location.pathname : "/"; // SPEC-GO-EN-REFILL-1110
    const seoKeywords = (seoPath === "/go/simple" || seoPath === "/go/simple/") ? undefined : goKeywordsFor(carrierSlug, lang === "es" ? "es" : "en"); // SPEC-GO-EN-REFILL-1110
    applySeoHead({ title: lpx?.title ?? title, description: feeCopy1019(carrierSlug, lang, goFeeCopy(description)), keywords: seoKeywords, path: seoPath }); // LPX-1017 // METRO-FEECOPY-1019 // SPEC-GO-EN-REFILL-1110
    let tag = document.querySelector('meta[name="robots"]');
    if (!tag) {
      tag = document.createElement("meta");
      tag.setAttribute("name", "robots");
      document.head.appendChild(tag);
    }
    const prev = tag.getAttribute("content");
    tag.setAttribute("content", "noindex,follow");
    return () => {
      if (prev !== null) tag!.setAttribute("content", prev);
      else tag!.setAttribute("content", "index,follow");
    };
  }, [title, description]);

  const handlePhoneChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    setPhone(formatPhone(e.target.value));
    setInlineError(null);
    setPhoneErr(null); // A11Y-WCAG-1201 A9
  }, []);

  const handleAmountChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    setInlineError(null);
    setAmountTouched(false);
    setAmount(sanitizeAmountInput(e.target.value));
  }, []);

  const handleAmountPaste = useCallback((e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    setInlineError(null);
    setAmount(parsePastedAmount(e.clipboardData.getData("text")));
    setAmountTouched(true);
  }, []);

  const handleAmountBlur = useCallback(() => {
    setAmount((a) => normalizeAmountOnBlur(a));
    setAmountTouched(true);
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const data: CarrierViewData = await fetchCarrierView(carrierSlug);
        if (cancelled) return;

        if (data.carrier?.name) setCarrierName(data.carrier.name);
        if (data.carrier?.carrierId) setCarrierId(data.carrier.carrierId);

        const cp = data.carrier_plans;
        const rootFp = (data as Record<string, unknown>).fixed_plans;
        const nestedFp =
          cp && !Array.isArray(cp) ? (cp as Record<string, unknown>).fixed_plans : undefined;
        const fp = (rootFp ?? nestedFp) as
          | Array<Record<string, unknown>>
          | { rangePlan?: boolean | string; plans?: Array<Record<string, unknown>>; [k: string]: unknown }
          | undefined;

        const cpRange =
          cp &&
          !Array.isArray(cp) &&
          (cp.rangePlan === true || (typeof cp.rangePlan === "string" && cp.rangePlan !== ""));

        const fpRange =
          (Array.isArray(fp) && fp.length > 0) ||
          (fp &&
            !Array.isArray(fp) &&
            (fp.rangePlan === true || (typeof fp.rangePlan === "string" && fp.rangePlan !== "")));

        if (cpRange && cp && !Array.isArray(cp)) {
          setShowRange(true);
          setRangeMin(prMin(carrierSlug, cp.carrier?.rangeMin ?? 5)); // PLAN-RANGES-1016
          setRangeMax(
            tmoCapMax(carrierSlug, prMax(carrierSlug, cp.carrier?.rangeMax ?? 300)), // TMO-CAP-200-1022 // PLAN-RANGES-1016: topup-at 100, verizon 150, boost 199
          );
          if (typeof cp.rangePlan === "string" && cp.rangePlan !== "") {
            setRangePlanId(cp.rangePlan);
          } else if (cp.carrier?.rangePlan) {
            setRangePlanId(String(cp.carrier.rangePlan));
          }
          const rcRaw =
            (cp.carrier as Record<string, unknown> | undefined)?.id ??
            (cp.carrier as Record<string, unknown> | undefined)?.ID;
          const rcNum = typeof rcRaw === "number" ? rcRaw : rcRaw != null ? Number(rcRaw) : NaN;
          if (Number.isFinite(rcNum)) setRangeCarrierId(rcNum);
        } else {
          setShowRange(false);
        }

        if (fpRange && fp && !Array.isArray(fp) && Array.isArray(fp.plans) && fp.plans.length > 0) {
          setShowFixedPlans(true);
          setPlans(dropHiddenPlans(carrierSlug, normalizePlans(fp.plans))); // PLAN-RANGES-1016
        } else if (Array.isArray(fp) && fp.length > 0) {
          setShowFixedPlans(true);
          setPlans(dropHiddenPlans(carrierSlug, normalizePlans(fp as Array<Record<string, unknown>>))); // PLAN-RANGES-1016
        } else if (cp && !cpRange) {
          if (Array.isArray(cp)) {
            setShowFixedPlans(true);
            // Straight Talk API returns wireless + Broadband-* + addon-* together; ads lander shows wireless only.
            const raw = cp as Array<Record<string, unknown>>;
            const filtered =
              carrierSlug === "straight-talk"
                ? raw.filter((p) => {
                    const id = String(p.plan_id || p.planId || p.id || p.ID || "");
                    return !/^(broadband-|addon-)/i.test(id);
                  })
                : raw;
            setPlans(dropHiddenPlans(carrierSlug, normalizePlans(filtered))); // PLAN-RANGES-1016
          } else if (Array.isArray(cp.plans) && cp.plans.length > 0) {
            setShowFixedPlans(true);
            setPlans(dropHiddenPlans(carrierSlug, normalizePlans(cp.plans))); // PLAN-RANGES-1016
          }
        } else {
          setShowFixedPlans(false);
        }
      } catch (err) {
        console.warn("GoLander: failed to load carrier view for", carrierSlug, err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [carrierSlug]);

  // VZ-PREPAID-GUARD-1017: focus once after the visible field renders, without changing its value.
  useEffect(() => {
    if (loading || location.state?.focusPhone !== true || focusedPhone.current === location.key) return;
    const input = document.getElementById("go-phone-input");
    if (input instanceof HTMLInputElement) { input.focus(); focusedPhone.current = location.key; }
  }, [loading, location.key, location.state]);

  useEffect(() => {
    if (loading) return;
    const raw = searchParams.get("amount");
    if (!raw) return;
    const n = parseInt(raw, 10);
    if (!Number.isFinite(n) || n <= 0) return;
    if (showRange) {
      setAmount(String(Math.min(Math.max(n, rangeMin), rangeMax)));
    } else if (showFixedPlans && plans.length > 0) {
      const match = plans.find((p) => p.amount === n);
      if (match) setAmount(String(match.amount));
    } else {
      setAmount(String(n));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading]);

  const phoneDigits = phone.replace(/\D/g, "");
  const ultraSmart = useUltraSmart(carrierSlug, phoneDigits, true, plans, (plan) => setAmount(String(plan.amount))); // ULTRA-SMART-PREVENT-1024
  const tmoSmart = useTmoLastPlan(carrierSlug, phoneDigits, phoneDigits.length === 10, plans, (plan) => setAmount(String(plan.amount))); // REFILL-PREVENT-TMO-1026
  const amountNum = parseAmountDollars(amount) || 0;
  const amountProblem = getAmountProblem(amount, amountNum, rangeMin, rangeMax);
  const rangeAmountValid = amountProblem === null;
  const amountMessage =
    amountProblem === "range"
      ? tmoCapBlocked(carrierSlug, amountNum) ? tmoCapMsg(lang) /* TMO-CAP-200-1022 */ : (carrierSlug === "boost" && amountNum > 199 ? (lang === "es" ? "Pagos de Boost: máximo $199" : "Boost payments max $199") : (prRangeMsg(carrierSlug, lang) ?? tr.invalidAmount(rangeMin, rangeMax))) // PLAN-RANGES-1016
      : amountProblem === "step"
      ? wholeDollarMessage(lang, amountNum)
      : null;
  const showAmountMessage = !!amountMessage && (amountTouched || amountNum > rangeMax);

  const VERIZON_CARRIER_ID = 14;
  const isVerizonRange = (amt: number) =>
    carrierSlug === "verizon" && rangePlanId !== "" && amt >= rangeMin && amt <= rangeMax;
  const rpGate = async (planId: unknown, amt: unknown): Promise<boolean> => { // LYCA-SKU-FIX-1024
    try { // LYCA-SKU-FIX-1024
      if (!ultraSmart.gate(Number(amt))) return false; // ULTRA-SMART-PREVENT-1024
      if (!tmoSmart.gate(Number(amt))) return false; // REFILL-PREVENT-TMO-1026
      if (carrierSlug === "ultra-mobile") return true; // LYCA-SKU-FIX-1024
      if (RP_P4_DEAD_AMOUNTS && isDeadAmount(deadList, carrierSlug, planId, amt)) { setInlineError(deadLabel(lang)); return false; } // LYCA-SKU-FIX-1024
      if (RP_P2c_DISC_24H && await withTimeout(checkDiscBlock(phoneDigits, carrierSlug, planId), 1000, false)) { // LYCA-SKU-FIX-1024
        rpEvent("rp_retry_blocked", carrierSlug, "disc24h"); // LYCA-SKU-FIX-1024
        const msg = discBlockText(lang); setInlineError(msg); toast({ title: msg, description: msg, variant: "destructive" }); return false; // LYCA-SKU-FIX-1024
      } // LYCA-SKU-FIX-1024
    } catch { /* fail open */ } // LYCA-SKU-FIX-1024
    return true; // LYCA-SKU-FIX-1024
  }; // LYCA-SKU-FIX-1024

  const goCheckout = (planAmount: number, planId?: string, planName?: string, planCarrierId?: number) => {
    if (carrierPaused) return; // EMERG-PAUSE-TMO-BOOST-ATT-1213
    const vzRange = isVerizonRange(planAmount);
    navigate(lang === "es" ? "/es/checkout" : "/checkout", {
      state: {
        phone,
        amount: planAmount,
        carrierSlug,
        carrierId: vzRange
          ? VERIZON_CARRIER_ID
          : planCarrierId ?? rangeCarrierId ?? carrierId,
        carrierName,
        brandColor,
        planId: vzRange ? rangePlanId : planId || rangePlanId || undefined,
        planName,
        smsOptIn: smsOptInRef.current === true, // SMS-34332-PHONE-1106
        // Landers never force Auto Pay; checkout stays useState(false). Interest is not a pre-check.
      },
    });
  };

  const handlePlanPayNow = async (plan: { price: string; highlight: string }) => {
    if (carrierPaused) return; // EMERG-PAUSE-TMO-BOOST-ATT-1213
    { const pa = Number(plan.price.replace("$", "")); if (!(await rpGate(isVerizonRange(pa) ? rangePlanId : plans.find((p) => p.amount === pa)?.plan_id, pa))) return; } // LYCA-SKU-FIX-1024
    if (phoneDigits.length !== 10) {
      setPhoneErr(tr.phoneRequired); // A11Y-WCAG-1201 A9
      toast({ title: tr.phoneRequired, description: tr.phoneRequired, variant: "destructive" });
      return;
    }
    setVerifying(true);
    const verify = await verifyPhone(carrierSlug, phoneDigits);
    setVerifying(false);
    if (!verify.success) {
      setPhoneErr(verify.message || tr.invalidPhone); // A11Y-WCAG-1201 A9
      toast({
        title: tr.invalidPhone,
        description: verify.message || tr.invalidPhone,
        variant: "destructive",
      });
      return;
    }
    const planAmount = Number(plan.price.replace("$", ""));
    const vzRange = isVerizonRange(planAmount);
    const selectedPlan = vzRange ? undefined : plans.find((p) => p.amount === planAmount);
    goCheckout(
      planAmount,
      vzRange ? rangePlanId : selectedPlan?.plan_id,
      selectedPlan?.name,
      vzRange ? VERIZON_CARRIER_ID : selectedPlan?.carrierId,
    );
  };

  const handlePay = async () => {
    if (carrierPaused) return; // EMERG-PAUSE-TMO-BOOST-ATT-1213
    setInlineError(null);
    if (!(await rpGate(isVerizonRange(amountNum) ? rangePlanId : (plans.find((p) => p.amount === amountNum)?.plan_id || rangePlanId), amountNum))) return; // LYCA-SKU-FIX-1024
    if (phoneDigits.length !== 10) {
      const msg = tr.phoneRequired;
      setInlineError(msg);
      setPhoneErr(msg); // A11Y-WCAG-1201 A9
      toast({ title: msg, description: msg, variant: "destructive" });
      return;
    }
    if (!rangeAmountValid) {
      const msg = amountMessage || tr.invalidAmount(rangeMin, rangeMax);
      setAmountTouched(true);
      setInlineError(msg);
      toast({ title: msg, description: msg, variant: "destructive" });
      return;
    }
    setVerifying(true);
    const verify = await verifyPhone(carrierSlug, phoneDigits);
    setVerifying(false);
    if (!verify.success) {
      const msg = verify.message || tr.invalidPhone;
      setInlineError(msg);
      setPhoneErr(msg); // A11Y-WCAG-1201 A9
      toast({ title: tr.invalidPhone, description: msg, variant: "destructive" });
      return;
    }
    const vzRange = isVerizonRange(amountNum);
    const selectedPlan = vzRange ? undefined : plans.find((p) => p.amount === amountNum);
    goCheckout(
      amountNum,
      selectedPlan?.plan_id || rangePlanId || undefined,
      selectedPlan?.name,
      vzRange ? VERIZON_CARRIER_ID : selectedPlan?.carrierId ?? rangeCarrierId,
    );
  };

  const bc = brandColor;
  const bcFill = a11yFill(bc); // A11Y-WCAG-1201-D4: hero band, pay buttons (white text, or #111 on light fills)
  const bcFillStyle = { backgroundColor: bcFill.bg, color: bcFill.fg }; // A11Y-WCAG-1201-D4: color undefined = class color (white) kept
  const bcFaq = a11yText(bc, "#f5f5f5"); // A11Y-WCAG-1201-D4: FAQ questions on bg-background
  // GO-COPY-1008: trust line (no email-receipt claim: no project code sends a receipt). Boost: no phone call needed.
  const tagline = lpx?.subline ?? (isEs ? "Sin cuenta. Pague por usted o por otra persona." : "No login. Pay for yourself or someone else.");
  const noCallLine =
    carrierSlug === "boost"
      ? isEs
        ? "Sin llamar. Pague Boost en línea en 3 pasos."
        : "No phone call needed. Pay Boost online in 3 steps."
      : null;
  // GO-COPY-1008: visible "En español" switch on English /go pages (every /go page has an /es/go twin).
  const esHref = !isEs && typeof window !== "undefined" ? `/es${window.location.pathname}` : null;
  const leadBlock = carrierSlug === "topup-at" && !isEs && !metroFirstScreen && !noCallLine; // GO-ATT-LCP-1111B: one static lead block (LCP) — same text, same size
  const attQsLayout = carrierSlug === "topup-at" && !isEs; // ATT-LP-QS-1114: amount before SMS; Auto Pay moves below the form (EN /go/att only). Lead block kept.
  const esApBelow = isEs && (carrierSlug === "topup-at" || carrierSlug === "verizon" || carrierSlug === "ultra-mobile"); // GO-ES-ULTRA-LCP-1115: + ES Ultra // GO-ES-VZ-ATT-LCP-1114-v2: ES AT&T / Verizon: Auto Pay card below the form only (amount stays after SMS, gated on showRange).
  const h2oEnApBelow = !isEs && carrierSlug === "h2o"; // GO-H2O-FOLD-1205: EN /go/h2o Auto Pay card below the form (layout only; loader logic unchanged)
  // CLS-FIX-1124-v2 (1B): loader placement by layout. Range-below carriers reserve the amount-field height; zero-flow layouts show the loader inside a field/button.
  const hasRangeBelow = !attQsLayout && (carrierSlug === "metropcs" || carrierSlug === "boost" || carrierSlug === "tmobile" || carrierSlug === "verizon" || (isEs && carrierSlug === "topup-at"));
  const zeroFlowLoader = attQsLayout || (esApBelow && !hasRangeBelow) || (metroFirstScreen && !hasRangeBelow) || h2oEnApBelow;
  const boostLead = carrierSlug === "boost" && !isEs && !metroFirstScreen && !!noCallLine; // GO-BOOST-LCP-1112: one static lead block (LCP) — same words, bold line kept
  const esH2oLead = isEs && carrierSlug === "h2o" && !noCallLine; // ES-GO-MERGED-LEAD-1117: one static lead block (LCP) for ES H2O, same markup as the shell
  const cricketLead = carrierSlug === "topup-crc" && !isEs && !metroFirstScreen && !noCallLine; // GO-CRICKET-LCP-1118: one static lead block (LCP) for EN Cricket, same markup as the shell
  const esCricketLead = isEs && carrierSlug === "topup-crc" && !noCallLine; // GO-CRICKET-LCP-1118: one static lead block (LCP) for ES Cricket, same markup as the shell
  const stepsLine = isEs ? "3 pasos: número → monto → pagar" : "3 steps: number → amount → pay";
  const autoPayLine = goAutoPayLine(carrierSlug, isEs ? "es" : "en"); // LPX-1017
  const amountHelp = goUsesPayWording(carrierSlug) ? (isEs ? "Ingrese el monto que desea pagar" : "Enter the amount you want to pay") : (isEs && carrierSlug === "tmobile") ? "Ingrese el monto que desea pagar" : tr.enterAmount; // LPX-1017 // ES-PAGAR-TMO-GOLANDER-1025
  const feeLine = feeCopy1019(carrierSlug, isEs ? "es" : "en", isEs ? "Cargo por servicio mostrado antes de pagar" : "Service fee shown before you pay"); // METRO-FEECOPY-1019
  const faqHeading = isEs ? "Preguntas frecuentes" : "Common questions";
  const faqName = GO_AD_NAMES[carrierSlug] ?? initialName; // ADS-FOLLOWUPS-1008: ad-style name in the FAQs only
  const indepLine = <p className={metroFirstScreen ? "" : "text-foreground"} style={{fontSize:"14px",lineHeight:1.3,margin:"0 0 6px"}}>{goIndepLine(carrierSlug, isEs, faqName)}</p>; // SPEC-DISCLOSURE-1201: one line above the phone label (hero band keeps its AA text color)
  // TOP4-T2A-1009: + "What if my payment doesn't go through?" (T-Mobile, AT&T, Simple Mobile, Verizon only); also in the FAQPage JSON-LD below. // SIMPLE-PUSH-1023
  const goRefundFaq = refundFaq(carrierSlug, isEs ? "es" : "en");
  const faqs = [...(isEs ? goFaqsEs(faqName, true) : goFaqsEn(faqName, true)), ...(goRefundFaq ? [goRefundFaq] : [])]; // SPEC-GO-EN-REFILL-1110
  // TOP4-T2A-1009: "active line" note under the number field (same in the loading and loaded layouts, so nothing moves).
  const lineNote = activeLineNote(carrierSlug, isEs ? "es" : "en");
  // SPEED-WWW-1008: while the carrier view loads, Cricket (amount range, no plan grid) shows its loaded layout (same form, pay bar
  // and FAQ) with read-only fields and disabled pay buttons instead of a spinner. It matches the static first screen
  // (goCricketScreen in vite.config.ts), so nothing moves when the app mounts or when the data arrives. Display only: the real
  // range, validation and pay flow come from the API exactly as before (the loaded branch below is unchanged).
  const skeletonRange: [number, number] | null = carrierSlug === "topup-crc" ? [5, 250] : null;
  const privacyLabel = isEs ? "Política de Privacidad" : "Privacy Policy";
  const termsLabel = isEs ? "Términos y Condiciones" : "Terms and Conditions";
  const returnsLabel = isEs ? "Política de Devoluciones" : "Returns Policy";

  // GO-COPY-1008: FAQPage JSON-LD built from the same Q&As shown on the page (removed when the page unmounts).
  const faqJsonLd = JSON.stringify({
    "@context": "https://schema.org",
    "@type": "FAQPage",
    inLanguage: isEs ? "es" : "en",
    mainEntity: faqs.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
  });
  useEffect(() => {
    const el = document.createElement("script");
    el.type = "application/ld+json";
    el.setAttribute("data-go-faq", "1");
    el.text = faqJsonLd;
    document.head.appendChild(el);
    return () => {
      el.remove();
    };
  }, [faqJsonLd]);
  const stickyBarRef = useRef<HTMLDivElement>(null); // STICKY-CONSENT-CLEAR-1118
  const stickyClear = useStickyConsentClear(stickyBarRef, showRange && !loading); // STICKY-CONSENT-CLEAR-1118

  const autoPayCard = ( // ATT-LP-QS-1114: same card; placement depends on attQsLayout
      <div className="w-full max-w-[280px] sm:max-w-[420px] mx-auto px-4 pt-2 pb-2">
        <div className="bg-card rounded-xl border border-border px-3 py-3 sm:px-4 sm:py-3 text-left">
          <label className="flex items-start gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={autoPayInterest}
              onChange={(e) => setAutoPayInterest(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-input"
              style={{ accentColor: bc }}
            />
            <span className="text-[11px] sm:text-xs text-foreground leading-relaxed">
              {autoPayLine}
            </span>
          </label>
          <p className="mt-2 text-[11px] sm:text-xs font-semibold text-foreground text-center">
            {feeLine}
          </p>
          <div
            className="mt-2 flex flex-wrap items-center justify-center gap-1.5"
            dangerouslySetInnerHTML={{ __html: GO_PAY_MARKS }}
          />
          <p className="mt-1 text-[10px] sm:text-[11px] text-muted-foreground leading-snug text-center">
            {PAY_METHODS}
          </p>
        </div>
      </div>
  );

  return (
    <div className="min-h-screen bg-background font-sans antialiased flex flex-col">
      {/* Ads chrome: logo only — no carrier grid nav, no Domestic/Bill/International bar */}
      <header className="sticky top-0 z-50 bg-card border-b-4 shadow-sm" style={{ borderColor: bc }}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-center h-14 sm:h-16 items-center gap-3">
            <img src={cellpayLogo} alt="CellPay" width={110} height={28} className="h-7 sm:h-8 w-auto" />
            <span className="text-muted-foreground text-sm hidden sm:inline">·</span>
            {logo ? (
              <img
                src={logo}
                alt={carrierSlug === "metropcs" && !isEs ? "Metro by T-Mobile logo" : `${carrierName} logo`}
                width={GO_LOGO_DIMS[carrierSlug]?.[0] ?? 94}
                height={GO_LOGO_DIMS[carrierSlug]?.[1] ?? 28}
                className="h-[28px] sm:h-[36px] w-auto object-contain"
              />
            ) : (
              <span className="text-lg font-extrabold" style={{ color: a11yText(bc) }}>{/* A11Y-WCAG-1201-D4 */}
                {carrierName}
              </span>
            )}
          </div>
        </div>
      </header>

      <main id="main" className="flex flex-col flex-1">{/* A11Y-WCAG-1201 A2: flex column keeps the old flex-item layout */}
      {phoneErr && <span id="go-phone-error" className="sr-only">{phoneErr}</span>}{/* A11Y-WCAG-1201 A9 */}
      <section style={bcFillStyle} className="text-primary-foreground">{/* A11Y-WCAG-1201-D4 */}
        <div className="max-w-7xl mx-auto px-5 py-3 sm:py-4 text-center">
          <h1 className="text-lg sm:text-xl md:text-2xl font-extrabold leading-snug">{lpx?.h1 ?? h1}</h1>
          {leadBlock && <p className="text-xs sm:text-sm mt-1 font-semibold">{"AT&T Prepaid pay bill or recharge for any plan here."}</p>}{/* GO-ATT-PLAN-LINE-1119: EN /go/att only, between H1 and hero p */}{/* A11Y-WCAG-1201-D4 */}
          {(leadBlock || cricketLead) ? ( // GO-ATT-LCP-1111B // GO-CRICKET-LCP-1118
            <p className="text-xs sm:text-sm mt-1" style={{ paddingBottom: "0.5rem" }}>{/* GO-ATT-LCP-1111B */}{/* A11Y-WCAG-1201-D4 */}
              {tagline}
              <br />{/* GO-ATT-LCP-1111B */}
              {goCarrierSentence(carrierSlug, "en", faqName)}{/* GO-ATT-LCP-1111B */}
              {esHref && (<><br /><a href={esHref} lang="es" hrefLang="es" className="font-semibold underline underline-offset-2">En español</a></>)}{/* GO-ATT-LCP-1111B */}
            </p>
          ) : boostLead ? ( // GO-BOOST-LCP-1112
            <p className="text-xs sm:text-sm mt-1" style={{ paddingBottom: "0.75rem" }}>{/* GO-BOOST-LCP-1112 */}{/* A11Y-WCAG-1201-D4 */}
              {tagline}
              <br />
              {goCarrierSentence(carrierSlug, "en", faqName)}
              <br />
              <span className="font-bold">{noCallLine}</span>
              {esHref && (<><br /><a href={esHref} lang="es" hrefLang="es" className="font-semibold underline underline-offset-2">En español</a></>)}
            </p>
          ) : (esH2oLead || esCricketLead) ? ( // ES-GO-MERGED-LEAD-1117 // GO-CRICKET-LCP-1118
            <p className="text-xs sm:text-sm mt-1" style={{ paddingBottom: "0.25rem" }}>{/* ES-GO-MERGED-LEAD-1117 */}{/* A11Y-WCAG-1201-D4 */}
              {tagline}
              <br />
              {goCarrierSentence(carrierSlug, "es", faqName)}
            </p>
          ) : ( // GO-ATT-LCP-1111B
            <>{/* GO-ATT-LCP-1111B */}
            <p className="text-xs sm:text-sm mt-1">{tagline}</p>{/* A11Y-WCAG-1201-D4: opacity-90 removed */}
            {metroFirstScreen && ( // METRO-FIRSTSCREEN-1023b
              <div className="max-w-[280px] sm:max-w-[420px] mx-auto mt-3 text-center">{/* // METRO-FIRSTSCREEN-1023b */}
                {indepLine}{/* SPEC-DISCLOSURE-1201 */}
                <label htmlFor="go-phone-input" className="block text-xs sm:text-sm font-bold mb-1.5">{/* // METRO-FIRSTSCREEN-1023b */}
                  {firstScreenPhoneLabel ?? (isEs ? "Ingrese su número de teléfono de Metro PCS" : "Enter Your Metro PCS Phone Number")}{/* // METRO-FIRSTSCREEN-1023b // FIRSTSCREEN-PAY-EXTEND-1026 */}
                </label>{/* // METRO-FIRSTSCREEN-1023b */}
                <div className="relative">{/* // METRO-FIRSTSCREEN-1023b */}
                  <Phone className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 sm:h-5 sm:w-5 text-muted-foreground" />{/* // METRO-FIRSTSCREEN-1023b */}
                  <input id="go-phone-input" name="phone" type="tel" value={phone} onChange={handlePhoneChange} placeholder={tr.phonePlaceholder} aria-label={firstScreenPhoneLabel ?? (isEs ? "Ingrese su número de teléfono de Metro PCS" : "Enter Your Metro PCS Phone Number")} aria-invalid={phoneErr ? true : undefined} aria-describedby={phoneErr ? "go-phone-error" : undefined} className="w-full h-10 sm:h-12 pl-10 sm:pl-11 pr-4 rounded-lg border border-input bg-background text-sm sm:text-base text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:border-transparent text-center" />{/* // METRO-FIRSTSCREEN-1023b // FIRSTSCREEN-PAY-EXTEND-1026 */}
                </div>{/* // METRO-FIRSTSCREEN-1023b */}
              </div> // METRO-FIRSTSCREEN-1023b
            )}
            <p className="text-xs sm:text-sm mt-1">{goCarrierSentence(carrierSlug, isEs ? "es" : "en", faqName)}</p>{/* A11Y-WCAG-1201-D4: opacity-90 removed */}
            {noCallLine && <p className="text-xs sm:text-sm font-bold mt-1">{noCallLine}</p>}
            {esHref && (
              <p className="text-xs sm:text-sm mt-1">
                <a href={esHref} lang="es" hrefLang="es" className="font-semibold underline underline-offset-2">
                  En español
                </a>
              </p>
            )}
            {/* GO-ATT-LCP-1111B */}</>
          )}{/* GO-ATT-LCP-1111B */}
        </div>
      </section>

      {/* SPEED-LANDER-LCP2: Autopay benefit after H1 (default). ATT-LP-QS-1114 EN /go/att moves this card below the form so phone+amount clear the fold and the sticky pay bar. Checkbox stays unchecked. */}
      {!attQsLayout && !esApBelow && !h2oEnApBelow && autoPayCard}{/* GO-ES-VZ-ATT-LCP-1114-v2 */}


      {loading && skeletonRange ? (
        <>
          <div className="w-full max-w-[280px] sm:max-w-[420px] mx-auto px-4 pt-3 pb-1 sm:pt-4" aria-busy="true">
            <div className="bg-card rounded-xl shadow-lg border border-border p-3 sm:p-5 text-center">
              <p className="text-[11px] sm:text-xs text-muted-foreground mb-3">{stepsLine}</p>
              {indepLine}{/* SPEC-DISCLOSURE-1201: same as the Cricket shell, so nothing moves on load */}
              <label className="block text-xs sm:text-sm font-bold text-foreground mb-1.5 sm:mb-2">
                {tr.enterPhoneLabel(shownName)}
              </label>
              <div className="relative mb-3">
                <Phone className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 sm:h-5 sm:w-5 text-muted-foreground" />
                <input
                  type="tel"
                  readOnly
                  tabIndex={-1}
                  value={phone}
                  placeholder={tr.phonePlaceholder}
                  aria-label={tr.enterPhoneLabel(shownName)}
                  className="w-full h-10 sm:h-12 pl-10 sm:pl-11 pr-4 rounded-lg border border-input bg-background text-sm sm:text-base text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:border-transparent text-center"
                />
              </div>
              {lineNote && <p className="text-[10px] sm:text-xs text-muted-foreground mb-2 -mt-2">{lineNote}</p>}
              <label className="block text-xs sm:text-sm font-bold text-foreground mb-1.5 sm:mb-2">{tr.selectAmount}</label>
              <div className="relative mb-1">
                <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 sm:h-5 sm:w-5 text-muted-foreground" />
                <input
                  type="text"
                  inputMode="numeric"
                  readOnly
                  tabIndex={-1}
                  value=""
                  placeholder={tr.amountPlaceholder(skeletonRange[0], skeletonRange[1])}
                  aria-label={tr.selectAmount}
                  className="w-full h-10 sm:h-12 pl-10 sm:pl-11 pr-4 rounded-lg border border-input bg-background text-sm sm:text-base text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:border-transparent text-center"
                />
              </div>
              <p className="text-[10px] sm:text-xs text-muted-foreground mt-2">{amountHelp}</p>
            </div>
          </div>
          <div className="w-full max-w-[420px] mx-auto px-4 pb-24 sm:pb-8">
            <div className="flex justify-center">{/* STICKY-CONSENT-CLEAR-1118: in-page Pay also on mobile (was hidden sm:flex) */}
              <button type="button" disabled className="h-[48px] px-14 rounded-lg hover:opacity-90 disabled:opacity-60 disabled:cursor-not-allowed text-primary-foreground font-bold text-lg transition-colors active:scale-[0.97] inline-flex items-center justify-center gap-2" style={bcFillStyle}>{/* A11Y-WCAG-1201-D4 */}
                {tr.payNow}
              </button>
            </div>
          </div>
          <div
            data-help-dock-slot=""
            className="sm:hidden fixed bottom-0 inset-x-0 z-40 bg-card border-t border-border shadow-[0_-4px_12px_rgba(0,0,0,0.08)] pl-3 pr-[72px] py-2 flex items-center gap-2"
            style={{ paddingBottom: "calc(env(safe-area-inset-bottom, 0px) + 0.5rem)", ...STICKY_HIDDEN }} // STICKY-CONSENT-CLEAR-1118: loading bar (Pay disabled) stays hidden
          >
            <div className="flex-1 text-left leading-tight">
              <p className="text-[10px] text-muted-foreground">{tr.total}</p>
              <p className="text-base font-extrabold text-foreground">$—</p>
            </div>
            <button type="button" disabled className="flex-[2] h-[46px] rounded-lg hover:opacity-90 disabled:opacity-60 disabled:cursor-not-allowed text-primary-foreground font-bold text-sm transition-colors active:scale-[0.97] inline-flex items-center justify-center gap-2" style={bcFillStyle}>{/* A11Y-WCAG-1201-D4 */}
              {tr.payNow}
            </button>
          </div>
          <section className="max-w-3xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
            <h2 className="text-xl sm:text-2xl font-extrabold text-foreground mb-4 text-left">{faqHeading}</h2>
            <Accordion type="single" collapsible className="w-full">
              {faqs.map((faq, i) => (
                <AccordionItem key={i} value={`go-faq-${i}`}>
                  <AccordionTrigger className="text-left font-bold text-foreground" style={{ color: bcFaq }}>{/* A11Y-WCAG-1201-D4 */}
                    {faq.q}
                  </AccordionTrigger>
                  <AccordionContent className="text-muted-foreground">{faq.a}</AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </section>
        </>
      ) : ( // GO-SPEED-HYDRATION-1110: one card tree for loading + loaded (no full-height spinner)
        <>
          <div className="w-full max-w-[280px] sm:max-w-[420px] mx-auto px-4 pt-3 pb-1 sm:pt-4">
            <div className="bg-card rounded-xl shadow-lg border border-border p-3 sm:p-5 text-center">
              <p className="text-[11px] sm:text-xs text-muted-foreground mb-3">
                {stepsLine}
              </p>
              {!metroFirstScreen && <>{/* // METRO-FIRSTSCREEN-1023b */}
              {indepLine}{/* SPEC-DISCLOSURE-1201 */}
              <label
                htmlFor="go-phone-input"
                className="block text-xs sm:text-sm font-bold text-foreground mb-1.5 sm:mb-2"
              >
                {tr.enterPhoneLabel(shownName)}
              </label>
              <div className="relative mb-3">
                <Phone className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 sm:h-5 sm:w-5 text-muted-foreground" />
                <input
                  id="go-phone-input"
                  name="phone"
                  type="tel"
                  value={phone}
                  onChange={handlePhoneChange}
                  placeholder={tr.phonePlaceholder}
                  aria-label={tr.enterPhoneLabel(shownName)}
                  aria-invalid={phoneErr ? true : undefined} // A11Y-WCAG-1201 A9
                  aria-describedby={phoneErr ? "go-phone-error" : undefined} // A11Y-WCAG-1201 A9
                  className="w-full h-10 sm:h-12 pl-10 sm:pl-11 pr-4 rounded-lg border border-input bg-background text-sm sm:text-base text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:border-transparent text-center"
                  style={{ "--tw-ring-color": bc } as React.CSSProperties}
                />
                {loading && (esApBelow || h2oEnApBelow) && !hasRangeBelow && <Loader2 className="h-6 w-6 animate-spin text-muted-foreground absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />}{/* CLS-FIX-1124-v2 */}
              </div>
              </>}{/* // METRO-FIRSTSCREEN-1023b */}
              {lineNote && <p className="text-[10px] sm:text-xs text-muted-foreground mb-2 -mt-2">{lineNote}</p>}
              {phoneDigits.length === 10 && (
                <p className="text-[10px] sm:text-xs text-cellpay-green font-semibold mb-2 -mt-1" style={{ color: okGreen }}>{/* A11Y-WCAG-1201-D4 */}
                  ✓ {isEs ? (goUsesPayWording(carrierSlug) ? "Pagando" : carrierSlug === "tmobile" ? "Procesando" : tr.refilling) : "Paying" /* // SPEC-GO-EN-REFILL-1110 */}: {phone}
                </p>
              )}
              {phoneDigits.length > 0 && phoneDigits.length < 10 && (
                <p className="text-[10px] sm:text-xs text-destructive mb-2 -mt-1">{tr.enterAll10}</p>
              )}

              {attQsLayout && (
                <>
                  <label
                    htmlFor="go-amount-input"
                    className="block text-xs sm:text-sm font-bold text-foreground mb-1.5 sm:mb-2"
                  >
                    {tr.selectAmount}
                  </label>
                  <div className="relative mb-1">
                    <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 sm:h-5 sm:w-5 text-muted-foreground" />
                    <input
                      id="go-amount-input"
                      name="amount"
                      type="text"
                      inputMode="numeric"
                      value={amount}
                      onChange={handleAmountChange}
                      onPaste={handleAmountPaste}
                      onBlur={handleAmountBlur}
                      placeholder={tr.amountPlaceholder(rangeMin, rangeMax)}
                      aria-label={tr.selectAmount}
                      aria-invalid={showAmountMessage}
                      aria-describedby={showAmountMessage ? "go-amount-error" : undefined}
                      className="w-full h-10 sm:h-12 pl-10 sm:pl-11 pr-4 rounded-lg border border-input bg-background text-sm sm:text-base text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:border-transparent text-center"
                      style={{ "--tw-ring-color": bc } as React.CSSProperties}
                    />
                    {loading && <Loader2 className="h-6 w-6 animate-spin text-muted-foreground absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />}{/* CLS-FIX-1124-v2 (attQsLayout) */}
                  </div>
                  {showAmountMessage && (
                    <p
                      id="go-amount-error"
                      role="alert"
                      className="text-[11px] sm:text-xs text-destructive font-semibold mt-1 mb-1"
                    >
                      {amountMessage}
                    </p>
                  )}
                  {carrierPaused && !metroFirstScreen && <p role="alert" data-testid="carrier-paused" className="mb-3 mt-3 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm font-semibold text-amber-900 text-center">{pausedCarrierText(lang)}</p>}{/* EMERG-PAUSE-TMO-BOOST-ATT-1213 */}
                  {rangeAmountValid && !metroFirstScreen && ( // METRO-FIRSTSCREEN-1023b
                    <button
                      type="button"
                      onClick={handlePay}
                      disabled={carrierPaused /* EMERG-PAUSE-TMO-BOOST-ATT-1213 */ || verifying || ultraSmart.paused || (ultraSmart.noHistory && !ultraSmart.acknowledged)} // ULTRA-SMART-PREVENT-1024
                      className="mt-3 w-full h-10 sm:h-11 rounded-lg hover:opacity-90 disabled:opacity-60 disabled:cursor-not-allowed text-primary-foreground font-bold text-sm sm:text-base transition-colors active:scale-[0.97] inline-flex items-center justify-center gap-2"
                      style={bcFillStyle} // A11Y-WCAG-1201-D4
                    >
                      {verifying && <Loader2 className="h-4 w-4 animate-spin" />}
                      {verifying ? tr.verifying : tr.payNow}
                    </button>
                  )}
                  <p className="text-[10px] sm:text-xs text-muted-foreground mt-2">
                    {tr.orSelectPlanBelow}{/* GO-ATT-FIRSTSCREEN-1126: first client render matches the shell; do not add topup-at to goUsesPayWording */}
                  </p>
                </>
              )}

            <label className="flex items-start gap-2 mt-3 mb-3 text-left cursor-pointer" data-sms-optin="1020">{/* // SMS-34332-PHONE-1106 */}
              <input type="checkbox" data-testid="sms-optin" checked={smsOptIn} onChange={(e) => { setSmsOptIn(e.target.checked); smsOptInRef.current = e.target.checked; }} className="mt-0.5 h-4 w-4 shrink-0" />{/* // SMS-34332-PHONE-1106 */}
              <span className="text-xs text-muted-foreground leading-snug">{/* // GO-SMS-LCP-1106-REVERT */}
                {lang === "es" ? <>Sí, envíenme recordatorios de pago y mensajes de Text-to-Pay de CellPay a este número. La frecuencia de mensajes varía. Pueden aplicar tarifas de mensajes y datos. Responda HELP para ayuda, STOP para cancelar. El consentimiento no es una condición de compra. Vea nuestros <a href="/sms-terms" target="_blank" rel="noopener" className="underline" onClick={(e) => e.stopPropagation()}>Términos de SMS</a> y <a href="/es/privacy-policy" target="_blank" rel="noopener" className="underline" onClick={(e) => e.stopPropagation()}>Política de Privacidad</a>.</> : <>Yes, text me payment reminders and Text-to-Pay messages from CellPay at this number. Msg frequency varies. Msg &amp; data rates may apply. Reply HELP for help, STOP to cancel. Consent is not a condition of purchase. See our <a href="/sms-terms" target="_blank" rel="noopener" className="underline" onClick={(e) => e.stopPropagation()}>SMS Terms</a> and <a href="/privacy-policy" target="_blank" rel="noopener" className="underline" onClick={(e) => e.stopPropagation()}>Privacy Policy</a>.</>}{/* // SMS-34332-PHONE-1106 */}
              </span>{/* // SMS-34332-PHONE-1106 */}
            </label>{/* // SMS-34332-PHONE-1106 */}
            {loading && hasRangeBelow && <div className="flex items-center justify-center min-h-[87px] sm:min-h-[103px]" aria-busy="true"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>}{/* CLS-FIX-1124-v2: same height as the amount field that replaces it */}
            {loading && !hasRangeBelow && !zeroFlowLoader && <div className="flex justify-center py-4"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>}{/* // GO-SPEED-HYDRATION-1110 */}

              {!attQsLayout && showRange && (
                <>
                  <label
                    htmlFor="go-amount-input"
                    className="block text-xs sm:text-sm font-bold text-foreground mb-1.5 sm:mb-2"
                  >
                    {tr.selectAmount}
                  </label>
                  <div className="relative mb-1">
                    <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 sm:h-5 sm:w-5 text-muted-foreground" />
                    <input
                      id="go-amount-input"
                      name="amount"
                      type="text"
                      inputMode="numeric"
                      value={amount}
                      onChange={handleAmountChange}
                      onPaste={handleAmountPaste}
                      onBlur={handleAmountBlur}
                      placeholder={tr.amountPlaceholder(rangeMin, rangeMax)}
                      aria-label={tr.selectAmount}
                      aria-invalid={showAmountMessage}
                      aria-describedby={showAmountMessage ? "go-amount-error" : undefined}
                      className="w-full h-10 sm:h-12 pl-10 sm:pl-11 pr-4 rounded-lg border border-input bg-background text-sm sm:text-base text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:border-transparent text-center"
                      style={{ "--tw-ring-color": bc } as React.CSSProperties}
                    />
                  </div>
                  {showAmountMessage && (
                    <p
                      id="go-amount-error"
                      role="alert"
                      className="text-[11px] sm:text-xs text-destructive font-semibold mt-1 mb-1"
                    >
                      {amountMessage}
                    </p>
                  )}
                  {carrierPaused && !metroFirstScreen && <p role="alert" data-testid="carrier-paused" className="mb-3 mt-3 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm font-semibold text-amber-900 text-center">{pausedCarrierText(lang)}</p>}{/* EMERG-PAUSE-TMO-BOOST-ATT-1213 */}
                  {rangeAmountValid && !metroFirstScreen && ( // METRO-FIRSTSCREEN-1023b
                    <button
                      type="button"
                      onClick={handlePay}
                      disabled={carrierPaused /* EMERG-PAUSE-TMO-BOOST-ATT-1213 */ || verifying || ultraSmart.paused || (ultraSmart.noHistory && !ultraSmart.acknowledged)} // ULTRA-SMART-PREVENT-1024
                      className="mt-3 w-full h-10 sm:h-11 rounded-lg hover:opacity-90 disabled:opacity-60 disabled:cursor-not-allowed text-primary-foreground font-bold text-sm sm:text-base transition-colors active:scale-[0.97] inline-flex items-center justify-center gap-2"
                      style={bcFillStyle} // A11Y-WCAG-1201-D4
                    >
                      {verifying && <Loader2 className="h-4 w-4 animate-spin" />}
                      {verifying ? tr.verifying : tr.payNow}
                    </button>
                  )}
                  <p className="text-[10px] sm:text-xs text-muted-foreground mt-2">
                    {showFixedPlans ? tr.orSelectPlanBelow : amountHelp}
                  </p>
                </>
              )}

              {carrierPaused && metroFirstScreen && <p role="alert" data-testid="carrier-paused" className="mb-3 mt-3 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm font-semibold text-amber-900 text-center">{pausedCarrierText(lang)}</p>}{/* EMERG-PAUSE-TMO-BOOST-ATT-1213 */}
              {metroFirstScreen && ( // METRO-FIRSTSCREEN-1023b
                <Button type="button" onClick={handlePay} disabled={carrierPaused /* EMERG-PAUSE-TMO-BOOST-ATT-1213 */ || loading || verifying} className="mt-3 w-full h-10 sm:h-11 whitespace-normal font-bold text-sm sm:text-base" style={{ backgroundColor: PRIMARY_FILL.bg, color: PRIMARY_FILL.fg }}>{/* A11Y-WCAG-1201-D4 */}{/* // METRO-FIRSTSCREEN-1023b */}
                  {loading && metroFirstScreen && !hasRangeBelow && <Loader2 className="h-6 w-6 animate-spin" />}{/* CLS-FIX-1124-v2 */}
                  {verifying && <Loader2 className="h-4 w-4 animate-spin" />}{/* // METRO-FIRSTSCREEN-1023b */}
                  {verifying ? tr.verifying : (firstScreenCta ?? (isEs ? "Pague su factura de Metro PCS" : "Pay Metro PCS Bill"))}{/* // METRO-FIRSTSCREEN-1023b // FIRSTSCREEN-PAY-EXTEND-1026 */}
                </Button> // METRO-FIRSTSCREEN-1023b
              )}
              {inlineError && (
                <div
                  role="alert"
                  className="mt-3 rounded-lg border border-destructive/50 bg-destructive/10 px-3 py-2 text-[11px] sm:text-xs text-destructive font-semibold text-left"
                >
                  {inlineError}
                </div>
              )}


            </div>
          </div>

          {(attQsLayout || esApBelow || h2oEnApBelow) && autoPayCard /* ATT-LP-QS-1114 GO-ES-VZ-ATT-LCP-1114-v2 */}

          {loading ? <div className="flex justify-center items-start py-16 flex-1 min-h-screen" aria-busy="true" /> : (<>{/* // GO-SPEED-HYDRATION-1110 */}
          {carrierSlug === "ultra-mobile" && <div className="w-full max-w-[420px] mx-auto px-4 pb-4"><UltraSmartNotice smart={ultraSmart} lang={lang} onContinue={() => { if (ultraSmart.usual) void handlePlanPayNow({ price: `$${ultraSmart.usual.amount}`, highlight: ultraSmart.usual.name || "" }); }} /></div>}{/* // ULTRA-SMART-PREVENT-1024 */}
          {carrierSlug === "tmobile" && <div className="w-full max-w-[420px] mx-auto px-4 pb-4"><TmoLastPlanNotice smart={tmoSmart} lang={lang} /></div>}{/* // REFILL-PREVENT-TMO-1026 */}
          {showFixedPlans && plans.length > 0 && (
            <div className="pt-1 sm:pt-2">
              <PlanGrid
                plans={plans.map((p) => ({ price: p.price, highlight: ultraPlanLabel(carrierSlug, p.plan_id, goTileName(carrierSlug, isEs ? "es" : "en", p.highlight)), ...(carrierPaused ? { unavailable: pausedCarrierText(lang) } /* EMERG-PAUSE-TMO-BOOST-ATT-1213 */ : ultraSmart.paused ? { unavailable: ultraHealthText("pause", lang) } : RP_P4_DEAD_AMOUNTS && isDeadAmount(deadList, carrierSlug, p.plan_id, p.amount) ? { unavailable: deadLabel(lang) } : {}), ...(tmoSmart.match && String(p.plan_id) === tmoSmart.match.plan_id && Number(p.amount) === tmoSmart.match.amount ? { badge: tmoText(lang).badge } : {}) })) /* // LYCA-SKU-FIX-1024 // ULTRA-SMART-PREVENT-1024 // REFILL-PREVENT-TMO-1026 */}
                brandColor={bc}
                onSelect={handlePlanPayNow}
                popularIndex={Math.min(plans.length - 1, Math.floor(plans.length / 2))}
              />
            </div>
          )}

          {showRange && (
            <div className="w-full max-w-[420px] mx-auto px-4 pb-24 sm:pb-8">
              {carrierPaused && <p role="alert" data-testid="carrier-paused" className="mb-3 mt-3 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm font-semibold text-amber-900 text-center">{pausedCarrierText(lang)}</p>}{/* EMERG-PAUSE-TMO-BOOST-ATT-1213 */}
              <div className="flex justify-center">{/* STICKY-CONSENT-CLEAR-1118: in-page Pay also on mobile, below consent (was hidden sm:flex) */}
                <button
                  type="button"
                  onClick={handlePay}
                  disabled={carrierPaused /* EMERG-PAUSE-TMO-BOOST-ATT-1213 */ || verifying || !rangeAmountValid || ultraSmart.paused || (ultraSmart.noHistory && !ultraSmart.acknowledged)} // ULTRA-SMART-PREVENT-1024
                  className="h-[48px] px-14 rounded-lg hover:opacity-90 disabled:opacity-60 disabled:cursor-not-allowed text-primary-foreground font-bold text-lg transition-colors active:scale-[0.97] inline-flex items-center justify-center gap-2"
                  style={bcFillStyle} // A11Y-WCAG-1201-D4
                >
                  {verifying && <Loader2 className="h-4 w-4 animate-spin" />}
                  {verifying ? tr.verifying : tr.payNow}
                </button>
              </div>
            </div>
          )}

          {showRange && (
            <div
              ref={stickyBarRef} // STICKY-CONSENT-CLEAR-1118
              data-help-dock-slot=""
              className="sm:hidden fixed bottom-0 inset-x-0 z-40 bg-card border-t border-border shadow-[0_-4px_12px_rgba(0,0,0,0.08)] pl-3 pr-[72px] py-2 flex items-center gap-2"
              style={{ paddingBottom: "calc(env(safe-area-inset-bottom, 0px) + 0.5rem)", ...(stickyClear ? {} : STICKY_HIDDEN) }} // STICKY-CONSENT-CLEAR-1118
            >
              <div className="flex-1 text-left leading-tight">
                <p className="text-[10px] text-muted-foreground">{tr.total}</p>
                <p className="text-base font-extrabold text-foreground">
                  ${amountNum > 0 ? formatDollars(amountNum) : "—"}
                </p>
              </div>
              <button
                type="button"
                onClick={handlePay}
                disabled={carrierPaused /* EMERG-PAUSE-TMO-BOOST-ATT-1213 */ || verifying || !rangeAmountValid || ultraSmart.paused || (ultraSmart.noHistory && !ultraSmart.acknowledged)} // ULTRA-SMART-PREVENT-1024
                className="flex-[2] h-[46px] rounded-lg hover:opacity-90 disabled:opacity-60 disabled:cursor-not-allowed text-primary-foreground font-bold text-sm transition-colors active:scale-[0.97] inline-flex items-center justify-center gap-2"
                style={bcFillStyle} // A11Y-WCAG-1201-D4
              >
                {verifying && <Loader2 className="h-4 w-4 animate-spin" />}
                {verifying ? tr.verifying : tr.payNow}
              </button>
            </div>
          )}

          {/* Below-fold: guest/phone FAQs first (plain EN or ES) */}
          <section className="max-w-3xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
            <h2 className="text-xl sm:text-2xl font-extrabold text-foreground mb-4 text-left">
              {faqHeading}
            </h2>
            <Accordion type="single" collapsible className="w-full">
              {faqs.map((faq, i) => (
                <AccordionItem key={i} value={`go-faq-${i}`}>
                  <AccordionTrigger
                    className="text-left font-bold text-foreground"
                    style={{ color: bcFaq }} // A11Y-WCAG-1201-D4
                  >
                    {faq.q}
                  </AccordionTrigger>
                  <AccordionContent className="text-muted-foreground">{faq.a}</AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </section>
          </>)}{/* // GO-SPEED-HYDRATION-1110 */}
        </>
      )}

      {/* GO-COPY-1008: "We Accept" shows every live checkout method (cards + PayPal + wallets). */}
      <PaymentBar lang={lang} wallets />

      </main>{/* A11Y-WCAG-1201 A2 */}
      {/* Legal links only — no company / account / other-carrier nav */}
      <footer className="bg-cellpay-dark text-gray-100 py-8 mt-auto">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <ul className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-sm mb-6">
            <li>
              <a href={isEs ? "/es/privacy-policy" : "/privacy-policy"} className="hover:text-primary-foreground underline-offset-2 hover:underline">
                {privacyLabel}
              </a>
            </li>
            <li>{/* A11Y-WCAG-1201 B4 */}
              <a href={isEs ? "/es/accesibilidad" : "/accessibility"} className="hover:text-primary-foreground underline-offset-2 hover:underline">
                {isEs ? "Accesibilidad" : "Accessibility"}
              </a>
            </li>
            <li>
              <a href="/terms-and-conditions" className="hover:text-primary-foreground underline-offset-2 hover:underline">
                {termsLabel}
              </a>
            </li>
            <li>
              <a href="/returns-policy" className="hover:text-primary-foreground underline-offset-2 hover:underline">
                {returnsLabel}
              </a>
            </li>
            <li>{/* SPEC-DISCLOSURE-1201 */}
              <a href="/about-us" className="hover:text-primary-foreground underline-offset-2 hover:underline">{isEs ? "Acerca de CellPay" : "About CellPay"}</a>{/* SPEC-DISCLOSURE-1201 */}
            </li>{/* SPEC-DISCLOSURE-1201 */}
            <li>{/* SPEC-DISCLOSURE-1201 */}
              <a href="/contact-us" className="hover:text-primary-foreground underline-offset-2 hover:underline">{isEs ? "Contáctenos" : "Contact us"}</a>{/* SPEC-DISCLOSURE-1201 */}
            </li>{/* SPEC-DISCLOSURE-1201 */}
          </ul>
          <p className="text-xs opacity-80">{tr.copyright}</p>
          <p className="text-[10px] leading-relaxed max-w-3xl mx-auto opacity-70 mt-3">
            {tr.trademarkDisclaimer(trademarkCarrierName(carrierName))}
          </p>
        </div>
      </footer>
    </div>
  );
};

export default GoLander;
