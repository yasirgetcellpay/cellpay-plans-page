// LPX-1010 (SPEC-LPX-3): carrier-specific page text for the /go + /es/go ad landers, shared by GoLander.tsx (rendered) and vite.config.ts
// (raw HTML): the FAQ (moved here unchanged from GoLander.tsx), the "active line" sentence under the subline, and customer plan names
// for AT&T / Simple Mobile tiles. Display text only: no prices, no fee amounts, no plan IDs, no checkout values.
// Relative imports only (vite.config.ts loads this file).
import { payWith, CARD_BRANDS } from "./paymentMethods";
import { top4Name, refundFaq } from "./carrierHero";

export type GoPageLang = "en" | "es";
// LPX-1017: payment wording only; catalog/checkout values remain unchanged.
export const GO_PAY_WORDING = new Set(["metropcs", "boost", "topup-crc"]);
export const goUsesPayWording = (slug: string): boolean => GO_PAY_WORDING.has(slug);

export const goKeywordsFor = (slug: string, lang: "en" | "es"): string | undefined => {
  const keywords: Record<string, { en: string; es?: string }> = { // SPEC-GO-EN-REFILL-1110
    tmobile: { en: "T-Mobile pay bill, pay my T-Mobile bill, pay T-Mobile bill as guest, pay T-Mobile with phone number, pay T-Mobile without signing in", es: "pagar T-Mobile, pagar factura de T-Mobile, pagar el teléfono T-Mobile, pagar T-Mobile sin cuenta" }, // TMO-ATT-LPX-1018
    "topup-at": { en: "AT&T Prepaid pay bill, pay AT&T bill, ATT prepaid pay bill, pay AT&T Prepaid as guest, AT&T pay my bill prepaid", es: "pagar AT&T Prepago, pagar factura de AT&T, pago de AT&T Prepago sin cuenta" }, // TMO-ATT-LPX-1018
    metropcs: {
      en: "MetroPCS pay bill, Metro PCS bill pay, Metro by T-Mobile bill payment, pay Metro bill as guest, pay Metro with phone number",
      es: "pagar Metro PCS, pagar factura MetroPCS, pago Metro by T-Mobile, pagar Metro como invitado",
    },
    boost: {
      en: "Boost Mobile pay bill, pay Boost bill as guest, Boost Mobile bill payment, pay Boost without signing in",
      es: "pagar Boost Mobile, pagar factura de Boost, pago de Boost Mobile sin cuenta",
    },
    "topup-crc": {
      en: "Cricket pay bill, pay Cricket bill with debit card, Cricket Wireless bill payment, pay Cricket bill as guest",
      es: "pagar Cricket, pagar Cricket con tarjeta, pago de factura Cricket, pagar Cricket sin cuenta",
    },
    "verizon": { en: "Verizon Prepaid pay bill, pay Verizon Prepaid bill, pay Verizon bill as guest, pay Verizon with phone number, pay Verizon without signing in" }, // SPEC-GO-EN-REFILL-1110
    "s1": { en: "Simple Mobile pay bill, pay Simple Mobile bill, Simple Mobile bill payment, pay Simple Mobile as guest, pay Simple Mobile with phone number" }, // SPEC-GO-EN-REFILL-1110
    "h2o": { en: "H2O Wireless pay bill, pay H2O bill, H2O Wireless bill payment, pay H2O as guest, pay H2O without signing in" }, // SPEC-GO-EN-REFILL-1110
    "lyca": { en: "Lyca Mobile pay bill, pay Lyca bill, Lyca Mobile bill payment, pay Lyca as guest, pay Lyca with phone number" }, // SPEC-GO-EN-REFILL-1110
    "net10": { en: "Net10 pay bill, pay Net10 bill, Net10 bill payment, pay Net10 as guest, pay Net10 with phone number" }, // SPEC-GO-EN-REFILL-1110
    "pageplus": { en: "Page Plus pay bill, pay Page Plus bill, Page Plus bill payment, pay Page Plus as guest, pay Page Plus with phone number" }, // SPEC-GO-EN-REFILL-1110
    "straight-talk": { en: "Straight Talk pay bill, pay Straight Talk bill, Straight Talk bill payment, pay Straight Talk as guest, pay Straight Talk with phone number" }, // SPEC-GO-EN-REFILL-1110
    "total-wireless": { en: "Total Wireless pay bill, pay Total Wireless bill, Total Wireless bill payment, pay Total Wireless as guest, pay Total Wireless with phone number" }, // SPEC-GO-EN-REFILL-1110
    "tracfone": { en: "Tracfone pay bill, pay Tracfone bill, Tracfone bill payment, pay Tracfone as guest, pay Tracfone with phone number" }, // SPEC-GO-EN-REFILL-1110
    "ultra-mobile": { en: "Ultra Mobile pay bill, pay Ultra Mobile bill, Ultra Mobile bill payment, pay Ultra Mobile as guest, pay Ultra Mobile with phone number" }, // SPEC-GO-EN-REFILL-1110
  };
  return keywords[slug]?.[lang];
};

