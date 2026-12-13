// LPX-1010 (SPEC-LPX-1): ad-lander H1 / title / subline use the words the keywords and ads use ("without signing in", "phone number").
// ONE table used by the runtime lander (GoLander.tsx) AND by the static shell (vite.config.ts), so raw HTML and rendered text match.
// Copy only: no prices, no fee amounts, no catalog or checkout values. Relative imports only (vite.config.ts loads this file).
export type GoLang = "en" | "es";
export type GoLpx = { h1?: string; title?: string; subline: string };

type Row = { name: string; h1En?: string; h1Es?: string; sublineEn?: string; sublineEs?: string; titleEn?: string; titleEs?: string };

/** Keyed by carrierSlug (as passed to GoLander). LPX-1017, BOOST-GUEST-LPX-1017 and TMO-ATT-LPX-1018 update guest-pay H1/subline/title copy; other rows keep SPEC-LPX-1 wording. */
const ROWS: Record<string, Row> = {
  boost: { name: "Boost Mobile", h1En: "Pay Your Boost Mobile Bill as a Guest", h1Es: "Pagar factura de Boost Mobile", sublineEn: "Just your phone number — no login. Pay with debit or credit card.", sublineEs: "Pague su factura de Boost Mobile en línea como invitado: solo necesita el número de teléfono, sin cuenta ni contraseña. Pague por usted o por otra persona con tarjeta de débito o crédito.", titleEn: "Boost Mobile Guest Pay – Pay Your Phone Bill | CellPay", titleEs: "Pague su factura de Boost como invitado | CellPay" }, // GO-ES-BOOST-LCP-1113
  "topup-at": { name: "AT&T", h1En: "AT&T Prepaid Pay My Bill, No Login Needed", h1Es: "Pagar mi línea de AT&T Prepago", sublineEn: "Pay your AT&T Prepaid bill as a guest with just the phone number — no login needed. Pay for yourself or someone else with debit or credit card.", titleEn: "AT&T Prepaid Pay My Bill – Pay Online, No Login | CellPay", sublineEs: "Pague su factura de AT&T Prepago en línea como invitado: solo necesita el número de teléfono, sin cuenta ni contraseña. Pague por usted o por otra persona: escriba el número, elija el monto y pague con tarjeta de débito o crédito, en pocos pasos.", titleEs: "Pague su factura de AT&T Prepago sin iniciar sesión | CellPay" }, // LP-AVG-COPY-1021 // SPEC-ATT-GO-LP-1030 // GO-ATT-LCP-1111B // ATT-LP-COPY-1113 // ATT-LP-QS-1114 // GO-ES-VZ-ATT-LCP-1114 // GO-ATT-HEAD-MATCH-1124
  tmobile: { name: "T-Mobile", h1En: "T-Mobile Online Payment — Pay Your Prepaid Bill", h1Es: "Pagar T-Mobile en línea — Pague su factura como invitado", sublineEn: "T-Mobile Prepaid online payment with just the phone number, no sign-in. Pay for yourself or someone else with a debit or credit card.", sublineEs: "Pague su factura de T-Mobile Prepago como invitado: solo el número de teléfono, sin iniciar sesión ni contraseña. Pague por usted o por otra persona con tarjeta de débito o crédito.", titleEn: "T-Mobile Online Payment – Pay Your Prepaid Bill | CellPay", titleEs: "Pagar T-Mobile en línea: su factura como invitado | CellPay" }, // TMO-ATT-LPX-1018; LP-AVG-COPY-1021 // BILLPAY-METRO-1021 // ES-PAGAR-TMO-1025 // SPEC-GO-EN-REFILL-1110 // GO-TMOBILE-LCP-1112 Part B // GO-ES-LCP-1113 // GO-ES-TMOBILE-MATCH-1125
  verizon: { name: "Verizon", h1En: "Pay Your Verizon Prepaid Bill Without Signing In", h1Es: "Pagar línea de Verizon Prepago", sublineEs: "Pague su factura de Verizon Prepago en línea como invitado: solo necesita el número de teléfono, sin cuenta ni contraseña. Pague por usted o por otra persona: escriba el número, elija el monto y pague con tarjeta de débito o crédito, en pocos pasos.", titleEs: "Pague su factura de Verizon sin iniciar sesión | CellPay" }, // GO-ES-VZ-ATT-LCP-1114
  "topup-crc": { name: "Cricket", h1En: "Pay Your Cricket Wireless Bill as a Guest — With Your Phone Number", h1Es: "Pagar Cricket en línea o por teléfono — con tarjeta, sin iniciar sesión", sublineEn: "No login, no account, no PIN or password. Pay online with a debit or credit card.", sublineEs: "Pague por teléfono o en línea, en español, como invitado y sin cuenta ni PIN ni contraseña. Escriba el número de teléfono, elija su plan y pague por usted o por otra persona con tarjeta de débito o crédito, en pocos pasos. Pague Cricket en línea en 3 pasos.", titleEn: "Pay Your Cricket Bill as a Guest | CellPay", titleEs: "Pagar Cricket en línea o por teléfono | CellPay" }, // CRICKET-BROAD-COPY-1020 // ES-PAGAR-CRICKET-1025 // GO-CRICKET-LCP-1118
  h2o: { name: "H2O", h1En: "H2O Payment — Pay Your H2O Bill Without Signing In", h1Es: "Pague su factura de H2O sin iniciar sesión", sublineEn: "Make your H2O Wireless payment with just the phone number — no login needed. Pay for yourself or someone else.", sublineEs: "Pago como invitado en línea con solo su número de teléfono de H2O, sin cuenta ni contraseña. Pague por usted o por otra persona: escriba el número, elija el monto y pague con tarjeta de débito o crédito, en pocos pasos. Sin llamar. Pague H2O en línea en 3 pasos.", titleEn: "H2O Payment: Pay Your H2O Bill Without Signing In | CellPay" }, // GO-LP-MATCH-1116: EN /go/h2o lead only // ES-GO-MERGED-LEAD-1117
  "straight-talk": { name: "Straight Talk", h1En: "Straight Talk Pay Bill Online", sublineEn: "Pay Bill or Add Airtime with just the Straight Talk phone number. No sign-in. Pay for yourself or someone else.", sublineEs: "Sin cuenta. Pague por usted o por otra persona.", titleEn: "Straight Talk Pay Bill & Add Airtime Online | CellPay" }, // GO-ST-LCP-1112 Part B // GO-ST-PAYBILL-AIRTIME-1201
  "ultra-mobile": { name: "Ultra Mobile", h1En: "Ultra Mobile Pay Bill Online", sublineEn: "Pay your Ultra Mobile bill online with just the phone number. No sign-in. Pay for yourself or someone else.", sublineEs: "Pague su factura de Ultra Mobile en línea como invitado: solo necesita el número de teléfono, sin cuenta ni contraseña. Pague por usted o por otra persona: escriba el número, elija su plan y pague con tarjeta de débito o crédito, en pocos pasos.", titleEn: "Ultra Mobile Pay Bill – Pay Your Bill Online | CellPay", h1Es: "Pagar mi línea de Ultra Mobile", titleEs: "Pague Ultra Mobile en línea | CellPay" }, // GO-ULTRA-LCP-1113 // GO-ES-ULTRA-LCP-1115: ES H1 + lead; ES title pinned to the current title
  s1: { name: "Simple Mobile", h1En: "Simple Mobile Bill Pay & ReUp", sublineEn: "Guest pay or ReUp with your Simple Mobile phone number. Pay for yourself or someone else. No account needed.", titleEn: "Simple Mobile Bill Pay & ReUp Online | CellPay", h1Es: "Pagar factura de Simple Mobile", sublineEs: "Pague su factura de Simple Mobile en línea como invitado: solo necesita el número de teléfono, sin cuenta ni contraseña. Pague por usted o por otra persona: escriba el número, elija su plan y pague con tarjeta de débito o crédito, en pocos pasos.", titleEs: "Pague su factura de Simple Mobile sin iniciar sesión | CellPay" }, // GO-ES-LCP-1113 // GO-SM-REUP-1130
  metropcs: { name: "Metro", h1En: "Metro by T-Mobile Pay Bill Online — Pay as a Guest", h1Es: "Pagar Metro PCS en línea con tarjeta, sin cuenta", sublineEn: "Pay your Metro PCS bill (Metro by T-Mobile) online. No login or PIN. Pay for yourself or someone else.", sublineEs: "Pague su línea de Metro PCS en línea como invitado: solo necesita el número de teléfono, sin cuenta ni PIN ni contraseña. Ingrese el número de Metro by T-Mobile y pague por usted o por otra persona en línea con tarjeta de débito o crédito.", titleEn: "Metro by T-Mobile Pay Bill Online — Pay as a Guest | CellPay", titleEs: "Pagar Metro PCS en línea como invitado | CellPay" }, // METRO-LPX-1019; LP-AVG-COPY-1021; METRO-FIRSTSCREEN-1023 // ES-GO-MERGED-LEAD-1117
  tracfone: { name: "Tracfone", h1En: "Tracfone Refill & Bill Pay Online", titleEn: "Tracfone Refill Online – Pay Your Tracfone Bill | CellPay", sublineEn: "Refill Tracfone or add airtime with just the phone number. No login. Pay for yourself or someone else.", sublineEs: "Sin cuenta. Pague por usted o por otra persona." }, // SPEC-TRACFONE-LPX-1212
};