export const goAutoPayLine = (slug: string, lang: "en" | "es"): string => {
  if (slug === "topup-at" && lang === "en") return "Optional: Auto Pay so you never miss a bill payment. You can turn it on at checkout. Auto Pay stays off unless you tick it, or you came from an Auto Pay link."; // GO-ATT-FAQLD-COPY-1102
  const pay = true; // SPEC-GO-EN-REFILL-1110
  return lang === "es"
    ? "Opcional: Auto Pago para no olvidar su " + (pay ? "pago" : "recarga") + ". Lo puede activar al pagar. El Pago Automático está desactivado a menos que lo marque o llegue desde un enlace de Pago Automático."
    : "Optional: Auto Pay so you never miss a " + (pay ? "payment" : "refill") + ". You can turn it on at checkout. Auto Pay stays off unless you tick it, or you came from an Auto Pay link.";
};

/** ADS-FOLLOWUPS-1008: ad-style carrier names for the /go FAQs + FAQPage JSON-LD (same name as each lander's H1). Checkout keeps the catalog name. */
export const GO_AD_NAMES: Record<string, string> = {
  boost: "Boost",
  metropcs: "Metro",
  s1: "Simple Mobile",
  "topup-crc": "Cricket",
  "topup-at": "AT&T Prepaid",
  "ultra-mobile": "Ultra Mobile",
  "straight-talk": "Straight Talk",
  lyca: "Lyca Mobile",
  h2o: "H2O Wireless",
  net10: "Net10",
  tmobile: "T-Mobile",
  verizon: "Verizon Prepaid",
  pageplus: "Page Plus",
  "total-wireless": "Total Wireless",
  tracfone: "Tracfone",
};

const INDEP_NAMES: Record<string, string> = { "topup-at": "AT&T", boost: "Boost Mobile", metropcs: "Metro PCS", "topup-crc": "Cricket", verizon: "Verizon" }; // SPEC-DISCLOSURE-1201
export const goIndepLine = (slug: string, es: boolean, fb = "") => { const c = INDEP_NAMES[slug] ?? GO_AD_NAMES[slug] ?? fb; return es ? `CellPay es un servicio de pago independiente, no afiliado con ${c}.` : `CellPay is an independent payment service, not affiliated with ${c}.`; }; // SPEC-DISCLOSURE-1201
/** GO-COPY-1008: carrier-specific FAQs (also sent as FAQPage JSON-LD). True claims only: no refunds, no email-receipt claim, no fee amounts. */
export const goFaqsEn = (c: string, pay = false) => [
  {
    q: `Can I pay my ${c} bill without signing in?`,
    a: `Yes. No account or login needed. Enter the ${c} phone number, pick the amount or plan, and pay as a guest.`,
  },
  {
    q: `Can I pay for someone else's ${c} line?`,
    a: c === "AT&T Prepaid" ? "Yes. Enter their AT&T Prepaid phone number, choose the amount or plan, and pay. The payment posts to that line." : pay ? `Yes. Enter their ${c} phone number, choose the amount or plan, and pay. The payment goes to that line.` : `Yes. Enter their ${c} phone number, choose the amount or plan, and pay. The refill goes to that line.`, // GO-ATT-FAQLD-COPY-1102
  },
  {
    q: `Do I just need the ${c} phone number?`,
    a: c === "AT&T Prepaid" ? "Yes. Enter the 10-digit phone number of the AT&T Prepaid line you want to pay. Then pick the amount or plan and pay." : pay ? `Yes. Enter the 10-digit phone number of the ${c} line you want to pay. Then pick the amount or plan and pay.` : `Yes. Enter the 10-digit phone number of the ${c} line you want to refill. Then pick the amount or plan and pay.`, // GO-ATT-FAQLD-COPY-1102
  },
  {
    q: `Do I need to call ${c} to pay?`,
    a: "No. You pay online on this page with the phone number. No phone call needed.",
  },
  {
    q: "How can I pay?",
    a: payWith("en", `Card (${CARD_BRANDS})`) + ". Apple Pay shows on supported Apple devices. The service fee is shown before you pay.",
  },
  {
    q: pay || c === "AT&T Prepaid" ? `How long does a ${c} payment take?` : `How long does a ${c} refill take?`, // GO-ATT-FAQLD-COPY-1102
    a: pay || c === "AT&T Prepaid" ? "Most payments post in a few minutes. Some can take up to 30 minutes." : "Most refills finish in a few minutes. Some can take up to 30 minutes.", // GO-ATT-FAQLD-COPY-1102
  },
  {
    q: "What if the payment fails?",
    a: "If it fails, your card was NOT charged. If you see a pending amount, your bank removes it in 1–2 days. You can try another card or payment method.",
  },
  {
    q: "How do I get help?",
    a: "Support: Monday–Friday 9:00 AM–6:00 PM (EST) · Saturday–Sunday 10:00 AM–4:00 PM (EST) · support@getcellpay.com",
  },
];

/** Very simple Spanish. Never "cualquier". No refunds / 24/7 / instant / authorized. */
export const goFaqsEs = (c: string, payIn = false) => { const pay = true; return [ // SPEC-GO-ES-RECARGA-1110
  {
    q: `¿Puedo pagar mi factura de ${c} sin cuenta?`,
    a: `Sí. No necesita cuenta ni iniciar sesión. Escriba el número de teléfono de ${c}, elija el monto o plan y pague como invitado.`,
  },
  {
    q: `¿Puedo pagar la línea de ${c} de otra persona?`,
    a: pay ? `Sí. Escriba el número de ${c} de esa persona, elija el monto o plan y pague. El pago llega a esa línea.` : `Sí. Escriba el número de ${c} de esa persona, elija el monto o plan y pague. La recarga llega a esa línea.`,
  },
  {
    q: `¿Solo necesito el número de teléfono de ${c}?`,
    a: pay ? `Sí. Escriba el número de 10 dígitos de la línea de ${c} que quiere pagar. Luego elija el monto o plan y pague.` : `Sí. Escriba el número de 10 dígitos de la línea de ${c} que quiere recargar. Luego elija el monto o plan y pague.`,
  },
  {
    q: `¿Tengo que llamar a ${c} para pagar?`,
    a: "No. Pague en línea en esta página con el número de teléfono. No necesita llamar.",
  },
  {
    q: "¿Cómo puedo pagar?",
    a: payWith("es", `Con tarjeta (${CARD_BRANDS})`) + ". Apple Pay aparece en equipos Apple compatibles. El cargo por servicio se muestra antes de pagar.",
  },
  {
    q: pay ? `¿Cuánto tarda el pago de ${c}?` : `¿Cuánto tarda la recarga de ${c}?`,
    a: pay ? "La mayoría de los pagos se acreditan en unos minutos. Algunos pueden tardar hasta 30 minutos." : "La mayoría termina en unos minutos. Algunas pueden tardar hasta 30 minutos.",
  },
  {
    q: "¿Qué pasa si el pago falla?",
    a: "Si falla, su tarjeta NO fue cobrada. Si ve un cargo pendiente, su banco lo quita en 1–2 días. Puede probar otra tarjeta u otra forma de pago.",
  },
  {
    q: "¿Cómo pido ayuda?",
    a: "Soporte: lunes–viernes 9:00 AM–6:00 PM (EST) · sábado–domingo 10:00 AM–4:00 PM (EST) · support@getcellpay.com",
  },
]; }; // ES-PAGAR-TMO-1025

/** FAQ list exactly as the lander shows it (4 carriers also get the refund question). */
export const goFaqList = (slug: string, lang: GoPageLang, fallbackName = ""): Array<{ q: string; a: string }> => {
  const c = GO_AD_NAMES[slug] ?? fallbackName;
  const r = refundFaq(slug, lang);
  return [...(lang === "es" ? goFaqsEs(c, true) : goFaqsEn(c, true)), ...(r ? [r] : [])]; // SPEC-GO-EN-REFILL-1110
};
export const goFaqJsonLd = (slug: string, lang: GoPageLang): string => JSON.stringify({ "@context": "https://schema.org", "@type": "FAQPage", inLanguage: lang, mainEntity: goFaqList(slug, lang).map(f => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) }); // GO-ATT-FAQLD-COPY-1102