/** Route slug (/go/<slug>) -> carrierSlug. */
const ROUTE_TO_CARRIER: Record<string, string> = {
  boost: "boost",
  att: "topup-at",
  tmobile: "tmobile",
  verizon: "verizon",
  cricket: "topup-crc",
  h2o: "h2o",
  "straight-talk": "straight-talk",
  ultra: "ultra-mobile", // GO-ULTRA-LCP-1113
  "simple-mobile": "s1",
  metro: "metropcs",
  tracfone: "tracfone", // SPEC-TRACFONE-LPX-1212
};

export const goSublineFor = (name: string, lang: GoLang): string =>
  lang === "es"
    ? `Pago como invitado con solo su número de teléfono de ${name}. Pague por usted o por otra persona. Sin cuenta.`
    : `Guest bill pay with just your ${name} phone number. Pay for yourself or someone else. No account needed.`;

/** Runtime: by carrierSlug + lang. null = leave the lander exactly as it is. */
export const goLpxForCarrier = (carrierSlug: string, lang: GoLang): GoLpx | null => {
  const r = ROWS[carrierSlug];
  if (!r) return null;
  const h1 = lang === "es" ? r.h1Es : r.h1En;
  const subline = (lang === "es" ? r.sublineEs : r.sublineEn) ?? goSublineFor(r.name, lang);
  const title = (lang === "es" ? r.titleEs : r.titleEn) ?? (h1 ? `${h1} | CellPay` : undefined);
  return { h1, title, subline };
};

/** Static shell: by build route ("go/att.html", "es/go/att/index.html"). null = unchanged page. */
export const goLpxForRoute = (route: string): GoLpx | null => {
  const m = /^(es\/)?go\/([a-z0-9-]+?)(?:\/index)?\.html$/.exec(route);
  if (!m) return null;
  const carrier = ROUTE_TO_CARRIER[m[2]];
  return carrier ? goLpxForCarrier(carrier, m[1] ? "es" : "en") : null;
};