/** One sentence under the subline (same wording as the active-line note on the carrier pages, plus what happens next). */
export const goCarrierSentence = (slug: string, lang: GoPageLang, fallbackName = ""): string => {
  const c = top4Name(slug, lang) ?? GO_AD_NAMES[slug] ?? fallbackName;
  return lang === "es"
    ? `Use el número de 10 dígitos de una línea activa de ${c}. El pago se aplica a esa línea; verá el total, incluido el cargo por servicio, antes de pagar.`
    : `Use the 10-digit number of an active ${c} line. Payment posts to that line; you will see the total, including any service fee, before you pay.`;
};

/** Customer plan names (display only; amounts and IDs untouched). */
export const goTileName = (slug: string, lang: GoPageLang, highlight: string): string => {
  if (slug === "topup-at") {
    const m = /^AT&T RTR (\$\d+(?:\.\d+)?)\s*$/.exec(highlight.trim());
    if (m) return lang === "es" ? `Pago de AT&T Prepago ${m[1]}` : `AT&T Prepaid ${m[1]} Payment`;
  }
  if (slug === "verizon") {
    const m = /^(\$\d+(?:\.\d+)?) Refill\s*$/.exec(highlight.trim());
    if (m) return lang === "es" ? `Pago de Verizon Prepago ${m[1]}` : `Verizon Prepaid ${m[1]} Payment`;
  }
  if (slug === "total-wireless") {
    const m = /^(\$\d+(?:\.\d+)?) Refill\s*$/.exec(highlight.trim());
    if (m) return lang === "es" ? `Pago de Total Wireless ${m[1]}` : `Total Wireless ${m[1]} Payment`;
  }
  if (slug === "pageplus") {
    const m = /^(\$\d+(?:\.\d+)?) Refill\s*$/.exec(highlight.trim());
    if (m) return lang === "es" ? `Pago de Page Plus ${m[1]}` : `Page Plus ${m[1]} Payment`;
  }
  if (slug === "tracfone") {
    const m = /^(\$\d+(?:\.\d+)?) Refill\s*$/.exec(highlight.trim());
    if (m) return lang === "es" ? `Pago de TracFone ${m[1]}` : `TracFone ${m[1]} Payment`;
  }
  if (slug === "s1" && /\b3[- ]?Month\b/i.test(highlight)) return lang === "es" ? "Plan Ilimitado de 3 meses" : "3-month Unlimited plan";
  return highlight;
};

const ROUTE_CARRIER: Record<string, string> = {
  att: "topup-at", tmobile: "tmobile", verizon: "verizon", cricket: "topup-crc", h2o: "h2o", "simple-mobile": "s1", metro: "metropcs",
  boost: "boost", ultra: "ultra-mobile", "straight-talk": "straight-talk", lyca: "lyca", net10: "net10", pageplus: "pageplus",
  totalwireless: "total-wireless", tracfone: "tracfone",
};
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Static shell: build route ("go/att.html", "es/go/att/index.html") -> carrierSlug + language, or null. */
export const goRouteInfo = (route: string): { slug: string; lang: GoPageLang } | null => {
  const m = /^(es\/)?go\/([a-z0-9-]+?)(?:\/index)?\.html$/.exec(route);
  const slug = m ? ROUTE_CARRIER[m[2]] : undefined;
  return m && slug ? { slug, lang: m[1] ? "es" : "en" } : null;
};

/** Raw HTML only: carrier sentence for the first screen (React renders the same text). */
export const goStaticSentence = (route: string): string => {
  const i = goRouteInfo(route);
  return i ? esc(goCarrierSentence(i.slug, i.lang)) : "";
};

/** Raw HTML only: "Common questions" with the answers, below the loading block (React replaces #root on load). */
export const goStaticFaqHtml = (route: string, color: string): string => {
  const i = goRouteInfo(route);
  if (!i) return "";
  return (
    `<section class="max-w-3xl mx-auto px-4 sm:px-6 py-6 sm:py-8" data-go-static-faq="1">` +
    `<h2 class="text-xl sm:text-2xl font-extrabold text-foreground mb-4 text-left">${i.lang === "es" ? "Preguntas frecuentes" : "Common questions"}</h2>` +
    goFaqList(i.slug, i.lang).map((f) => `<div class="border-b py-4"><h3 class="font-bold text-foreground" style="color:${color}">${esc(f.q)}</h3><p class="text-muted-foreground mt-1">${esc(f.a)}</p></div>`).join("") +
    (i.slug === "topup-at" ? `<script type="application/ld+json" data-go-faq-static="1">${goFaqJsonLd(i.slug, i.lang).replace(/</g, "\\u003c")}</script>` : "") + // GO-ATT-FAQLD-COPY-1102
    `</section>`
  );
};
