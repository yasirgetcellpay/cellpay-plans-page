import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import path from "path";
import fs from "fs";
import { createHash } from "crypto"; // GO-LANDER-LCP-1124 (node builtin, build-time only; not a package)
import { componentTagger } from "lovable-tagger";
// AEO-PAGES-1007: how-to-pay page text (shared with src/pages/HowToPay.tsx) for static raw HTML + JSON-LD.
import { HOW_TO_PAY_PAGES, howToPayJsonLd, howToPayStaticHtml } from "./src/content/howToPay";
// SIMPLE-SPEC-1-1009: Simple Mobile answer page text (shared with DynamicCarrier.tsx) for /s1.html + /es/s1.html raw HTML.
import { SIMPLE_META, simpleStaticBlock, simpleJsonLd } from "./src/content/simplePage";
// SEO-CONTENT-1014: pay-wording head/H1 + 4-question FAQ and FAQPage/BreadcrumbList JSON-LD (es Metro, es Boost, en+es Cricket).
import { billPageByPath, billJsonLd, billStaticBlock, ULTRA_EN_TITLE, ULTRA_EN_DESC } from "./src/content/billCarrierSeo"; // ULTRA-REFRESH-1122
import { ST_ORG_TITLE, ST_ORG_DESC, ST_ORG_H1, stOrgHtml } from "./src/content/straightTalkOrganic"; // ST-ORGANIC-1119
// PAYCOPY-1008: payment methods named in raw HTML come from the shared list (follows src/config/paymentFlags.ts).
import { weAcceptLine, payBrandsComma, PAYPAL_SHOWN } from "./src/content/paymentMethods";
// LPX-1010: ad-lander H1 / title / subline per carrier (shared with GoLander.tsx).
import { goLpxForRoute } from "./src/content/goCopy";
// LPX-1010 (SPEC-LPX-3): carrier sentence + FAQ in the raw HTML of every /go page (shared with GoLander.tsx).
import { goStaticSentence, goStaticFaqHtml, goAutoPayLine, goRouteInfo, goKeywordsFor, goIndepLine } from "./src/content/goPage"; // LPX-1017 // SPEC-DISCLOSURE-1201
// TOP4-T1-1009: carrier first-screen copy (H1/subline, Verizon trust row) shared with DynamicCarrier.tsx / Verizon.tsx.
import { top4Hero, verizonTrustLine, usCellularNote } from "./src/content/carrierHero"; // BATCH3-1014
// PRIVACY-1007: privacy policy text (shared with src/pages/PrivacyPolicy.tsx) for the static raw HTML (EN + ES).
import { PRIVACY_PAGES, privacyMainHtml, type PpPage } from "./src/content/privacyPolicy";
import { SMS_TERMS, smsMainHtml } from "./src/content/smsTerms"; // SMS-34332-1020
import { A11Y_PAGES, a11yMainHtml } from "./src/content/accessibilityStatement"; // A11Y-WCAG-1201 B4
// TOP4-T3-1009: Spanish How to Use page head (same title/description HowToUse.tsx sets at runtime)
import { HOW_TO_USE } from "./src/content/howToUse";
// SPA-SHELLS-1011: static first screen (<main>) for /about-us, /faq, /how-to-use, /es/how-to-use, /terms-and-conditions.
import { infoMainHtml } from "./src/content/infoPages";
// ES-FIRST-1014: bill-pay hub (/es/paga-tu-factura + /pay-your-phone-bill) head, first screen and JSON-LD.
import { HUB_PAGES, HUB_PATHS, hubJsonLd, hubStaticHtml } from "./src/content/payHub";
// SWITCHER-1014: carrier-switcher pages head, first screen and JSON-LD.
import { SW_PAGES, swJsonLd, swStaticHtml } from "./src/content/switcher";
import { a11yFill, a11yText } from "./src/lib/a11yColor"; // A11Y-WCAG-1201-D4: same WCAG AA colors as the React pages
// A11Y-WCAG-1201-D4: inline style for a brand fill behind white text (darker shade, or #111 text on light fills); identical to the hydrated pages
const d4Fill = (c: string): string => { const f = a11yFill(c); return "background-color:" + f.bg + (f.fg ? ";color:" + f.fg : ""); }; // A11Y-WCAG-1201-D4

/**
 * Lovable's static host returns 404 for any URL ending in `.html` (it treats it
 * as a missing asset instead of doing the SPA fallback). To keep our carrier
 * URLs like `/tmobile-flexi.html`, `/boost.html`, `/es/topup-crc.html`, etc.
 * working for crawlers (Google AdsBot in particular), emit a copy of the built
 * `index.html` at each of those paths after the bundle is written.
 *
 * Keep this list in sync with carrierRoutes / legacyEspanolRedirects in
 * `src/App.tsx`. Adding extra entries is harmless.
 */
const HTML_ROUTES = [
  "s1.html",
  "topup-crc.html",
  "metropcs.html",
  "metro-pcs.html",
  "guest-metro-pcs.html",
  "guest-h2o.html",
  "guest-pageplus.html",
  "guest-simple-mobile.html",
  "guest-net10.html",
  "guest-lyca.html",
  "guest-metropcs.html",
  "guest-boost.html",
  // GO-1 dedicated ad landers (EN): .html shells + folder shells for clean /go/* URLs
  "go/boost.html",
  "go/metro.html",
  "go/simple-mobile.html",
  "go/boost/index.html",
  "go/metro/index.html",
  "go/simple-mobile/index.html",
  // GO-1b: ES /es/go/* + Ultra EN shells
  "es/go/metro.html",
  "es/go/boost.html",
  "es/go/cricket.html",
  "es/go/metro/index.html",
  "es/go/boost/index.html",
  "es/go/cricket/index.html",
  "go/ultra.html",
  "go/ultra/index.html",
  // GO-2: Cricket + AT&T EN shells
  "go/cricket.html",
  "go/att.html",
  "go/cricket/index.html",
  "go/att/index.html",
  // GO-ES-ST Batch A: Straight Talk EN + ES shells
  "go/straight-talk.html",
  "go/straight-talk/index.html",
  "es/go/straight-talk.html",
  "es/go/straight-talk/index.html",
  // GO-ES-SM: ES Simple Mobile shells
  "es/go/simple-mobile.html",
  "es/go/simple-mobile/index.html",
  // GO-ES-ULTRA: ES Ultra Mobile shells
  "es/go/ultra.html",
  "es/go/ultra/index.html",
  // GO-ES-LYCA: ES Lyca Mobile shells
  "es/go/lyca.html",
  "es/go/lyca/index.html",
  // GO-ES-H2O: ES H2O Wireless shells
  "es/go/h2o.html",
  "es/go/h2o/index.html",
  // GO-ES-NET10: ES Net10 Wireless shells
  "es/go/net10.html",
  "es/go/net10/index.html",
  // GO-ES-ATT: ES AT&T Prepaid shells
  "es/go/att.html",
  "es/go/att/index.html",
  // GO-EN-MISSING: EN Net10 / H2O / Lyca / T-Mobile / Verizon shells
  "go/net10.html",
  "go/net10/index.html",
  "go/h2o.html",
  "go/h2o/index.html",
  "go/lyca.html",
  "go/lyca/index.html",
  "go/tmobile.html",
  "go/tmobile/index.html",
  "go/verizon.html",
  "go/verizon/index.html",
  // GO-LANDERS-1007 Batch A: ES T-Mobile + ES Verizon shells
  "es/go/tmobile.html",
  "es/go/tmobile/index.html",
  "es/go/verizon.html",
  "es/go/verizon/index.html",
  // GO-LANDERS-1007 Batch B: Page Plus, Total Wireless, Tracfone (EN + ES) shells
  "go/pageplus.html",
  "go/pageplus/index.html",
  "go/totalwireless.html",
  "go/totalwireless/index.html",
  "go/tracfone.html",
  "go/tracfone/index.html",
  "es/go/pageplus.html",
  "es/go/pageplus/index.html",
  "es/go/totalwireless.html",
  "es/go/totalwireless/index.html",
  "es/go/tracfone.html",
  "es/go/tracfone/index.html",
  "tmobile-flexi.html",
  "topup-at.html",
  "boost.html",
  "straight-talk.html",
  "h2o.html",
  "lyca.html",
  "net10.html",
  "pageplus.html",
  "tracfone.html",
  "ultra-mobile.html",
  "es/ultra-mobile.html",
  "verizon-wireless-flexi.html",
  "total-wireless.html",
  // Spanish mirrors
  "es/s1.html",
  "es/topup-crc.html",
  "es/metropcs.html",
  "es/metro-pcs.html",
  "es/tmobile-flexi.html",
  "es/topup-at.html",
  "es/boost.html",
  "es/straight-talk.html",
  "es/h2o.html",
  "es/lyca.html",
  "es/net10.html",
  "es/pageplus.html",
  "es/tracfone.html",
  "es/verizon-wireless-flexi.html",
  "es/total-wireless.html",
  // Legacy `-espanol.html` URLs (App.tsx redirects them to /es/* client-side)
  "s1-espanol.html",
  "topup-crc-espanol.html",
  "metropcs-espanol.html",
  "tmobile-flexi-espanol.html",
  "topup-at-espanol.html",
  "boost-espanol.html",
  "straight-talk-espanol.html",
  "h2o-espanol.html",
  "lyca-espanol.html",
  "net10-espanol.html",
  "pageplus-espanol.html",
  "tracfone-espanol.html",
  "ultra-mobile-espanol.html",
  "us-cellular-espanol.html",
  "verizon-wireless-flexi-espanol.html",
  // H2O alt paths used by older Google Ads campaigns
  // H2O alias shells are generated through VARIANT_SHELLS. // H2O-WIRELESS-CANONICAL-1105
  // PagePlus path-style alias
  "pageplus/index.html",
  // SPA-SHELLS-1011: /pageplus-addon had no shell of its own (it served the generic home title); now it has its own title.
  "pageplus-addon/index.html",
  // Carriers removed from the site (Red Pocket, Movistar, Xbox, US Cellular; Oct 2026): noindex
  // shells only. App.tsx redirects these URLs to the home page.
  "red-pocket-mobile.html",
  "es/red-pocket-mobile.html",
  "movistar.html",
  "es/movistar.html",
  "movistar-flexi.html",
  "es/movistar-flexi.html",
  "us-cellular.html",
  "es/us-cellular.html",
  // Removed-carrier URLs without ".html": folder shells so the host serves them noindex (not the indexable SPA fallback).
  "xbox/index.html",
  "es/xbox/index.html",
  "red-pocket/index.html",
  "es/red-pocket/index.html",
  "red-pocket-mobile/index.html",
  "es/red-pocket-mobile/index.html",
  "movistar/index.html",
  "es/movistar/index.html",
  "movistar-flexi/index.html",
  "es/movistar-flexi/index.html",
  // Old alias .html URLs that App.tsx redirects (query + hash kept): static noindex shells so the host serves the app, not a 404.
  "verizon.html",
  "es/verizon.html",
  "tmobile.html",
  "es/tmobile.html",
  "bmobile.html",
  "es/bmobile.html",
  "about-us.html",
  "contact-us.html",
  "faq.html",
  "how-to-use.html",
  "privacy-policy.html",
  "sms-terms.html", // SMS-34332-1020
  "terms-and-conditions.html",
  "returns-policy.html",
  "returns-and-refunds-policy.html",
  "es/returns-and-refunds-policy.html",
  "es/privacy-policy.html",
  "es/terms-and-conditions.html",
  "es/returns-policy.html",
  // SEO-SHELL-1: indexable clean sitemap paths (folder/index.html) so raw HTML title/description
  // match the page (not the home shell). Home "/" stays the root index.html. Keep no-host rule.
  "es/index.html",
  "verizon/index.html",
  "es/verizon/index.html",
  "total-wireless/index.html",
  "es/total-wireless/index.html",
  "att-firstnet/index.html",
  "es/att-firstnet/index.html",
  "about-us/index.html",
  "contact-us/index.html",
  "faq/index.html",
  "how-to-use/index.html",
  // TOP4-T3-1009: Spanish How to Use (indexable; www canonical + en/es hreflang via pairFor)
  "es/how-to-use/index.html",
  "privacy-policy/index.html",
  "sms-terms/index.html", // SMS-34332-1020
  "accessibility/index.html", // A11Y-WCAG-1201 B4
  "es/accesibilidad/index.html", // A11Y-WCAG-1201 B4
  // PRIVACY-1007: Spanish privacy policy (indexable; www canonical + en/es hreflang via pairFor)
  "es/privacy-policy/index.html",
  "terms-and-conditions/index.html",
  "returns-policy/index.html",
  // DMCA page (real page, indexable): its only URL ends in .html, so it needs a static shell too.
  "digital-millennium-copyright-act-dmca-compliance.html",
  "es/digital-millennium-copyright-act-dmca-compliance.html",
  // AEO-PAGES-1007: how-to-pay pages (indexable, www canonical, en/es hreflang via pairFor)
  "how-to-pay/straight-talk/index.html",
  "es/como-pagar/straight-talk/index.html",
  "how-to-pay/att-prepaid/index.html",
  "es/como-pagar/att-prepaid/index.html",
  // AEO-03-04-1008: Simple Mobile + T-Mobile Prepaid how-to-pay pages
  "how-to-pay/simple-mobile/index.html",
  "es/como-pagar/simple-mobile/index.html",
  "how-to-pay/t-mobile-prepaid/index.html",
  "es/como-pagar/t-mobile-prepaid/index.html",
  // TOP4-T4-1009: Verizon Prepaid how-to-pay pages
  "how-to-pay/verizon-prepaid/index.html",
  "es/como-pagar/verizon-prepaid/index.html",
  // AEO-06-LYCA-1011: Lyca Mobile how-to-pay pages
  "how-to-pay/lyca-mobile/index.html",
  "es/como-pagar/lyca-mobile/index.html",
  // AEO-07-METRO-1012: Metro by T-Mobile how-to-pay pages
  "how-to-pay/metro-pcs/index.html",
  "es/como-pagar/metro-pcs/index.html",
  // SEO-CONTENT-1014: Boost Mobile how-to-pay pages
  "how-to-pay/boost-mobile/index.html",
  "es/como-pagar/boost-mobile/index.html",
  // CRICKET-GUIDE-1014: Cricket Wireless how-to-pay pages
  "how-to-pay/cricket/index.html",
  "es/como-pagar/cricket/index.html",
  // AEO-09-NET10-1015: Net10 Wireless how-to-pay pages
  "how-to-pay/net10/index.html",
  "es/como-pagar/net10/index.html",
  // AEO-10-H2O-1016: H2O Wireless how-to-pay pages
  "how-to-pay/h2o/index.html",
  "es/como-pagar/h2o/index.html",
  "how-to-pay/ultra-mobile/index.html", // AEO-11-ULTRA-1017
  "es/como-pagar/ultra-mobile/index.html", // AEO-11-ULTRA-1017
  "how-to-pay/tracfone/index.html", // AEO-12-TRACFONE-1018
  "es/como-pagar/tracfone/index.html", // AEO-12-TRACFONE-1018
  "how-to-pay/page-plus/index.html", // AEO-13-PAGEPLUS-1019
  "es/como-pagar/page-plus/index.html", // AEO-13-PAGEPLUS-1019
  "how-to-pay/total-wireless/index.html", // AEO-14-TOTAL-1020
  "es/como-pagar/total-wireless/index.html", // AEO-14-TOTAL-1020
  // AI-ANSWERS-1014: amount answer pages
  "how-to-pay/boost-mobile/25/index.html",
  "es/como-pagar/boost-mobile/25/index.html",
  "how-to-pay/boost-mobile/45/index.html",
  "es/como-pagar/boost-mobile/45/index.html",
  "how-to-pay/boost-mobile/50/index.html",
  "es/como-pagar/boost-mobile/50/index.html",
  "how-to-pay/metro-pcs/25/index.html",
  "es/como-pagar/metro-pcs/25/index.html",
  "how-to-pay/metro-pcs/45/index.html",
  "es/como-pagar/metro-pcs/45/index.html",
  "how-to-pay/metro-pcs/50/index.html",
  "es/como-pagar/metro-pcs/50/index.html",
  "how-to-pay/cricket/25/index.html",
  "es/como-pagar/cricket/25/index.html",
  "how-to-pay/cricket/45/index.html",
  "es/como-pagar/cricket/45/index.html",
  "how-to-pay/cricket/50/index.html",
  "es/como-pagar/cricket/50/index.html",
  "how-to-pay/t-mobile-prepaid/25/index.html", // AEO-15-TMO-AMOUNTS-1021
  "es/como-pagar/t-mobile-prepaid/25/index.html", // AEO-15-TMO-AMOUNTS-1021
  "how-to-pay/t-mobile-prepaid/45/index.html", // AEO-15-TMO-AMOUNTS-1021
  "es/como-pagar/t-mobile-prepaid/45/index.html", // AEO-15-TMO-AMOUNTS-1021
  "how-to-pay/t-mobile-prepaid/50/index.html", // AEO-15-TMO-AMOUNTS-1021
  "es/como-pagar/t-mobile-prepaid/50/index.html", // AEO-15-TMO-AMOUNTS-1021
  // ES-FIRST-1014: bill-pay hub pair
  "es/paga-tu-factura/index.html",
  "pay-your-phone-bill/index.html",
  // SWITCHER-1014: carrier-switcher pages
  "switched-to-boost/index.html",
  "es/cambiaste-a-boost/index.html",
  "switched-to-metro/index.html",
  "es/cambiaste-a-metro/index.html",
  // Admin SPA routes — emit as folder/index.html so self-hosted servers
  // (which don't do SPA fallback) serve the React app on direct refresh.
  "admin/index.html",
  "admin/login/index.html",
  "admin/visitors/index.html",
  "admin/breakdowns/index.html",
  "admin/customers/index.html",
  "admin/transactions/index.html",
  // GSC-401-403-1012: private pages get their own folder shell: noindex,nofollow in the first HTML, no canonical/hreflang.
  // Same built index.html (same bundle/body/inline scripts), so the app boots as today and query strings keep working.
  "checkout/index.html", "es/checkout/index.html",
  "order-confirmation/index.html", "es/order-confirmation/index.html",
  "payment-callback/index.html", "es/payment-callback/index.html",
  "orders/index.html", "es/orders/index.html",
  "profile/index.html", "es/profile/index.html",
  "es/admin/index.html",
  "account/index.html", "es/account/index.html",
  "login/index.html", "es/login/index.html",
  "auth/index.html", "es/auth/index.html",
];

// Legacy per-amount product URLs from the old PHP site, e.g. /40-topup-at-prepaid-refill.html.
// These are still indexed by Google Merchant Center. Emit static shells so the host returns
// 200 (not 404), then App.tsx CatchAll redirects them client-side to the category page.
const LEGACY_AMOUNT_SLUGS = [
  "topup-at", "metropcs", "boost", "tmobile-flexi", "topup-crc",
  "s1", "verizon-wireless-flexi", "h2o", "lyca", "net10",
  "pageplus", "tracfone", "ultra-mobile", "us-cellular", "straight-talk",
  "red-pocket-mobile", "total-wireless",
];
const LEGACY_AMOUNT_VALUES = [
  5, 10, 15, 20, 25, 30, 35, 40, 45, 50,
  55, 60, 65, 70, 75, 80, 85, 90, 95, 100,
  110, 115, 120, 125, 150, 175, 200, 225, 250, 300,
];
for (const slug of LEGACY_AMOUNT_SLUGS) {
  for (const amt of LEGACY_AMOUNT_VALUES) {
    HTML_ROUTES.push(`${amt}-${slug}-prepaid-refill.html`);
  }
}

// LCP-FLOOR-1010: first paint no longer waits for the stylesheet request or the Open Sans file. For the static shells (and the home page
// file) the built stylesheet is inlined and the Open Sans @font-face + preload are dropped; Open Sans is added with the FontFace API after
// window.load and swaps in over "Open Sans Fallback" (same metrics via size-adjust, so nothing moves). The CSS file itself and every other
// route's behavior stay as they are. Any problem returns the page unchanged.
const lcpFloor1010 = (src: string, outDir: string): string => {
  try {
    const link = /<link rel="stylesheet"[^>]*href="(\/assets\/index-[^"]+\.css)"[^>]*>/.exec(src);
    if (!link) return src;
    const cssFile = path.join(outDir, link[1]);
    if (!fs.existsSync(cssFile)) return src;
    const css = fs.readFileSync(cssFile, "utf-8");
    const face = /@font-face\{font-family:Open Sans;[^}]*\}/;
    if (!face.test(css) || /<\/style/i.test(css)) return src;
    const late =
      '<script>addEventListener("load",function(){setTimeout(function(){try{var f=new FontFace("Open Sans",\'url(/fonts/open-sans-go-subset-v1.woff2) format("woff2")\',{weight:"400 800",style:"normal",display:"optional"});f.load().then(function(x){document.fonts.add(x)})}catch(e){}},0)})</script>'; // OPEN-SANS-SUBSET-1103
    return src
      .replace(/<link rel="preload" as="font"[^>]*>/, "")
      .replace(link[0], () => `<style>${css.replace(face, "")}</style>${late}`);
  } catch {
    return src;
  }
};

// CSS-CRIT-1017: /go landing shells (GO_SHELLS) inline only the CSS they can use: rules whose class selectors are all in the static
// markup or in the app's JS chunks (page-only chunks like Admin/FAQ/HowToPay skipped), plus every rule with no class (base, :root,
// @font-face, @keyframes). The full stylesheet (the same text LCP-FLOOR-1010 inlines, Open Sans face removed) loads non-blocking from
// /assets/<name>.go.css (preload + onload swap, noscript fallback). Same rules in the same order, so once it loads the page is styled
// exactly as before. Any problem keeps the page unchanged (full inline CSS). No JS, markup or checkout change.
const CRIT_SKIP_CHUNK_1017 =
  /^(Admin|AboutUs|ContactUs|DMCA|FAQ|HowToPay|HowToUse|PrivacyPolicy|ReturnsPolicy|TermsAndConditions|Switcher|PayHub|Orders|Profile|Login|ForgotPassword|EmailLinks)/;
type GoCrit1017 = { full: string; href: string; jsTokens: Set<string> };
const critCss1017 = (css: string, keep: Set<string>): string => {
  const unesc = (s: string) => s.replace(/\\([0-9a-fA-F]{1,6})\s?|\\(.)/g, (_m, h, c) => (h ? String.fromCodePoint(parseInt(h, 16)) : c));
  const splitTop = (sel: string): string[] => {
    const parts: string[] = []; let d = 0, st = 0;
    for (let k = 0; k < sel.length; k++) {
      const c = sel[k];
      if (c === "\\") { k++; continue; }
      if (c === "(" || c === "[") d++;
      else if (c === ")" || c === "]") d--;
      else if (c === "," && d === 0) { parts.push(sel.slice(st, k)); st = k + 1; }
    }
    parts.push(sel.slice(st));
    return parts;
  };
  const stripNot = (s: string): string => {
    let r = "", k = 0;
    while (k < s.length) {
      if (s.startsWith(":not(", k)) {
        let d = 1; k += 5;
        while (k < s.length && d) { if (s[k] === "\\") k++; else if (s[k] === "(") d++; else if (s[k] === ")") d--; k++; }
      } else { if (s[k] === "\\") { r += s[k]; k++; } r += s[k] || ""; k++; }
    }
    return r;
  };
  const selOk = (one: string): boolean => {
    const s = stripNot(one); const re = /\.((?:\\[0-9a-fA-F]{1,6}\s?|\\.|[\w-])+)/g; let m: RegExpExecArray | null;
    while ((m = re.exec(s))) if (!keep.has(unesc(m[1]))) return false;
    return true;
  };
  const walk = (s: string): string => {
    let res = "", i = 0;
    while (i < s.length) {
      const b = s.indexOf("{", i);
      if (b < 0) { res += s.slice(i); break; }
      const semi = s.indexOf(";", i);
      if (s.slice(i, b).trimStart().startsWith("@") && semi >= 0 && semi < b) { res += s.slice(i, semi + 1); i = semi + 1; continue; }
      let d = 1, j = b + 1;
      while (j < s.length && d) {
        const c = s[j];
        if (c === '"' || c === "'") { j++; while (j < s.length && s[j] !== c) { if (s[j] === "\\") j++; j++; } }
        else if (c === "{") d++;
        else if (c === "}") d--;
        j++;
      }
      const pre = s.slice(i, b), body = s.slice(b + 1, j - 1), p = pre.trim();
      if (p.startsWith("@")) {
        if (/^@(media|supports|layer|container)\b/.test(p)) { const inner = walk(body); if (inner.trim()) res += pre + "{" + inner + "}"; }
        else res += pre + "{" + body + "}";
      } else if (splitTop(pre).some(selOk)) res += pre + "{" + body + "}";
      i = j;
    }
    return res;
  };
  return walk(css);
};
const goCritSetup1017 = (rawIndex: string, outDir: string): GoCrit1017 | null => {
  try {
    const link = /<link rel="stylesheet"[^>]*href="(\/assets\/index-[^"]+\.css)"[^>]*>/.exec(rawIndex);
    if (!link) return null;
    const cssFile = path.join(outDir, link[1]);
    if (!fs.existsSync(cssFile)) return null;
    const css = fs.readFileSync(cssFile, "utf-8");
    const face = /@font-face\{font-family:Open Sans;[^}]*\}/;
    if (!face.test(css) || /<\/style/i.test(css)) return null;
    const full = css.replace(face, "");
    const href = link[1].replace(/\.css$/, ".go.css");
    fs.writeFileSync(path.join(outDir, href), full);
    const jsTokens = new Set<string>();
    const dir = path.join(outDir, "assets");
    for (const f of fs.readdirSync(dir)) {
      if (!f.endsWith(".js") || CRIT_SKIP_CHUNK_1017.test(f)) continue;
      const txt = fs.readFileSync(path.join(dir, f), "utf-8").replace(/\\[nrt]/g, " ");
      for (const t of txt.split(/[\s"'`]+/)) if (t) jsTokens.add(t);
    }
    return { full, href, jsTokens };
  } catch {
    return null;
  }
};
const goCrit1017 = (out: string, setup: GoCrit1017 | null): string => {
  try {
    if (!setup) return out;
    const tag = `<style>${setup.full}</style>`;
    const at = out.indexOf(tag);
    if (at < 0) return out;
    const keep = new Set(setup.jsTokens);
    const body = out.slice(out.indexOf("<body"));
    const re = /\sclass="([^"]*)"/g; let m: RegExpExecArray | null;
    while ((m = re.exec(body))) for (const c of m[1].split(/\s+/)) if (c) keep.add(c);
    const crit = critCss1017(setup.full, keep);
    if (!crit || crit.length >= setup.full.length || /<\/style/i.test(crit)) return out;
    const head =
      `<style>${crit}</style>` +
      `<link rel="preload" href="${setup.href}" as="style" onload="this.onload=null;this.rel='stylesheet'">` +
      `<noscript><link rel="stylesheet" href="${setup.href}"></noscript>`;
    return out.slice(0, at) + head + out.slice(at + tag.length);
  } catch {
    return out;
  }
};

const htmlAliasPlugin = (): Plugin => ({
  name: "lovable-html-route-aliases",
  apply: "build",
  closeBundle() {
    const outDir = path.resolve(__dirname, "dist");
    const indexPath = path.join(outDir, "index.html");
    if (!fs.existsSync(indexPath)) {
      throw new Error(
        "[html-route-aliases] dist/index.html is missing — cannot emit alias HTML files.",
      );
    }
    const html = lcpFloor1010(fs.readFileSync(indexPath, "utf-8"), outDir); // LCP-FLOOR-1010
    const goCritSetup = goCritSetup1017(fs.readFileSync(indexPath, "utf-8"), outDir); // CSS-CRIT-1017
    // Guest landing pages: H1 + intro paragraph injected into the static
    // shell body so crawlers (Google AdsBot, etc.) see real above-the-fold
    // content in raw HTML, not just after React hydration.
    const GUEST_CONTENT: Record<string, { h1: string; intro: string }> = {
      "guest-metro-pcs.html": {
        h1: "Metro PCS Guest Payment — One-Time Payment, No login needed",
        intro: "Pay your Metro by T-Mobile (Metro PCS) bill as a guest online. Enter your phone number, pick a 30-day plan, and check out securely. No login needed. Your payment posts to your line after checkout.",
      },
      "guest-h2o.html": {
        h1: "H2O Wireless Guest Payment — One-Time Refill, No login needed",
        intro: "Pay your H2O Wireless bill as a guest online. Enter your phone number, pick a 30-day plan, and check out securely. No login needed. Your refill is sent to your line after payment.",
      },
      "guest-pageplus.html": {
        h1: "Page Plus Guest Payment — One-Time Refill, No login needed",
        intro: "Pay your Page Plus Cellular bill as a guest online. Enter your phone number, pick a 30-day plan, and check out securely. No login needed. Your refill is sent to your line after payment.",
      },
      "guest-simple-mobile.html": {
        h1: "Simple Mobile Guest Payment — One-Time Refill, No login needed",
        intro: "Pay your Simple Mobile bill as a guest online. Enter your phone number, pick a 30-day plan, and check out securely. No login needed. Your refill is sent to your line after payment.",
      },
      "guest-net10.html": {
        h1: "NET10 Wireless Guest Payment — One-Time Refill, No login needed",
        intro: "Pay your NET10 Wireless bill as a guest online. Enter your phone number, pick a 30-day plan, and check out securely. No login needed. Your refill is sent to your line after payment.",
      },
      "guest-lyca.html": {
        h1: "Lycamobile Guest Payment — One-Time Refill, No login needed",
        intro: "Pay your Lycamobile bill as a guest online. Enter your phone number, pick a 30-day plan, and check out securely. No login needed. Your refill is sent to your line after payment.",
      },
      "guest-metropcs.html": {
        h1: "Metro PCS Guest Payment — One-Time Payment, No login needed",
        intro: "Pay your Metro by T-Mobile (Metro PCS) bill as a guest online. Enter your phone number, pick a 30-day plan, and check out securely. No login needed. Your payment posts to your line after checkout.",
      },
      "guest-boost.html": {
        h1: "Pay Your Boost Mobile Bill as a Guest",
        intro: "Pay your Boost Mobile bill as a guest online. Enter your phone number, pick a 30-day plan, and check out securely. No login needed. Your payment posts to your line after checkout.",
      },
    };

    // GO-1 ad landers: H1 + intro in static shell for AdsBot; pages are noindex (see GO_SHELLS).
    const GO_CONTENT: Record<string, { h1: string; intro: string }> = {
      "go/boost.html": {
        h1: "Pay Your Boost Mobile Bill as a Guest",
        intro: "No login. Pay for anyone. Enter the number, pick the amount, pay. Low service fee shown before you pay.",
      },
      "go/metro.html": {
        h1: "MetroPCS Bill Payment Online — Pay as a Guest",
        intro: "Pay Metro by T-Mobile as a guest. Enter the number, pick a plan, pay. Low service fee shown before you pay.",
      },
      "go/simple-mobile.html": {
        h1: "Pay Your Simple Mobile Bill Online",
        intro: "No login. Pay for anyone. Enter the number, pick a plan, pay. Low service fee shown before you pay.",
      },
      "go/boost/index.html": {
        h1: "Pay Your Boost Mobile Bill as a Guest",
        intro: "No login. Pay for anyone. Enter the number, pick the amount, pay. Low service fee shown before you pay.",
      },
      "go/metro/index.html": {
        h1: "MetroPCS Bill Payment Online — Pay as a Guest",
        intro: "Pay Metro by T-Mobile as a guest. Enter the number, pick a plan, pay. Low service fee shown before you pay.",
      },
      "go/simple-mobile/index.html": {
        h1: "Pay Your Simple Mobile Bill Online",
        intro: "No login. Pay for anyone. Enter the number, pick a plan, pay. Low service fee shown before you pay.",
      },
      "es/go/metro.html": {
        h1: "Pagar Metro PCS en línea con tarjeta, sin cuenta", // METRO-LPX-1019
        intro: "Sin cuenta. Pague por otra persona. Escriba el número, elija el plan y pague. Cargo por servicio bajo, mostrado antes de pagar.",
      },
      "es/go/boost.html": {
        h1: "Pague su factura de Boost como invitado",
        intro: "Sin cuenta. Pague por otra persona. Escriba el número, elija el monto y pague. Cargo por servicio bajo, mostrado antes de pagar.",
      },
      "es/go/cricket.html": {
        h1: "Pagar Cricket en línea o por teléfono — con tarjeta, sin iniciar sesión", // CRICKET-BROAD-COPY-1020 // ES-PAGAR-CRICKET-1025
        intro: "Sin cuenta. Pague por otra persona. Escriba el número, elija el plan y pague. Cargo por servicio bajo, mostrado antes de pagar.",
      },
      "es/go/metro/index.html": {
        h1: "Pagar Metro PCS en línea con tarjeta, sin cuenta", // METRO-LPX-1019
        intro: "Sin cuenta. Pague por otra persona. Escriba el número, elija el plan y pague. Cargo por servicio bajo, mostrado antes de pagar.",
      },
      "es/go/boost/index.html": {
        h1: "Pague su factura de Boost como invitado",
        intro: "Sin cuenta. Pague por otra persona. Escriba el número, elija el monto y pague. Cargo por servicio bajo, mostrado antes de pagar.",
      },
      "es/go/cricket/index.html": {
        h1: "Pagar Cricket en línea o por teléfono — con tarjeta, sin iniciar sesión", // CRICKET-BROAD-COPY-1020 // ES-PAGAR-CRICKET-1025
        intro: "Sin cuenta. Pague por otra persona. Escriba el número, elija el plan y pague. Cargo por servicio bajo, mostrado antes de pagar.",
      },
      "go/ultra.html": {
        h1: "Pay Your Ultra Mobile Bill Online",
        intro: "No login. Pay for anyone. Enter the number, pick a plan, pay. Low service fee shown before you pay.",
      },
      "go/ultra/index.html": {
        h1: "Pay Your Ultra Mobile Bill Online",
        intro: "No login. Pay for anyone. Enter the number, pick a plan, pay. Low service fee shown before you pay.",
      },
      "go/cricket.html": {
        h1: "Pay Your Cricket Wireless Bill as a Guest — With Your Phone Number",
        intro: "No login. Pay for anyone. Enter the number, pick a plan, pay. Low service fee shown before you pay.",
      },
      "go/att.html": {
        h1: "AT&T Prepaid Pay My Bill, No Login Needed", // ATT-LP-QS-1114 // SPEC-ATT-GO-LP-1030 // GO-ATT-HEAD-MATCH-1124
        intro: "Pay your AT&T Prepaid bill with just the phone number — no login needed. Pay with debit or credit card.", // SPEC-ATT-GO-LP-1030
      },
      "go/cricket/index.html": {
        h1: "Pay Your Cricket Wireless Bill as a Guest — With Your Phone Number",
        intro: "No login. Pay for anyone. Enter the number, pick a plan, pay. Low service fee shown before you pay.",
      },
      "go/att/index.html": {
        h1: "AT&T Prepaid Pay My Bill, No Login Needed", // ATT-LP-QS-1114 // SPEC-ATT-GO-LP-1030 // GO-ATT-HEAD-MATCH-1124
        intro: "Pay your AT&T Prepaid bill with just the phone number — no login needed. Pay with debit or credit card.", // SPEC-ATT-GO-LP-1030
      },
      "go/straight-talk.html": {
        h1: "Pay Your Straight Talk Bill Online",
        intro: "No login. Pay for anyone. Enter the number, pick a plan, pay. Low service fee shown before you pay.",
      },
      "go/straight-talk/index.html": {
        h1: "Pay Your Straight Talk Bill Online",
        intro: "No login. Pay for anyone. Enter the number, pick a plan, pay. Low service fee shown before you pay.",
      },
      "es/go/straight-talk.html": {
        h1: "Pague Straight Talk en línea",
        intro: "Sin cuenta. Pague por otra persona. Escriba el número, elija el plan y pague. Cargo por servicio bajo, mostrado antes de pagar.",
      },
      "es/go/straight-talk/index.html": {
        h1: "Pague Straight Talk en línea",
        intro: "Sin cuenta. Pague por otra persona. Escriba el número, elija el plan y pague. Cargo por servicio bajo, mostrado antes de pagar.",
      },
      "es/go/simple-mobile.html": {
        h1: "Pague Simple Mobile en línea",
        intro: "Sin cuenta. Pague por otra persona. Escriba el número, elija el plan y pague. Cargo por servicio bajo, mostrado antes de pagar.",
      },
      "es/go/simple-mobile/index.html": {
        h1: "Pague Simple Mobile en línea",
        intro: "Sin cuenta. Pague por otra persona. Escriba el número, elija el plan y pague. Cargo por servicio bajo, mostrado antes de pagar.",
      },
      "es/go/ultra.html": {
        h1: "Pague Ultra Mobile en línea",
        intro: "Sin cuenta. Pague por otra persona. Escriba el número, elija el plan y pague. Cargo por servicio bajo, mostrado antes de pagar.",
      },
      "es/go/ultra/index.html": {
        h1: "Pague Ultra Mobile en línea",
        intro: "Sin cuenta. Pague por otra persona. Escriba el número, elija el plan y pague. Cargo por servicio bajo, mostrado antes de pagar.",
      },
      "es/go/lyca.html": {
        h1: "Pague Lyca Mobile en línea",
        intro: "Sin cuenta. Pague por otra persona. Escriba el número, elija el plan y pague. Cargo por servicio bajo, mostrado antes de pagar.",
      },
      "es/go/lyca/index.html": {
        h1: "Pague Lyca Mobile en línea",
        intro: "Sin cuenta. Pague por otra persona. Escriba el número, elija el plan y pague. Cargo por servicio bajo, mostrado antes de pagar.",
      },
      "es/go/h2o.html": {
        h1: "Pague H2O Wireless en línea",
        intro: "Sin cuenta. Pague por otra persona. Escriba el número, elija el plan y pague. Cargo por servicio bajo, mostrado antes de pagar.",
      },
      "es/go/h2o/index.html": {
        h1: "Pague H2O Wireless en línea",
        intro: "Sin cuenta. Pague por otra persona. Escriba el número, elija el plan y pague. Cargo por servicio bajo, mostrado antes de pagar.",
      },
      "es/go/net10.html": {
        h1: "Pague Net10 en línea",
        intro: "Sin cuenta. Pague por otra persona. Escriba el número, elija el plan y pague. Cargo por servicio bajo, mostrado antes de pagar.",
      },
      "es/go/net10/index.html": {
        h1: "Pague Net10 en línea",
        intro: "Sin cuenta. Pague por otra persona. Escriba el número, elija el plan y pague. Cargo por servicio bajo, mostrado antes de pagar.",
      },
      "es/go/att.html": {
        h1: "Pague AT&T Prepaid en línea",
        intro: "Sin cuenta. Pague por otra persona. Escriba el número, elija el monto y pague. Cargo por servicio bajo, mostrado antes de pagar.",
      },
      "es/go/att/index.html": {
        h1: "Pague AT&T Prepaid en línea",
        intro: "Sin cuenta. Pague por otra persona. Escriba el número, elija el monto y pague. Cargo por servicio bajo, mostrado antes de pagar.",
      },
      "go/net10.html": {
        h1: "Pay Your Net10 Bill Online",
        intro: "No login. Pay for anyone. Enter the number, pick a plan, pay. Low service fee shown before you pay.",
      },
      "go/net10/index.html": {
        h1: "Pay Your Net10 Bill Online",
        intro: "No login. Pay for anyone. Enter the number, pick a plan, pay. Low service fee shown before you pay.",
      },
      "go/h2o.html": {
        h1: "Pay Your H2O Wireless Bill Online",
        intro: "No login. Pay for anyone. Enter the number, pick a plan, pay. Low service fee shown before you pay.",
      },
      "go/h2o/index.html": {
        h1: "Pay Your H2O Wireless Bill Online",
        intro: "No login. Pay for anyone. Enter the number, pick a plan, pay. Low service fee shown before you pay.",
      },
      "go/lyca.html": {
        h1: "Pay Your Lyca Mobile Bill Online",
        intro: "No login. Pay for anyone. Enter the number, pick a plan, pay. Low service fee shown before you pay.",
      },
      "go/lyca/index.html": {
        h1: "Pay Your Lyca Mobile Bill Online",
        intro: "No login. Pay for anyone. Enter the number, pick a plan, pay. Low service fee shown before you pay.",
      },
      "go/tmobile.html": { // TMO-ATT-LPX-1018
        h1: "Pay Your T-Mobile Prepaid Bill as a Guest", // LP-AVG-COPY-1021
        intro: "No login. Pay for anyone. Enter the number, pick the amount, pay. Low service fee shown before you pay.",
      },
      "go/tmobile/index.html": { // TMO-ATT-LPX-1018
        h1: "Pay Your T-Mobile Prepaid Bill as a Guest", // LP-AVG-COPY-1021
        intro: "No login. Pay for anyone. Enter the number, pick the amount, pay. Low service fee shown before you pay.",
      },
      "go/verizon.html": {
        h1: "Pay Your Verizon Prepaid Bill Online",
        intro: "No login. Pay for anyone. Enter the number, pick the amount, pay. Low service fee shown before you pay.",
      },
      "go/verizon/index.html": {
        h1: "Pay Your Verizon Prepaid Bill Online",
        intro: "No login. Pay for anyone. Enter the number, pick the amount, pay. Low service fee shown before you pay.",
      },
      // GO-LANDERS-1007 Batch A
      "es/go/tmobile.html": { // TMO-ATT-LPX-1018
        h1: "Pagar T-Mobile en línea — Pague su factura como invitado",
        intro: "Sin cuenta. Pague por otra persona. Escriba el número, elija el monto y pague. Cargo por servicio bajo, mostrado antes de pagar.",
      },
      "es/go/tmobile/index.html": { // TMO-ATT-LPX-1018
        h1: "Pagar T-Mobile en línea — Pague su factura como invitado",
        intro: "Sin cuenta. Pague por otra persona. Escriba el número, elija el monto y pague. Cargo por servicio bajo, mostrado antes de pagar.",
      },
      "es/go/verizon.html": {
        h1: "Pague Verizon Prepaid en línea",
        intro: "Sin cuenta. Pague por otra persona. Escriba el número, elija el monto y pague. Cargo por servicio bajo, mostrado antes de pagar.",
      },
      "es/go/verizon/index.html": {
        h1: "Pague Verizon Prepaid en línea",
        intro: "Sin cuenta. Pague por otra persona. Escriba el número, elija el monto y pague. Cargo por servicio bajo, mostrado antes de pagar.",
      },
      // GO-LANDERS-1007 Batch B
      "go/pageplus.html": {
        h1: "Pay Your Page Plus Bill Online",
        intro: "No login. Pay for anyone. Enter the number, pick a plan, pay. Low service fee shown before you pay.",
      },
      "go/pageplus/index.html": {
        h1: "Pay Your Page Plus Bill Online",
        intro: "No login. Pay for anyone. Enter the number, pick a plan, pay. Low service fee shown before you pay.",
      },
      "go/totalwireless.html": {
        h1: "Pay Your Total Wireless Bill Online",
        intro: "No login. Pay for anyone. Enter the number, pick a plan, pay. Low service fee shown before you pay.",
      },
      "go/totalwireless/index.html": {
        h1: "Pay Your Total Wireless Bill Online",
        intro: "No login. Pay for anyone. Enter the number, pick a plan, pay. Low service fee shown before you pay.",
      },
      "go/tracfone.html": {
        h1: "Pay Your Tracfone Bill Online",
        intro: "No login. Pay for anyone. Enter the number, pick a plan, pay. Low service fee shown before you pay.",
      },
      "go/tracfone/index.html": {
        h1: "Pay Your Tracfone Bill Online",
        intro: "No login. Pay for anyone. Enter the number, pick a plan, pay. Low service fee shown before you pay.",
      },
      "es/go/pageplus.html": {
        h1: "Pague Page Plus en línea",
        intro: "Sin cuenta. Pague por otra persona. Escriba el número, elija el plan y pague. Cargo por servicio bajo, mostrado antes de pagar.",
      },
      "es/go/pageplus/index.html": {
        h1: "Pague Page Plus en línea",
        intro: "Sin cuenta. Pague por otra persona. Escriba el número, elija el plan y pague. Cargo por servicio bajo, mostrado antes de pagar.",
      },
      "es/go/totalwireless.html": {
        h1: "Pague Total Wireless en línea",
        intro: "Sin cuenta. Pague por otra persona. Escriba el número, elija el plan y pague. Cargo por servicio bajo, mostrado antes de pagar.",
      },
      "es/go/totalwireless/index.html": {
        h1: "Pague Total Wireless en línea",
        intro: "Sin cuenta. Pague por otra persona. Escriba el número, elija el plan y pague. Cargo por servicio bajo, mostrado antes de pagar.",
      },
      "es/go/tracfone.html": {
        h1: "Pague Tracfone en línea",
        intro: "Sin cuenta. Pague por otra persona. Escriba el número, elija el plan y pague. Cargo por servicio bajo, mostrado antes de pagar.",
      },
      "es/go/tracfone/index.html": {
        h1: "Pague Tracfone en línea",
        intro: "Sin cuenta. Pague por otra persona. Escriba el número, elija el plan y pague. Cargo por servicio bajo, mostrado antes de pagar.",
      },
    };


    // Per-route SEO metadata for static alias HTML files.
    // Bots and social scrapers read the static HTML before JS runs, so each
    // alias ships its own <title>, description, OG title/description
    // and (for legacy redirect shells) noindex,follow.
    // These files are served on refill.cellpay.us AND www.cellpay.us (separate sites,
    // each self-canonical), so the static HTML never names a host: no absolute canonical,
    // og:url or hreflang here. At runtime src/lib/seo.ts sets canonical + og:url to the
    // current host; hreflang lives in each host's own sitemap (sitemap-refill.xml / sitemap-www.xml).
    type Meta = {
      title: string;
      description: string;
      noindex?: boolean;
      nofollow?: boolean; // GSC-401-403-1012: private pages are noindex,nofollow
      lang?: string;
      enPath?: string; // for hreflang pairing
      esPath?: string;
      canonical?: string; // static self-canonical, relative: resolves to the host that serves the file
    };
    const CARRIER_META: Record<string, { title: string; description: string }> = {
      "topup-at.html":             { title: "AT&T Prepaid Refill & Bill Pay Online – No Login | CellPay",        description: "AT&T Prepaid refill and bill pay online with just your phone number. No login, guest pay. Pay for yourself or someone else." }, // ATT-BILLPAY-H1-1024 // BILLPAY-TITLES-P1-1105 // SELECTIVE-REFILL-P2-1105
      // EN-META-1007: boost / topup-crc / metropcs (+ metro-pcs variant) use the same title/description that
      // src/pages/DynamicCarrier.tsx sets at runtime for these pages (lang en). Keep in sync.
      "boost.html":                { title: "Pay Boost Mobile Bill Online as a Guest – No Login | CellPay", description: "Pay your Boost Mobile bill online as a guest with just the phone number. No login needed. Service fee shown before you pay." }, // BILLPAY-BOOST-1022
      "topup-crc.html":            { title: "Cricket Bill Pay Online – Quick Pay as a Guest, No Login | CellPay", description: "Cricket Quick Pay on CellPay: pay any Cricket Wireless bill online. No login needed. All major cards & wallets. Service fee shown before you pay." }, // BILLPAY-CRICKET-1023 // BILLPAY-TITLES-P1-1105
      "h2o.html": { title: "Pay Your H2O Wireless Bill Online – No Login | CellPay", description: "Pay your H2O Wireless bill online with just the phone number. No account or login. Pay for yourself or someone else. Service fee shown before you pay." }, // BILLPAY-H2O-1031
      "lyca.html": { title: "Pay Your Lyca Mobile Bill Online – No Login | CellPay", description: "Pay your Lyca Mobile bill online with just the phone number. No account or login. Pay for yourself or someone else. Service fee shown before you pay." }, // BILLPAY-LYCA-1101
      "metropcs.html":             { title: "Metro PCS Bill Pay Online – Pay as a Guest, No Login | CellPay", description: "Metro PCS pay bill online. Pay your Metro by T-Mobile prepaid bill with any card or wallet. No login needed. Low service fee shown before you pay." }, // GSC-MAULIK-1014 // BILLPAY-TITLES-P1-1105
      "metro-pcs.html":            { title: "Metro PCS Bill Pay Online – Pay as a Guest, No Login | CellPay", description: "Metro PCS pay bill online. Pay your Metro by T-Mobile prepaid bill with any card or wallet. No login needed. Low service fee shown before you pay." }, // GSC-MAULIK-1014 // BILLPAY-TITLES-P1-1105
      "guest-metro-pcs.html":      { title: "Metro PCS Guest Payment — Pay Your Bill Online | CellPay",     description: "Pay your Metro PCS bill as a guest. No login needed. All 30-day plans, secure checkout." },
      "guest-h2o.html":            { title: "H2O Wireless Guest Refill — Online Top-Up | CellPay",  description: "Make an H2O Wireless guest payment online. No login needed — pick a 30-day plan, pay securely, and your refill is sent to your line after payment." },
      "guest-pageplus.html":       { title: "Page Plus Guest Refill — Online Top-Up | CellPay",     description: "Pay your Page Plus Cellular bill as a guest. No login needed — pick a 30-day plan, check out securely, and your refill is sent to your line after payment." },
      "guest-simple-mobile.html":  { title: "Simple Mobile Guest Refill — Online Top-Up | CellPay", description: "Make a Simple Mobile guest payment online. No login needed — pick a 30-day plan, pay securely, and your refill is sent to your line after payment." },
      "guest-net10.html":          { title: "NET10 Wireless Guest Refill — Online Top-Up | CellPay",description: "Pay your NET10 Wireless bill as a guest. No login needed — pick a 30-day plan, check out securely, and your refill is sent to your line after payment." },
      "guest-lyca.html":           { title: "Lycamobile Guest Refill — Online Top-Up | CellPay",    description: "Make a Lycamobile guest payment online. No login needed — pick a 30-day plan, pay securely, and your refill is sent to your line after payment." },
      "net10.html": { title: "Pay Your Net10 Wireless Bill Online – No Login | CellPay", description: "Pay your Net10 Wireless bill online with just the phone number. No account or login. Pay for yourself or someone else. Service fee shown before you pay." }, // BILLPAY-NET10-1101
      "pageplus.html": { title: "Pay Your Page Plus Bill Online – No Login | CellPay", description: "Pay your Page Plus bill online with just the phone number. No account or login. Pay for yourself or someone else. Service fee shown before you pay." }, // BILLPAY-PAGEPLUS-1030
      "s1.html":                   SIMPLE_META.en, // SIMPLE-SPEC-1-1009: same title/description as DynamicCarrier sets at runtime
      "tmobile-flexi.html":        { title: "T-Mobile Prepaid Bill Pay Online – Guest Pay, No Login | CellPay",    description: "T-Mobile Prepaid bill pay online as a guest with just the phone number. No login, no account. Service fee shown before you pay." }, // BILLPAY-TMOBILE-1024 // ORGANIC-TMO-REFILL-ONLINE-FAQ-1027 // BILLPAY-TITLES-P1-1105
      "tracfone.html":             { title: "Pay Your Tracfone Bill Online – No Login | CellPay", description: "Pay your Tracfone bill online with just the phone number. No account or login. Pay for yourself or someone else. Service fee shown before you pay." }, // BILLPAY-TRACFONE-1030
      "ultra-mobile.html":         { title: ULTRA_EN_TITLE, description: ULTRA_EN_DESC }, // BILLPAY-ULTRA-1028 // ULTRA-REFRESH-1122
      "verizon-wireless-flexi.html": { title: "Verizon Prepaid Refill — Online Top-Up | CellPay",   description: "Recharge Verizon Prepaid online. All 30-day plans, secure checkout. Low service fee shown before you pay." },
      "straight-talk.html":        { title: ST_ORG_TITLE,       description: ST_ORG_DESC }, // BILLPAY-STRAIGHTTALK-1025 // BILLPAY-TITLES-P1-1105 // SELECTIVE-REFILL-P2-1105 // ST-ORGANIC-1119
      "guest-metropcs.html":       { title: "Metro PCS Guest Payment — Pay Your Bill Online | CellPay",      description: "Pay your Metro PCS bill as a guest. No login needed. All 30-day plans, secure checkout." },
      "guest-boost.html":          { title: "Pay Your Boost Mobile Bill as a Guest",   description: "Pay your Boost Mobile bill as a guest. No login needed. All 30-day plans, secure checkout." },
      "total-wireless.html":       { title: "Total Wireless Bill Pay Online – No Login, Guest Pay | CellPay",       description: "Pay your Total Wireless bill online in minutes. No login needed — enter the phone number, pick your plan and pay with any card or wallet." }, // COPY-1024 // ORGANIC-TW-PAYBILL-FAQ-1027 // BILLPAY-TITLES-P1-1105
      // GO-1 / GO-2 titles (noindex applied via GO_SHELLS in buildMeta)
      "go/boost.html":             { title: "Boost Mobile Guest Pay – Pay Your Phone Bill | CellPay", description: "Boost Mobile guest pay: pay your Boost Mobile phone bill with just your phone number, no login. Make a Boost payment with debit or credit card. Service fee shown before you pay." },
      "go/metro.html":             { title: "MetroPCS Bill Payment Online — Pay as a Guest | CellPay", description: "Pay your Metro PCS bill online as a guest. Enter the Metro by T-Mobile phone number, pick a plan, pay with debit or credit card. Service fee shown before you pay." }, // METRO-LPX-1019
      "go/simple-mobile.html":     { title: "Pay Your Simple Mobile Bill Online | CellPay", description: "Pay your Simple Mobile bill online. Enter the phone number, pick a plan, pay. No login. Low service fee shown before you pay." },
      "go/boost/index.html":       { title: "Boost Mobile Guest Pay – Pay Your Phone Bill | CellPay", description: "Boost Mobile guest pay: pay your Boost Mobile phone bill with just your phone number, no login. Make a Boost payment with debit or credit card. Service fee shown before you pay." },
      "go/metro/index.html":       { title: "MetroPCS Bill Payment Online — Pay as a Guest | CellPay", description: "Pay your Metro PCS bill online as a guest. Enter the Metro by T-Mobile phone number, pick a plan, pay with debit or credit card. Service fee shown before you pay." }, // METRO-LPX-1019
      "go/simple-mobile/index.html": { title: "Pay Your Simple Mobile Bill Online | CellPay", description: "Pay your Simple Mobile bill online. Enter the phone number, pick a plan, pay. No login. Low service fee shown before you pay." },
      // GO-1b / GO-2 ES + Ultra + Cricket/ATT
      "es/go/metro.html": { title: "Pagar Metro PCS en línea como invitado | CellPay", description: "Pague su factura de Metro PCS en línea como invitado. Ingrese el número de Metro by T-Mobile, elija el plan y pague con tarjeta de débito o crédito. La tarifa de servicio se muestra antes de pagar." }, // METRO-LPX-1019
      "es/go/boost.html": { title: "Pague su factura de Boost como invitado | CellPay", description: "Pague su factura de Boost Mobile como invitado. Solo su número de teléfono, sin iniciar sesión. Tarjeta de débito o crédito. Cargo por servicio mostrado antes de pagar." },
      "es/go/cricket.html": { title: "Pagar Cricket en línea o por teléfono | CellPay", description: "Pagar Cricket en línea o por teléfono, en español. Sin cuenta. Escriba su número, elija su plan y pague con tarjeta." }, // CRICKET-BROAD-COPY-1020 // ES-PAGAR-CRICKET-1025
      "es/go/metro/index.html": { title: "Pagar Metro PCS en línea como invitado | CellPay", description: "Pague su factura de Metro PCS en línea como invitado. Ingrese el número de Metro by T-Mobile, elija el plan y pague con tarjeta de débito o crédito. La tarifa de servicio se muestra antes de pagar." }, // METRO-LPX-1019
      "es/go/boost/index.html": { title: "Pague su factura de Boost como invitado | CellPay", description: "Pague su factura de Boost Mobile como invitado. Solo su número de teléfono, sin iniciar sesión. Tarjeta de débito o crédito. Cargo por servicio mostrado antes de pagar." },
      "es/go/cricket/index.html": { title: "Pagar Cricket en línea o por teléfono | CellPay", description: "Pagar Cricket en línea o por teléfono, en español. Sin cuenta. Escriba su número, elija su plan y pague con tarjeta." }, // CRICKET-BROAD-COPY-1020 // ES-PAGAR-CRICKET-1025
      "go/ultra.html": { title: "Pay Your Ultra Mobile Bill Online | CellPay", description: "Pay your Ultra Mobile bill online. Enter the phone number, pick a plan, pay. No login. Low service fee shown before you pay." },
      "go/ultra/index.html": { title: "Pay Your Ultra Mobile Bill Online | CellPay", description: "Pay your Ultra Mobile bill online. Enter the phone number, pick a plan, pay. No login. Low service fee shown before you pay." },
      "go/cricket.html": { title: "Pay Your Cricket Bill as a Guest | CellPay", description: "Pay your Cricket Wireless bill as a guest. Enter the phone number, pick a plan, pay. Low service fee shown before you pay." },
      "go/att.html": { title: "AT&T Prepaid Pay My Bill – Pay Online, No Login | CellPay", description: "AT&T Prepaid pay my bill online: enter the phone number, pick the amount, pay. No login. Service fee shown before you pay." }, // TMO-ATT-LPX-1018 // SPEC-ATT-GO-LP-1030
      "go/cricket/index.html": { title: "Pay Your Cricket Bill as a Guest | CellPay", description: "Pay your Cricket Wireless bill as a guest. Enter the phone number, pick a plan, pay. Low service fee shown before you pay." },
      "go/att/index.html": { title: "AT&T Prepaid Pay My Bill – Pay Online, No Login | CellPay", description: "AT&T Prepaid pay my bill online: enter the phone number, pick the amount, pay. No login. Service fee shown before you pay." }, // TMO-ATT-LPX-1018 // SPEC-ATT-GO-LP-1030
      // GO-ES-ST Batch A
      "go/straight-talk.html": { title: "Pay Your Straight Talk Bill Online | CellPay", description: "Pay your Straight Talk bill online. Enter the phone number, pick a plan, pay. No login. Low service fee shown before you pay." },
      "go/straight-talk/index.html": { title: "Pay Your Straight Talk Bill Online | CellPay", description: "Pay your Straight Talk bill online. Enter the phone number, pick a plan, pay. No login. Low service fee shown before you pay." },
      "es/go/straight-talk.html": { title: "Pague Straight Talk en línea | CellPay", description: "Pague su Straight Talk en línea. Sin cuenta. Escriba el número, elija el plan y pague. Cargo por servicio bajo, mostrado antes de pagar." },
      "es/go/straight-talk/index.html": { title: "Pague Straight Talk en línea | CellPay", description: "Pague su Straight Talk en línea. Sin cuenta. Escriba el número, elija el plan y pague. Cargo por servicio bajo, mostrado antes de pagar." },
      // GO-ES-SM
      "es/go/simple-mobile.html": { title: "Pague Simple Mobile en línea | CellPay", description: "Pague su Simple Mobile en línea. Sin cuenta. Escriba el número, elija el plan y pague. Cargo por servicio bajo, mostrado antes de pagar." },
      "es/go/simple-mobile/index.html": { title: "Pague Simple Mobile en línea | CellPay", description: "Pague su Simple Mobile en línea. Sin cuenta. Escriba el número, elija el plan y pague. Cargo por servicio bajo, mostrado antes de pagar." },
      // GO-ES-ULTRA
      "es/go/ultra.html": { title: "Pague Ultra Mobile en línea | CellPay", description: "Pague su Ultra Mobile en línea. Sin cuenta. Escriba el número, elija el plan y pague. Cargo por servicio bajo, mostrado antes de pagar." },
      "es/go/ultra/index.html": { title: "Pague Ultra Mobile en línea | CellPay", description: "Pague su Ultra Mobile en línea. Sin cuenta. Escriba el número, elija el plan y pague. Cargo por servicio bajo, mostrado antes de pagar." },
      // GO-ES-LYCA
      "es/go/lyca.html": { title: "Pague Lyca Mobile en línea | CellPay", description: "Pague su Lyca Mobile en línea. Sin cuenta. Escriba el número, elija el plan y pague. Cargo por servicio bajo, mostrado antes de pagar." },
      "es/go/lyca/index.html": { title: "Pague Lyca Mobile en línea | CellPay", description: "Pague su Lyca Mobile en línea. Sin cuenta. Escriba el número, elija el plan y pague. Cargo por servicio bajo, mostrado antes de pagar." },
      // GO-ES-H2O
      "es/go/h2o.html": { title: "Pague H2O Wireless en línea | CellPay", description: "Pague su H2O Wireless en línea. Sin cuenta. Escriba el número, elija el plan y pague. Cargo por servicio bajo, mostrado antes de pagar." },
      "es/go/h2o/index.html": { title: "Pague H2O Wireless en línea | CellPay", description: "Pague su H2O Wireless en línea. Sin cuenta. Escriba el número, elija el plan y pague. Cargo por servicio bajo, mostrado antes de pagar." },
      // GO-ES-NET10
      "es/go/net10.html": { title: "Pague Net10 en línea | CellPay", description: "Pague su Net10 en línea. Sin cuenta. Escriba el número, elija el plan y pague. Cargo por servicio bajo, mostrado antes de pagar." },
      "es/go/net10/index.html": { title: "Pague Net10 en línea | CellPay", description: "Pague su Net10 en línea. Sin cuenta. Escriba el número, elija el plan y pague. Cargo por servicio bajo, mostrado antes de pagar." },
      // GO-ES-ATT
      "es/go/att.html": { title: "Pague AT&T Prepaid en línea | CellPay", description: "Pague su AT&T Prepago en línea. Sin cuenta. Escriba el número, elija el monto y pague. Cargo por servicio bajo, mostrado antes de pagar." }, // SPEC-GO-ES-RECARGA-1110
      "es/go/att/index.html": { title: "Pague AT&T Prepaid en línea | CellPay", description: "Pague su AT&T Prepago en línea. Sin cuenta. Escriba el número, elija el monto y pague. Cargo por servicio bajo, mostrado antes de pagar." }, // SPEC-GO-ES-RECARGA-1110
      "go/net10.html": { title: "Pay Your Net10 Bill Online | CellPay", description: "Pay your Net10 bill online. No login. Pay for anyone. Enter the phone number, pick a plan, pay. Low service fee shown before you pay." },
      "go/net10/index.html": { title: "Pay Your Net10 Bill Online | CellPay", description: "Pay your Net10 bill online. No login. Pay for anyone. Enter the phone number, pick a plan, pay. Low service fee shown before you pay." },
      "go/h2o.html": { title: "Pay Your H2O Wireless Bill Online | CellPay", description: "H2O payment online: pay your H2O Wireless bill with no login. Pay for anyone. Enter the phone number, pick a plan, pay. Low service fee shown before you pay." },
      "go/h2o/index.html": { title: "Pay Your H2O Wireless Bill Online | CellPay", description: "H2O payment online: pay your H2O Wireless bill with no login. Pay for anyone. Enter the phone number, pick a plan, pay. Low service fee shown before you pay." },
      "go/lyca.html": { title: "Pay Your Lyca Mobile Bill Online | CellPay", description: "Pay your Lyca Mobile bill online. No login. Pay for anyone. Enter the phone number, pick a plan, pay. Low service fee shown before you pay." },
      "go/lyca/index.html": { title: "Pay Your Lyca Mobile Bill Online | CellPay", description: "Pay your Lyca Mobile bill online. No login. Pay for anyone. Enter the phone number, pick a plan, pay. Low service fee shown before you pay." },
      "go/tmobile.html": { title: "Pay My T-Mobile Prepaid Bill as a Guest | CellPay", description: "Pay your T-Mobile bill as a guest with just the phone number. No sign-in, no account. Debit or credit card. Service fee shown before you pay." }, // TMO-ATT-LPX-1018 // LP-AVG-COPY-1021
      "go/tmobile/index.html": { title: "Pay My T-Mobile Prepaid Bill as a Guest | CellPay", description: "Pay your T-Mobile bill as a guest with just the phone number. No sign-in, no account. Debit or credit card. Service fee shown before you pay." }, // TMO-ATT-LPX-1018 // LP-AVG-COPY-1021
      "go/verizon.html": { title: "Pay Your Verizon Prepaid Bill Online | CellPay", description: "Pay your Verizon Prepaid bill online. Guest OK — enter the phone number, pick the amount, pay. Low service fee shown before you pay." }, // SPEC-GO-EN-REFILL-1110
      "go/verizon/index.html": { title: "Pay Your Verizon Prepaid Bill Online | CellPay", description: "Pay your Verizon Prepaid bill online. Guest OK — enter the phone number, pick the amount, pay. Low service fee shown before you pay." }, // SPEC-GO-EN-REFILL-1110
      // GO-LANDERS-1007 Batch A
      "es/go/tmobile.html": { title: "Pagar T-Mobile en línea: su factura como invitado | CellPay", description: "T-Mobile: pagar factura en línea como invitado. Solo el número de teléfono, sin iniciar sesión. Tarjeta de débito o crédito. Cargo por servicio mostrado antes de pagar." }, // TMO-ATT-LPX-1018
      "es/go/tmobile/index.html": { title: "Pagar T-Mobile en línea: su factura como invitado | CellPay", description: "T-Mobile: pagar factura en línea como invitado. Solo el número de teléfono, sin iniciar sesión. Tarjeta de débito o crédito. Cargo por servicio mostrado antes de pagar." }, // TMO-ATT-LPX-1018
      "es/go/verizon.html": { title: "Pague Verizon Prepaid en línea | CellPay", description: "Pague su Verizon Prepago en línea. Sin cuenta. Escriba el número, elija el monto y pague. Cargo por servicio bajo, mostrado antes de pagar." }, // SPEC-GO-ES-RECARGA-1110
      "es/go/verizon/index.html": { title: "Pague Verizon Prepaid en línea | CellPay", description: "Pague su Verizon Prepago en línea. Sin cuenta. Escriba el número, elija el monto y pague. Cargo por servicio bajo, mostrado antes de pagar." }, // SPEC-GO-ES-RECARGA-1110
      // GO-LANDERS-1007 Batch B
      "go/pageplus.html": { title: "Pay Your Page Plus Bill Online | CellPay", description: "Pay your Page Plus bill online. No login. Pay for anyone. Enter the phone number, pick a plan, pay. Low service fee shown before you pay." },
      "go/pageplus/index.html": { title: "Pay Your Page Plus Bill Online | CellPay", description: "Pay your Page Plus bill online. No login. Pay for anyone. Enter the phone number, pick a plan, pay. Low service fee shown before you pay." },
      "go/totalwireless.html": { title: "Pay Your Total Wireless Bill Online | CellPay", description: "Pay your Total Wireless bill online. No login. Pay for anyone. Enter the phone number, pick a plan, pay. Low service fee shown before you pay." },
      "go/totalwireless/index.html": { title: "Pay Your Total Wireless Bill Online | CellPay", description: "Pay your Total Wireless bill online. No login. Pay for anyone. Enter the phone number, pick a plan, pay. Low service fee shown before you pay." },
      "go/tracfone.html": { title: "Pay Your Tracfone Bill Online | CellPay", description: "Tracfone refill online: pay your Tracfone bill or add airtime. No login. Pay for anyone. Enter the phone number, pick a plan, pay. Low service fee shown before you pay." }, // SPEC-TRACFONE-LPX-1212
      "go/tracfone/index.html": { title: "Pay Your Tracfone Bill Online | CellPay", description: "Tracfone refill online: pay your Tracfone bill or add airtime. No login. Pay for anyone. Enter the phone number, pick a plan, pay. Low service fee shown before you pay." }, // SPEC-TRACFONE-LPX-1212
      "es/go/pageplus.html": { title: "Pague Page Plus en línea | CellPay", description: "Pague su Page Plus en línea. Sin cuenta. Escriba el número, elija el plan y pague. Cargo por servicio bajo, mostrado antes de pagar." },
      "es/go/pageplus/index.html": { title: "Pague Page Plus en línea | CellPay", description: "Pague su Page Plus en línea. Sin cuenta. Escriba el número, elija el plan y pague. Cargo por servicio bajo, mostrado antes de pagar." },
      "es/go/totalwireless.html": { title: "Pague Total Wireless en línea | CellPay", description: "Pague su Total Wireless en línea. Sin cuenta. Escriba el número, elija el plan y pague. Cargo por servicio bajo, mostrado antes de pagar." },
      "es/go/totalwireless/index.html": { title: "Pague Total Wireless en línea | CellPay", description: "Pague su Total Wireless en línea. Sin cuenta. Escriba el número, elija el plan y pague. Cargo por servicio bajo, mostrado antes de pagar." },
      "es/go/tracfone.html": { title: "Pague Tracfone en línea | CellPay", description: "Pague su Tracfone en línea. Sin cuenta. Escriba el número, elija el plan y pague. Cargo por servicio bajo, mostrado antes de pagar." },
      "es/go/tracfone/index.html": { title: "Pague Tracfone en línea | CellPay", description: "Pague su Tracfone en línea. Sin cuenta. Escriba el número, elija el plan y pague. Cargo por servicio bajo, mostrado antes de pagar." },
    };
    const ES_TITLE_PREFIX: Record<string, string> = {};
    // Carriers removed from the site (Oct 2026). Their old URLs keep a noindex shell.
    const REMOVED_CARRIER_SHELLS = new Set([
      "red-pocket-mobile.html", "es/red-pocket-mobile.html",
      "movistar.html", "es/movistar.html",
      "movistar-flexi.html", "es/movistar-flexi.html",
      "us-cellular.html", "es/us-cellular.html",
      "xbox/index.html", "es/xbox/index.html",
      "red-pocket/index.html", "es/red-pocket/index.html",
      "red-pocket-mobile/index.html", "es/red-pocket-mobile/index.html",
      "movistar/index.html", "es/movistar/index.html",
      "movistar-flexi/index.html", "es/movistar-flexi/index.html",
    ]);
    // Old alias .html URLs (App.tsx redirects them; query string and hash kept). Static shell only so the host does not 404.
    const ALIAS_REDIRECT_SHELLS = new Set([
      "verizon.html", "es/verizon.html",
      "tmobile.html", "es/tmobile.html",
      "bmobile.html", "es/bmobile.html",
      "about-us.html", "contact-us.html",
      "faq.html", "how-to-use.html",
      "privacy-policy.html", "terms-and-conditions.html",
      "sms-terms.html", // SMS-34332-1020
      "returns-policy.html", "returns-and-refunds-policy.html",
      "es/returns-and-refunds-policy.html", "es/privacy-policy.html",
      "es/terms-and-conditions.html", "es/returns-policy.html",
    ]);
    // GO-1 dedicated ad landers: always noindex,follow (ads only; not for organic).
    const GO_SHELLS = new Set([
      "go/boost.html", "go/metro.html", "go/simple-mobile.html",
      "go/boost/index.html", "go/metro/index.html", "go/simple-mobile/index.html",
      // GO-1b
      "es/go/metro.html", "es/go/boost.html", "es/go/cricket.html",
      "es/go/metro/index.html", "es/go/boost/index.html", "es/go/cricket/index.html",
      "go/ultra.html", "go/ultra/index.html",
      // GO-2
      "go/cricket.html", "go/att.html",
      "go/cricket/index.html", "go/att/index.html",
      // GO-ES-ST Batch A
      "go/straight-talk.html", "go/straight-talk/index.html",
      "es/go/straight-talk.html", "es/go/straight-talk/index.html",
      // GO-ES-SM
      "es/go/simple-mobile.html", "es/go/simple-mobile/index.html",
      // GO-ES-ULTRA
      "es/go/ultra.html", "es/go/ultra/index.html",
      // GO-ES-LYCA
      "es/go/lyca.html", "es/go/lyca/index.html",
      // GO-ES-H2O
      "es/go/h2o.html", "es/go/h2o/index.html",
      // GO-ES-NET10
      "es/go/net10.html", "es/go/net10/index.html",
      // GO-ES-ATT
      "es/go/att.html", "es/go/att/index.html",
      // GO-EN-MISSING
      "go/net10.html", "go/net10/index.html",
      "go/h2o.html", "go/h2o/index.html",
      "go/lyca.html", "go/lyca/index.html",
      "go/tmobile.html", "go/tmobile/index.html",
      "go/verizon.html", "go/verizon/index.html",
      // GO-LANDERS-1007 Batch A
      "es/go/tmobile.html", "es/go/tmobile/index.html",
      "es/go/verizon.html", "es/go/verizon/index.html",
      // GO-LANDERS-1007 Batch B
      "go/pageplus.html", "go/pageplus/index.html",
      "go/totalwireless.html", "go/totalwireless/index.html",
      "go/tracfone.html", "go/tracfone/index.html",
      "es/go/pageplus.html", "es/go/pageplus/index.html",
      "es/go/totalwireless.html", "es/go/totalwireless/index.html",
      "es/go/tracfone.html", "es/go/tracfone/index.html",
    ]);
    // REFILL-NOINDEX-P3-1105: shared-build shells stay index,follow in raw HTML for www; sync script flips to noindex,follow only on refill host.
    const REFILL_NOINDEX_SHELLS = new Set<string>([ // REFILL-NOINDEX-P3-1105
      "metropcs.html", "metro-pcs.html", "straight-talk.html", "topup-crc.html", "total-wireless.html", "total-wireless/index.html", // REFILL-NOINDEX-P3-1105
      "tmobile-flexi.html", "topup-at.html", "s1.html", "boost.html", "h2o.html", "pageplus.html", // REFILL-NOINDEX-P3-1105
      "metropcs/index.html", "boost/index.html", "s1/index.html", "h2o/index.html", "pageplus/index.html", "straight-talk/index.html", "topup-crc/index.html", "topup-at/index.html", "tmobile-flexi/index.html", // REFILL-NOINDEX-P3-1105
      "es/metropcs.html", "es/metro-pcs.html", "es/straight-talk.html", "es/topup-crc.html", "es/total-wireless.html", "es/total-wireless/index.html", // REFILL-NOINDEX-P3-1105
      "es/tmobile-flexi.html", "es/topup-at.html", "es/s1.html", "es/boost.html", "es/h2o.html", "es/pageplus.html", // REFILL-NOINDEX-P3-1105
      "es/metropcs/index.html", "es/boost/index.html", "es/s1/index.html", "es/h2o/index.html", "es/pageplus/index.html", "es/straight-talk/index.html", "es/topup-crc/index.html", "es/topup-at/index.html", "es/tmobile-flexi/index.html", // REFILL-NOINDEX-P3-1105
    ]); // REFILL-NOINDEX-P3-1105
    const isRefillNoindexShell = (route: string) => // REFILL-NOINDEX-P3-1105
      REFILL_NOINDEX_SHELLS.has(route) || /^(es\/como-pagar|how-to-pay)\//.test(route); // REFILL-NOINDEX-P3-1105
    const refillNoindexScript = // REFILL-NOINDEX-P3-1105
      `<script data-refill-noindex-p3-1105="1">(function(){try{var h=(location.hostname||"").toLowerCase();` + // REFILL-NOINDEX-P3-1105
      `if(h==="www.cellpay.us"||h==="cellpay.us")return;` + // REFILL-NOINDEX-P3-1105
      `if(!(h==="refill.cellpay.us"||h.slice(-12)===".lovable.app"||h.indexOf("lovableproject.com")>=0||h.slice(-12)===".lovable.dev"))return;` + // REFILL-NOINDEX-P3-1105
      `var m=document.querySelector('meta[name="robots"]');var c=(m&&m.getAttribute("content")||"").toLowerCase();` + // REFILL-NOINDEX-P3-1105
      `if(c.indexOf("noindex")>=0&&c.indexOf("nofollow")>=0)return;` + // REFILL-NOINDEX-P3-1105
      `if(!m){m=document.createElement("meta");m.setAttribute("name","robots");document.head.appendChild(m);}` + // REFILL-NOINDEX-P3-1105
      `m.setAttribute("content","noindex,follow");}catch(e){}})();</script>`; // REFILL-NOINDEX-P3-1105
    // GO-LANDERS-1007: /go shells that stay noindex,follow but still carry the www self-canonical + EN/ES hreflang pair in the raw HTML
    // (same canonical seo.ts sets at runtime). Both sides of each pair must be listed.
    const GO_LINKED = new Set<string>([
      "go/att.html", "go/att/index.html", "es/go/att.html", "es/go/att/index.html", // TMO-ATT-LPX-1018
      "go/tmobile.html", "go/tmobile/index.html",
      "es/go/tmobile.html", "es/go/tmobile/index.html",
      "go/verizon.html", "go/verizon/index.html",
      "es/go/verizon.html", "es/go/verizon/index.html",
      // GO-LANDERS-1007 Batch B
      "go/pageplus.html", "go/pageplus/index.html",
      "go/totalwireless.html", "go/totalwireless/index.html",
      "go/tracfone.html", "go/tracfone/index.html",
      "es/go/pageplus.html", "es/go/pageplus/index.html",
      "es/go/totalwireless.html", "es/go/totalwireless/index.html",
      "es/go/tracfone.html", "es/go/tracfone/index.html",
    ]);
    // GO-COPY-1008: /go fee wording (same as goFeeCopy in GoLander.tsx). Route descriptions keep the old text in source.
    const goFeeCopy = (s: string): string =>
      s
        .replace("Low service fee shown before you pay", "Service fee shown before you pay")
        .replace("Cargo por servicio bajo, mostrado antes de pagar", "Cargo por servicio mostrado antes de pagar");
    // METRO-FEECOPY-1019: approved fee wording on Metro shells (EN + ES) and Spanish Boost shells. Keep in sync with src/lib/feeCopy1019.ts.
    const FEE1019_ROUTES = new Set([
      "metropcs.html", "metro-pcs.html", "guest-metro-pcs.html", "guest-metropcs.html",
      "go/metro.html", "go/metro/index.html", "es/go/metro.html", "es/go/metro/index.html",
      "es/metropcs.html", "es/metro-pcs.html", "metropcs-espanol.html",
      "es/boost.html", "boost-espanol.html", "es/go/boost.html", "es/go/boost/index.html",
    ]);
    const fee1019 = (route: string, html: string): string =>
      !FEE1019_ROUTES.has(route) ? html : html
        .split("Low service fee shown before you pay").join("Service fee shown before you pay")
        .split("Cargo por servicio bajo, mostrado antes de pagar").join("La tarifa de servicio se muestra antes de pagar")
        .split("Cargo por servicio mostrado antes de pagar").join("La tarifa de servicio se muestra antes de pagar");
    // SEO-ES-META-1007: one carrier-named Spanish description for Spanish carrier pages.
    // SEO-ES-META: keep in sync with src/pages/DynamicCarrier.tsx (lang === "es" applySeoHead).
    const esCarrierDesc = (name: string) =>
      `Pague su factura de ${name} en línea. Sin cuenta y sin iniciar sesión. Puede pagar por otra persona. Verá el cargo por servicio antes de pagar.`;
    // SEO-ES-META-1007: raw title/description = the text these pages set at runtime (StraightTalk.tsx / Verizon.tsx, lang es).
    const ES_RUNTIME_META: Record<string, { title: string; description: string }> = {
      "es/s1.html": SIMPLE_META.es, // SIMPLE-SPEC-1-1009
      "es/straight-talk.html": {
        title: "Pagar Factura Straight Talk en Línea sin Cuenta | CellPay", // BILLPAY-STRAIGHTTALK-1025
        description: "Pague su factura de Straight Talk en línea solo con el número de teléfono. Sin cuenta y sin iniciar sesión. Verá el cargo por servicio antes de pagar.", // BILLPAY-STRAIGHTTALK-1025
      },
      "es/verizon-wireless-flexi.html": {
        title: "Recarga Verizon Prepago en Línea | CellPay",
        description: "Recarga tu teléfono Verizon Prepago en línea con CellPay. Recarga segura enviada directamente a tu número Verizon. Puede tardar hasta 30 min en reflejarse.",
      },
    };
    // AEO-PAGES-1007: route -> how-to-pay page (title/description/lang from src/content/howToPay.ts)
    const HTP_BY_ROUTE = new Map(HOW_TO_PAY_PAGES.map((p) => [p.path.slice(1) + "/index.html", p] as const));
    const HUB_BY_ROUTE: Record<string, (typeof HUB_PAGES)["es"]> = { "es/paga-tu-factura/index.html": HUB_PAGES.es, "pay-your-phone-bill/index.html": HUB_PAGES.en }; // ES-FIRST-1014
    const SW_BY_ROUTE = new Map(SW_PAGES.map((p) => [p.path.slice(1) + "/index.html", p] as const)); // SWITCHER-1014
    const buildMeta = (route: string): Meta => {
      const htp = HTP_BY_ROUTE.get(route);
      if (htp) return { title: htp.title, description: htp.description, lang: htp.lang };
      const hubM = HUB_BY_ROUTE[route]; // ES-FIRST-1014
      if (hubM) return { title: hubM.title, description: hubM.description, lang: hubM.lang };
      const swM = SW_BY_ROUTE.get(route); // SWITCHER-1014
      if (swM) return { title: swM.title, description: swM.description, lang: swM.lang };
      // Legacy per-amount redirect shells: noindex,follow
      if (/^\d+-.+-prepaid-refill\.html$/.test(route)) {
        return {
          title: "Prepaid Refill | CellPay",
          description: "Recharge your prepaid phone online with CellPay.",
          noindex: true,
          lang: "en",
        };
      }
      // Espanol legacy aliases: noindex,follow (they redirect to /es/*)
      if (route.endsWith("-espanol.html")) {
        return {
          title: "Recarga de Teléfono Prepago | CellPay",
          description: "Recarga tu teléfono prepago en línea con CellPay.",
          noindex: true,
          lang: "es",
        };
      }
      // GSC-401-403-1012: private page shells (checkout, order status, account): noindex,nofollow, no canonical/hreflang
      const privM = /^(es\/)?(checkout|order-confirmation|payment-callback|orders|profile|admin|account|login|auth)\/index\.html$/.exec(route);
      if (privM && !route.startsWith("admin/")) {
        const es = !!privM[1];
        const kind = privM[2];
        const title = kind === "checkout"
          ? (es ? "Pago seguro | CellPay" : "Secure Checkout | CellPay")
          : ["order-confirmation", "payment-callback", "orders"].includes(kind)
          ? (es ? "Estado del pedido | CellPay" : "Order Status | CellPay")
          : (es ? "Cuenta | CellPay" : "Account | CellPay");
        return { title, description: es ? "Página privada de CellPay." : "Private CellPay page.", noindex: true, nofollow: true, lang: es ? "es" : "en" };
      }
      // Admin shells: noindex,nofollow (GSC-401-403-1012)
      if (route.startsWith("admin/")) {
        return {
          title: "Admin | CellPay",
          description: "CellPay administration.",
          noindex: true,
          nofollow: true,
          lang: "en",
        };
      }
      // GO-1 dedicated ad landers: noindex,follow (titles from CARRIER_META)
      if (GO_SHELLS.has(route)) {
        const lpxMeta = goLpxForRoute(route); // LPX-1010: new title where the H1 changed
        const meta0 = CARRIER_META[route];
        const meta = (meta0 && lpxMeta?.title ? { ...meta0, title: lpxMeta.title } : meta0) || {
          title: "Pay Your Bill Online | CellPay",
          description: "No login. Pay for yourself or someone else. Service fee shown before you pay.",
        };
        const isEs = route.startsWith("es/");
        return { ...meta, description: goFeeCopy(meta.description), noindex: true, lang: isEs ? "es" : "en" };
      }
      // Removed carriers (Red Pocket, Movistar, Xbox, US Cellular): generic noindex,follow shell;
      // the React route sends visitors to the home page.
      if (REMOVED_CARRIER_SHELLS.has(route)) {
        const isEs = route.startsWith("es/");
        return {
          title: "CellPay — Mobile Recharge & Prepaid Phone Refills Online",
          description: isEs
            ? "Recargas de teléfonos prepago para más de 15 operadores de EE. UU. con CellPay."
            : "Mobile recharge and prepaid refills for 15+ US carriers with CellPay.",
          noindex: true,
          lang: isEs ? "es" : "en",
        };
      }
      // SEO-SHELL-1: clean sitemap paths (indexable). Titles/descriptions match applySeoHead at runtime.
      // Not in ALIAS_REDIRECT_SHELLS (those .html twins stay noindex redirects).
      const SITE_PAGE_META: Record<string, { title: string; description: string }> = {
        "es/index.html": {
          title: "Recargas Móviles y Pagos Prepagados en Línea | CellPay",
          description: "Recargas prepagadas para más de 15 operadores de EE. UU.: AT&T, T-Mobile, Metro, Cricket, Verizon, Boost y más. Sin iniciar sesión. Cargo por servicio bajo, mostrado antes de pagar.",
        },
        "verizon/index.html": {
          title: "Pay Verizon Prepaid Bill Online – No Login | CellPay", // BILLPAY-VERIZON-PREPAID-1027
          description: "Pay your Verizon Prepaid bill online with just the phone number. No My Verizon login or account needed. Pay for yourself or someone else.", // BILLPAY-VERIZON-PREPAID-1027
        },
        "es/verizon/index.html": {
          title: "Pagar Factura Verizon Prepaid en Línea sin Cuenta | CellPay", // BILLPAY-VERIZON-PREPAID-1027
          description: esCarrierDesc("Verizon Wireless Prepaid"),
        },
        "total-wireless/index.html": {
          title: "Total Wireless Pay Bill Online: No Login, Guest Pay | CellPay", // COPY-1024 // ORGANIC-TW-PAYBILL-FAQ-1027
          description: "Pay your Total Wireless bill online in minutes. No login needed — enter the phone number, pick your plan and pay with any card or wallet.", // COPY-1024
        },
        "es/total-wireless/index.html": {
          title: "Recarga de Total Wireless en Línea — Pague su Factura | CellPay",
          description: esCarrierDesc("Total Wireless"),
        },
        "att-firstnet/index.html": {
          title: "AT&T Prepaid Refill Online | CellPay",
          description: "Refill your AT&T Prepaid phone online with CellPay. Secure online top-up from $5 to $150, sent directly to your number.",
        },
        "es/att-firstnet/index.html": {
          title: "Recarga AT&T Prepago en Línea | CellPay",
          description: "Recarga tu teléfono AT&T Prepaid en línea con CellPay. Recarga en línea segura desde $5 hasta $150, enviada directamente a tu número.",
        },
        "about-us/index.html": {
          title: "About CellPay — Online Prepaid Wireless Refills",
          description: "Learn about CellPay, an independent online prepaid refill service supporting 15+ US wireless carriers with online top-ups, secure checkout, and a low service fee shown before you pay.",
        },
        "contact-us/index.html": {
          title: "Contact CellPay Support — Help With Your Prepaid Refill",
          description: "Need help with a CellPay refill? Email support@getcellpay.com. Business hours, response times, and tips for resolving common refill issues.",
        },
        "faq/index.html": {
          title: "Prepaid Refill FAQ — CellPay Help & Answers",
          description: "Answers to the most common questions about CellPay prepaid refills: supported carriers, payment methods, delivery time, refunds, and account help.",
        },
        "how-to-use/index.html": {
          title: "How to Refill a Prepaid Phone Online — CellPay Guide",
          description: "Step-by-step guide to recharging a US prepaid phone with CellPay: pick a carrier, enter the number, choose a plan, pay securely, and get your top-up.",
        },
        // TOP4-T3-1009
        "es/how-to-use/index.html": {
          title: HOW_TO_USE.es.title,
          description: HOW_TO_USE.es.description,
        },
        "privacy-policy/index.html": {
          title: "Privacy Policy — CellPay",
          description: "How CellPay collects, uses, and protects customer information when you purchase a prepaid mobile refill: data we collect, how we share it, and your choices.",
        },
        "sms-terms/index.html": { title: SMS_TERMS.title, description: SMS_TERMS.description }, // SMS-34332-1020
        "accessibility/index.html": { title: A11Y_PAGES.en.title, description: A11Y_PAGES.en.description }, // A11Y-WCAG-1201 B4
        "es/accesibilidad/index.html": { title: A11Y_PAGES.es.title, description: A11Y_PAGES.es.description }, // A11Y-WCAG-1201 B4
        // PRIVACY-1007: same title/description PrivacyPolicy.tsx sets at runtime (src/content/privacyPolicy.ts)
        "es/privacy-policy/index.html": {
          title: PRIVACY_PAGES.es.title,
          description: PRIVACY_PAGES.es.description,
        },
        "terms-and-conditions/index.html": {
          title: "Terms & Conditions — CellPay",
          description: "The terms governing your use of CellPay: services, pricing, payment, refill delivery, refund rules, account responsibilities, and limitations of liability.",
        },
        "returns-policy/index.html": {
          title: "Returns & Refunds Policy — CellPay",
          description: "CellPay's returns policy: completed refill payments are final and can't be refunded. How to contact support about a duplicate charge or a missing refill.",
        },
      };
      if (SITE_PAGE_META[route]) {
        const isEs = route === "es/index.html" || route.startsWith("es/");
        return { ...SITE_PAGE_META[route], lang: isEs ? "es" : "en" };
      }
      // Old alias .html URLs: noindex,follow shell; the React route redirects (query string and hash kept).
      if (ALIAS_REDIRECT_SHELLS.has(route)) {
        const isEs = route.startsWith("es/");
        return {
          title: "CellPay — Mobile Recharge & Prepaid Phone Refills Online",
          description: isEs
            ? "Recargas de teléfonos prepago para más de 15 operadores de EE. UU. con CellPay."
            : "Mobile recharge and prepaid refills for 15+ US carriers with CellPay.",
          noindex: true,
          lang: isEs ? "es" : "en",
        };
      }
      // DMCA page (real page, English only): indexable, canonical = the English URL (same as applySeoHead in DMCA.tsx).
      if (route === "digital-millennium-copyright-act-dmca-compliance.html" || route === "es/digital-millennium-copyright-act-dmca-compliance.html") {
        return {
          title: "DMCA Compliance — CellPay",
          description: "Digital Millennium Copyright Act (DMCA) compliance policy for CellPay, including how to submit a notice of alleged copyright infringement.",
          lang: "en",
          canonical: "/digital-millennium-copyright-act-dmca-compliance.html",
        };
      }
      // Spanish carrier mirror
      if (route.startsWith("es/")) {
        const base = route.slice(3);
        const meta = CARRIER_META[base];
        if (meta) {
          // GSC-DUP-1007: Spanish title (same text DynamicCarrier sets at runtime for lang="es").
          const esLook = CARRIER_LOOK[base.replace(/\.html$/, "")];
          const esBill = billPageByPath("/" + route); // SEO-CONTENT-1014
          const esFixed = esBill?.title ? { title: esBill.title, description: esBill.description } : ES_RUNTIME_META[route]; // SEO-ES-META-1007
          return {
            title: esFixed
              ? esFixed.title
              : esLook
              ? `Recarga de ${esLook.name} en Línea — Pague su Factura | CellPay`
              : meta.title.replace(" | CellPay", " — Español | CellPay"),
            description: esFixed ? esFixed.description : esLook ? esCarrierDesc(esLook.name) : "Recarga en línea. Planes de 30 días, pago seguro. Cargo por servicio bajo, mostrado antes de pagar.",
            lang: "es",
            esPath: "/" + route,
            enPath: "/" + base,
          };
        }
      }
      // English carrier
      const meta = CARRIER_META[route];
      if (meta) {
        return {
          ...meta,
          lang: "en",
          enPath: "/" + route,
          esPath: "/es/" + route,
        };
      }
      // Path-style aliases (pageplus/); H2O aliases use their canonical target shell. // H2O-WIRELESS-CANONICAL-1105
      if (route === "pageplus-addon/index.html") {
        // SPA-SHELLS-1011
        return {
          title: "Page Plus Add-On Balance — Pay Online | CellPay",
          description: "Add an add-on balance to your Page Plus line online with CellPay. No login needed. Service fee shown before you pay.",
          lang: "en",
        };
      }
      if (route === "pageplus/index.html") {
        return { ...CARRIER_META["pageplus.html"], lang: "en" };
      }
      return {
        title: "Mobile Recharge & Prepaid Refills Online | CellPay",
        description: "Recharge any US prepaid carrier online with CellPay.",
        lang: "en",
      };
    };

    const escAttr = (s: string) =>
      s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

    // SPEED-1006b: /go/* and /es/go/* shells carry a static copy of GoLander's first screen (header, colored
    // headline bar, loading block) with the same classes, so the headline paints before the app code runs.
    // main.tsx lets the browser paint it, then React replaces #root with the same markup, so nothing moves.
    // Keep in sync with GoLander.tsx (header / headline bar / loading block) and the /go routes in App.tsx.
    // GO-LANDERS-1007: logo is optional; without it the header shows the carrier name in its color (same as GoLander with no logo prop).
    const GO_LOOK: Record<string, { name: string; color: string; logo?: string }> = {
      boost: { name: "Boost Mobile", color: "hsl(27,100%,50%)", logo: "boost-logo.png" },
      metro: { name: "Metro PCS", color: "hsl(270,60%,32%)", logo: "metro-logo.svg" },
      "simple-mobile": { name: "Simple Mobile", color: "hsl(101,67%,44%)", logo: "simple-mobile-logo.png" },
      cricket: { name: "Cricket Wireless", color: "hsl(82,60%,42%)", logo: "cricket-logo.webp" },
      att: { name: "AT&T Prepaid", color: "hsl(196,100%,44%)", logo: "att-prepaid-logo.webp" },
      ultra: { name: "Ultra Mobile", color: "hsl(270,50%,40%)", logo: "ultra-mobile-logo.png" },
      "straight-talk": { name: "Straight Talk", color: "hsl(72,74%,44%)", logo: "straight-talk-logo.svg" },
      lyca: { name: "Lyca Mobile", color: "hsl(220,50%,22%)", logo: "lyca-logo.webp" },
      h2o: { name: "H2O Wireless", color: "hsl(195,85%,50%)", logo: "h2o-logo.png" },
      net10: { name: "Net10 Wireless", color: "hsl(195,100%,50%)", logo: "net10-logo.png" },
      tmobile: { name: "T-Mobile", color: "hsl(330,100%,45%)", logo: "tmobile-logo.svg" },
      verizon: { name: "Verizon Wireless Prepaid", color: "hsl(0,100%,45%)", logo: "verizon-logo.png" },
      // GO-LANDERS-1007 Batch B (key = /go path segment)
      pageplus: { name: "Page Plus", color: "hsl(0,70%,50%)", logo: "pageplus-logo.png" },
      totalwireless: { name: "Total Wireless", color: "hsl(200,70%,40%)" },
      tracfone: { name: "Tracfone", color: "hsl(230,70%,30%)", logo: "tracfone-logo.svg" },
    };
    const distAssets: string[] = (() => {
      try {
        return fs.readdirSync(path.join(outDir, "assets"));
      } catch {
        return [];
      }
    })();
    // Same URL the app gets for the image import: the hashed file in dist/assets, or the same data: URI
    // Vite inlines for small files (under 4 KB), so the browser reuses the image when React mounts.
    const goAssetUrl = (file: string): string | null => {
      const dot = file.lastIndexOf(".");
      const base = file.slice(0, dot);
      const ext = file.slice(dot + 1);
      const hit = distAssets.find(
        (f) =>
          f.startsWith(base + "-") &&
          f.endsWith("." + ext) &&
          /^[A-Za-z0-9_-]{8}$/.test(f.slice(base.length + 1, f.length - ext.length - 1)),
      );
      if (hit) return `/assets/${hit}`;
      const src = path.resolve(__dirname, "src/assets", file);
      if (!fs.existsSync(src)) return null;
      const buf = fs.readFileSync(src);
      if (buf.length >= 4096) return null;
      if (ext === "svg") {
        const s = buf.toString();
        if (s.includes("<text") || s.includes("<foreignObject") || /"[^"']*'[^"]*"|'[^'"]*"[^']*'/.test(s)) {
          return `data:image/svg+xml;base64,${buf.toString("base64")}`;
        }
        return (
          "data:image/svg+xml," +
          s
            .trim()
            .replace(/>\s+</g, "><")
            .replace(/"/g, "'")
            .replace(/%/g, "%25")
            .replace(/#/g, "%23")
            .replace(/</g, "%3c")
            .replace(/>/g, "%3e")
            .replace(/\s+/g, "%20")
        );
      }
      const mime: Record<string, string> = { png: "image/png", webp: "image/webp", jpg: "image/jpeg", jpeg: "image/jpeg" };
      return mime[ext] ? `data:${mime[ext]};base64,${buf.toString("base64")}` : null;
    };
    // GO-COPY-1008: wallet marks (keep byte-identical with GO_PAY_MARKS in GoLander.tsx).
    const GO_PAY_MARKS =
      '<svg width="16" height="16" viewBox="0 0 20 20" role="img" aria-label="Cash App"><rect width="20" height="20" rx="4" fill="#00D632"/><text x="10" y="14.5" text-anchor="middle" font-family="Arial,sans-serif" font-weight="900" font-size="13" fill="#fff">$</text></svg>' +
      (PAYPAL_SHOWN ? '<svg width="46" height="16" viewBox="0 0 46 16" role="img" aria-label="PayPal"><text x="0" y="12.5" font-family="Arial,sans-serif" font-weight="900" font-size="13" font-style="italic" fill="#003087">Pay</text><text x="23" y="12.5" font-family="Arial,sans-serif" font-weight="900" font-size="13" font-style="italic" fill="#009cde">Pal</text></svg>' : "") + // PAYCOPY-1008: PayPal mark only while PayPal is offered
      '<svg width="38" height="16" viewBox="0 0 48 20" role="img" aria-label="Apple Pay"><rect width="48" height="20" rx="4" fill="#000"/><path d="M11.4 7.1c-.4.5-1 .9-1.6.8-.1-.6.2-1.3.6-1.7.4-.5 1.1-.8 1.6-.9.1.7-.2 1.3-.6 1.8zm.6.9c-.9-.1-1.6.5-2 .5s-1-.5-1.7-.5c-.9 0-1.7.5-2.1 1.3-.9 1.6-.2 4 .7 5.3.4.6.9 1.3 1.6 1.3.6 0 .9-.4 1.7-.4s1 .4 1.7.4c.7 0 1.2-.6 1.6-1.3.5-.7.7-1.4.7-1.5-.1 0-1.4-.5-1.4-2.1 0-1.3 1.1-1.9 1.1-2-.6-.9-1.5-1-1.9-1z" fill="#fff"/><text x="18" y="14" font-family="Arial,sans-serif" font-weight="700" font-size="10" fill="#fff">Pay</text></svg>' +
      '<svg width="32" height="16" viewBox="0 0 40 20" role="img" aria-label="Google Pay"><rect x=".5" y=".5" width="39" height="19" rx="4" fill="#fff" stroke="#dadce0"/><text x="5" y="14" font-family="Arial,sans-serif" font-weight="700" font-size="11" fill="#4285F4">G</text><text x="16" y="14" font-family="Arial,sans-serif" font-weight="700" font-size="10" fill="#5f6368">Pay</text></svg>' +
      '<svg width="45" height="16" viewBox="0 0 56 20" role="img" aria-label="Klarna"><rect width="56" height="20" rx="4" fill="#FFA8CD"/><text x="28" y="14" text-anchor="middle" font-family="Arial,sans-serif" font-weight="900" font-size="10" fill="#0A0A0A">Klarna.</text></svg>';
    // SPEED-WWW-1008: Cricket /go landers (amount range, no plan grid) ship the loaded first screen too: steps line, phone + amount
    // fields (read-only until the app takes over), pay bar (disabled) and the FAQ questions (closed). Same classes/copy as the
    // loading state in GoLander.tsx (skeletonRange), so nothing moves when the app mounts and the FAQ is not a late LCP. Keep in sync.
    const GO_CRICKET_FAQ_Q: Record<"en" | "es", string[]> = {
      en: [
        "Can I pay my Cricket bill without signing in?", "Can I pay for someone else's Cricket line?",
        "Do I just need the Cricket phone number?", "Do I need to call Cricket to pay?", "How can I pay?",
        "How long does a Cricket payment take?", "What if the payment fails?", "How do I get help?",
      ],
      es: [
        "¿Puedo pagar mi factura de Cricket sin cuenta?", "¿Puedo pagar la línea de Cricket de otra persona?",
        "¿Solo necesito el número de teléfono de Cricket?", "¿Tengo que llamar a Cricket para pagar?", "¿Cómo puedo pagar?",
        "¿Cuánto tarda el pago de Cricket?", "¿Qué pasa si el pago falla?", "¿Cómo pido ayuda?",
      ],
    };
    const goCricketScreen = (isEs: boolean, color: string): string => {
      const s = isEs
        ? { steps: "3 pasos: número → monto → pagar", phone: "Ingrese su número de teléfono de Cricket Wireless", amount: "Seleccione el monto",
            ph: "Ingrese un monto entre 5 - 250", help: "Ingrese el monto que desea pagar", pay: "PAGAR AHORA", faq: "Preguntas frecuentes" }
        : { steps: "3 steps: number → amount → pay", phone: "Enter Your Cricket Wireless Phone Number", amount: "Select Amount",
            ph: "Enter an amount between 5 - 250", help: "Enter the amount you want to pay", pay: "PAY NOW", faq: "Common questions" };
      const inputCls = "w-full h-10 sm:h-12 pl-10 sm:pl-11 pr-4 rounded-lg border border-input bg-background text-sm sm:text-base text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:border-transparent text-center";
      const faqItems = GO_CRICKET_FAQ_Q[isEs ? "es" : "en"]
        .map(
          (q) =>
            `<div data-state="closed" data-orientation="vertical" class="border-b"><h3 data-orientation="vertical" data-state="closed" class="flex">` +
            `<button type="button" aria-expanded="false" data-state="closed" data-orientation="vertical" class="flex flex-1 items-center justify-between py-4 transition-all hover:underline [&[data-state=open]>svg]:rotate-180 text-left font-bold text-foreground" style="color:${a11yText(color, "#f5f5f5")}">` + // A11Y-WCAG-1201-D4
            `${escAttr(q)}<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-chevron-down h-4 w-4 shrink-0 transition-transform duration-200"><path d="m6 9 6 6 6-6"></path></svg></button></h3></div>`
        )
        .join("");
      return (
        `<div class="w-full max-w-[280px] sm:max-w-[420px] mx-auto px-4 pt-3 pb-1 sm:pt-4" aria-busy="true">` +
        `<div class="bg-card rounded-xl shadow-lg border border-border p-3 sm:p-5 text-center">` +
        `<p class="text-[11px] sm:text-xs text-muted-foreground mb-3">${s.steps}</p>` +
        `<p class="text-foreground" style="font-size:14px;line-height:1.3;margin:0 0 6px">${escAttr(goIndepLine("topup-crc", isEs))}</p>` + // SPEC-DISCLOSURE-1201
        `<label class="block text-xs sm:text-sm font-bold text-foreground mb-1.5 sm:mb-2">${s.phone}</label>` +
        `<div class="relative mb-3"><svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-phone absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 sm:h-5 sm:w-5 text-muted-foreground"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"></path></svg>` +
        `<input type="tel" readonly tabindex="-1" placeholder="(XXX) XXX-XXXX" aria-label="${s.phone}" class="${inputCls}" value=""></div>` +
        `<label class="block text-xs sm:text-sm font-bold text-foreground mb-1.5 sm:mb-2">${s.amount}</label>` +
        `<div class="relative mb-1"><svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-dollar-sign absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 sm:h-5 sm:w-5 text-muted-foreground"><line x1="12" x2="12" y1="2" y2="22"></line><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"></path></svg>` +
        `<input type="text" inputmode="numeric" readonly tabindex="-1" placeholder="${s.ph}" aria-label="${s.amount}" class="${inputCls}" value=""></div>` +
        `<p class="text-[10px] sm:text-xs text-muted-foreground mt-2">${s.help}</p>` +
        `</div></div>` +
        `<div class="max-w-[420px] mx-auto px-4 pb-24 sm:pb-8"><div class="flex justify-center">` + // STICKY-CONSENT-CLEAR-1118: in-page Pay also on mobile
        `<button type="button" disabled class="h-[48px] px-14 rounded-lg hover:opacity-90 disabled:opacity-60 disabled:cursor-not-allowed text-primary-foreground font-bold text-lg transition-colors active:scale-[0.97] inline-flex items-center justify-center gap-2" style="${d4Fill(color)}">${s.pay}</button></div></div>` + // A11Y-WCAG-1201-D4
        `<div data-help-dock-slot="" class="sm:hidden fixed bottom-0 inset-x-0 z-40 bg-card border-t border-border shadow-[0_-4px_12px_rgba(0,0,0,0.08)] pl-3 pr-[72px] py-2 flex items-center gap-2" style="padding-bottom:calc(env(safe-area-inset-bottom, 0px) + 0.5rem);visibility:hidden;opacity:0;pointer-events:none">` + // STICKY-CONSENT-CLEAR-1118: shell bar (Pay disabled) hidden
        `<div class="flex-1 text-left leading-tight"><p class="text-[10px] text-muted-foreground">Total</p><p class="text-base font-extrabold text-foreground">$—</p></div>` +
        `<button type="button" disabled class="flex-[2] h-[46px] rounded-lg hover:opacity-90 disabled:opacity-60 disabled:cursor-not-allowed text-primary-foreground font-bold text-sm transition-colors active:scale-[0.97] inline-flex items-center justify-center gap-2" style="${d4Fill(color)}">${s.pay}</button></div>` + // A11Y-WCAG-1201-D4
        `<section class="max-w-3xl mx-auto px-4 sm:px-6 py-6 sm:py-8">` +
        `<h2 class="text-xl sm:text-2xl font-extrabold text-foreground mb-4 text-left">${s.faq}</h2>` +
        `<div class="w-full" data-orientation="vertical">${faqItems}</div></section>`
      );
    };

    const GO_PHONE_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-phone absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 sm:h-5 sm:w-5 text-muted-foreground"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"></path></svg>`; // GO-LANDER-LCP-1124: hoisted from goAttEnScreen (byte-identical), shared with goLcpCardScreen
    // ATT-LP-QS-1114: EN /go/att static first screen — phone + amount above Auto Pay (same classes as GoLander attQsLayout) so hydration does not shift the form.
    const goAttEnScreen = (color: string): string => {
      const phone = "Enter Your AT&T Phone Number";
      const amount = "Select Amount";
      const ph = "Enter an amount between 15 - 100";
      const help = "Or select a plan below"; // GO-ATT-FIRSTSCREEN-1126
      const steps = "3 steps: number → amount → pay";
      const inputCls = "w-full h-10 sm:h-12 pl-10 sm:pl-11 pr-4 rounded-lg border border-input bg-background text-sm sm:text-base text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:border-transparent text-center";
      const dollarSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-dollar-sign absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 sm:h-5 sm:w-5 text-muted-foreground"><line x1="12" x2="12" y1="2" y2="22"></line><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"></path></svg>`;
      return (
        `<div class="w-full max-w-[280px] sm:max-w-[420px] mx-auto px-4 pt-3 pb-1 sm:pt-4">` +
        `<div class="bg-card rounded-xl shadow-lg border border-border p-3 sm:p-5 text-center">` +
        `<p class="text-[11px] sm:text-xs text-muted-foreground mb-3">${steps}</p>` +
        `<p class="text-foreground" style="font-size:14px;line-height:1.3;margin:0 0 6px">${escAttr(goIndepLine("topup-at", false))}</p>` + // SPEC-DISCLOSURE-1201
        `<label for="go-phone-input" class="block text-xs sm:text-sm font-bold text-foreground mb-1.5 sm:mb-2">${phone}</label>` +
        `<div class="relative mb-3">${GO_PHONE_SVG}` +
        `<input id="go-phone-input" name="phone" type="tel" readonly tabindex="-1" placeholder="(XXX) XXX-XXXX" aria-label="${phone}" class="${inputCls}" value=""></div>` +
        `<label for="go-amount-input" class="block text-xs sm:text-sm font-bold text-foreground mb-1.5 sm:mb-2">${amount}</label>` +
        `<div class="relative mb-1">${dollarSvg}` +
        `<input id="go-amount-input" name="amount" type="text" inputmode="numeric" readonly tabindex="-1" placeholder="${ph}" aria-label="${amount}" class="${inputCls}" value=""></div>` +
        `<p class="text-[10px] sm:text-xs text-muted-foreground mt-2">${help}</p>` +
        `</div></div>`
      );
    };
    // GO-LANDER-LCP-1124 Part A: static copy of GoLander's first (loading) card — phone + SMS disclosure — so the disclosure paints at FCP.
    // EN only. ES is HELD (Parvez). Markup MUSTs: SPEC-GO-LANDER-LCP-1124-PARTA §3 (no checkbox, inert label, readonly phone, no form/button).
    const GO_LCP_SHELL_EN_SLUGS = ["tracfone", "net10", "lyca"]; // Part A only. Do NOT add slugs or ES without a new SPEC.
    const GO_SMS_SPAN_EN = `Yes, text me payment reminders and Text-to-Pay messages from CellPay at this number. Msg frequency varies. Msg &amp; data rates may apply. Reply HELP for help, STOP to cancel. Consent is not a condition of purchase. See our <a href="/sms-terms" target="_blank" rel="noopener" class="underline">SMS Terms</a> and <a href="/privacy-policy" target="_blank" rel="noopener" class="underline">Privacy Policy</a>.`;
    const GO_SMS_SHA_EN = "853a26a13cf27841273b83fd4ef35e1da3974876ca9df68368f3dd2433eccf53";
    const GO_LCP_SHELL_ES_SLUGS = ["tracfone", "straight-talk", "net10", "lyca"]; // GO-LANDER-LCP-1124 Part B (Parvez, Nov 23 5:40 PM CT) + GO-ES-NET10-LCP-1124 (net10; Parvez words required). Quick revert: remove "net10" (or set to []). Do NOT add other slugs without a new SPEC.
    const GO_SMS_SPAN_ES = `Sí, envíenme recordatorios de pago y mensajes de Text-to-Pay de CellPay a este número. La frecuencia de mensajes varía. Pueden aplicar tarifas de mensajes y datos. Responda HELP para ayuda, STOP para cancelar. El consentimiento no es una condición de compra. Vea nuestros <a href="/sms-terms" target="_blank" rel="noopener" class="underline">Términos de SMS</a> y <a href="/es/privacy-policy" target="_blank" rel="noopener" class="underline">Política de Privacidad</a>.`;
    const GO_SMS_SHA_ES = "61e3d0588df9444156d5631e6845ab6778fad6fb6b7dbbc49653faa78ab1764a";
    // GO-LANDER-LCP-1124: the shell disclosure MUST equal GoLander's rendered disclosure (src/pages/GoLander.tsx, SMS-34332-PHONE-1106 line).
    let goSmsGuard: boolean | null = null;
    const goSmsSpanMatchesSource = (): boolean => {
      if (goSmsGuard !== null) return goSmsGuard;
      const fail = (why: string) => { console.warn("[GO-LANDER-LCP-1124] guard FAIL (" + why + "): spinner shell kept for /go/tracfone + /go/net10"); return (goSmsGuard = false); };
      try {
        const src = fs.readFileSync(path.resolve(__dirname, "src/pages/GoLander.tsx"), "utf8");
        const hits = src.split("\n").filter((l) => l.includes('{lang === "es" ? <>') && l.includes("Text-to-Pay"));
        if (hits.length !== 1) return fail("expected 1 consent line, found " + hits.length);
        if (!src.includes('<span className="text-xs text-muted-foreground leading-snug">')) return fail("span classes changed");
        if (!src.includes('<input type="checkbox" data-testid="sms-optin" checked={smsOptIn}')) return fail("checkbox markup changed");
        const m = hits[0].match(/\{lang === "es" \? <>([\s\S]*?)<\/> : <>([\s\S]*?)<\/>\}/);
        if (!m) return fail("consent JSX shape changed");
        const en = m[2].split(" onClick={(e) => e.stopPropagation()}").join("").split(' className="').join(' class="');
        if (/[{}]/.test(en)) return fail("unexpected JSX expression in EN text");
        if (en !== GO_SMS_SPAN_EN) return fail("EN text differs from GoLander");
        if (createHash("sha256").update(GO_SMS_SPAN_EN, "utf8").digest("hex") !== GO_SMS_SHA_EN) return fail("EN sha differs from 853a26a1");
        return (goSmsGuard = true);
      } catch (e) { return fail("read error " + String(e)); }
    };
    // GO-LANDER-LCP-1124 Part B: same guard for the ES card — ES consent (GoLander.tsx), ES steps line (GoLander.tsx) and ES phone label template (src/lib/i18n.ts).
    let goSmsGuardEs: boolean | null = null;
    const goSmsSpanEsMatchesSource = (): boolean => {
      if (goSmsGuardEs !== null) return goSmsGuardEs;
      const fail = (why: string) => { console.warn("[GO-LANDER-LCP-1124] ES guard FAIL (" + why + "): spinner shell kept for /es/go/tracfone + /es/go/straight-talk + /es/go/net10"); return (goSmsGuardEs = false); };
      try {
        const src = fs.readFileSync(path.resolve(__dirname, "src/pages/GoLander.tsx"), "utf8");
        const i18n = fs.readFileSync(path.resolve(__dirname, "src/lib/i18n.ts"), "utf8");
        const hits = src.split("\n").filter((l) => l.includes('{lang === "es" ? <>') && l.includes("Text-to-Pay"));
        if (hits.length !== 1) return fail("expected 1 consent line, found " + hits.length);
        if (!src.includes('<span className="text-xs text-muted-foreground leading-snug">')) return fail("span classes changed");
        if (!src.includes('<input type="checkbox" data-testid="sms-optin" checked={smsOptIn}')) return fail("checkbox markup changed");
        if (!src.includes('const stepsLine = isEs ? "3 pasos: número → monto → pagar" : "3 steps: number → amount → pay";')) return fail("steps line changed");
        if (!i18n.includes("enterPhoneLabel: (c) => `Ingrese su número de teléfono de ${c}`,")) return fail("ES phone label changed");
        const m = hits[0].match(/\{lang === "es" \? <>([\s\S]*?)<\/> : <>([\s\S]*?)<\/>\}/);
        if (!m) return fail("consent JSX shape changed");
        const es = m[1].split(" onClick={(e) => e.stopPropagation()}").join("").split(' className="').join(' class="');
        if (/[{}]/.test(es)) return fail("unexpected JSX expression in ES text");
        if (es !== GO_SMS_SPAN_ES) return fail("ES text differs from GoLander");
        if (createHash("sha256").update(GO_SMS_SPAN_ES, "utf8").digest("hex") !== GO_SMS_SHA_ES) return fail("ES sha differs from 61e3d058");
        return (goSmsGuardEs = true);
      } catch (e) { return fail("read error " + String(e)); }
    };
    // GO-SIMPLE-MOBILE-PHONE-SHELL-1206: EN /go/simple-mobile shell prints GoLander's metroFirstScreen phone block (label + readonly input) so it paints at FCP. Shell only; copy strings are the ones GoLander/App.tsx already render.
    const GO_SM_PHONE_LABEL_EN = "Enter Your Simple Mobile Phone Number";
    const GO_SM_PHONE_INPUT_CLS = "w-full h-10 sm:h-12 pl-10 sm:pl-11 pr-4 rounded-lg border border-input bg-background text-sm sm:text-base text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:border-transparent text-center";
    let goSmPhoneGuard: boolean | null = null;
    const goSmPhoneShellMatchesSource = (): boolean => {
      if (goSmPhoneGuard !== null) return goSmPhoneGuard;
      const fail = (why: string) => { console.warn("[GO-SIMPLE-MOBILE-PHONE-SHELL-1206] guard FAIL (" + why + "): today's shell kept for /go/simple-mobile"); return (goSmPhoneGuard = false); };
      try {
        const src = fs.readFileSync(path.resolve(__dirname, "src/pages/GoLander.tsx"), "utf8");
        const app = fs.readFileSync(path.resolve(__dirname, "src/App.tsx"), "utf8");
        const i18n = fs.readFileSync(path.resolve(__dirname, "src/lib/i18n.ts"), "utf8");
        const need: Array<[string, string]> = [
          ["hero div", '<div className="max-w-[280px] sm:max-w-[420px] mx-auto mt-3 text-center">'],
          ["label", '<label htmlFor="go-phone-input" className="block text-xs sm:text-sm font-bold mb-1.5">'],
          ["phone icon", '<Phone className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 sm:h-5 sm:w-5 text-muted-foreground" />'],
          ["input classes", 'className="' + GO_SM_PHONE_INPUT_CLS + '" />'],
          ["tagline p", '<p className="text-xs sm:text-sm mt-1">{tagline}</p>'],
          ["sentence p", '<p className="text-xs sm:text-sm mt-1">{goCarrierSentence(carrierSlug, isEs ? "es" : "en", faqName)}</p>'],
        ];
        for (const [name, s] of need) { const n = src.split(s).length - 1; if (name === "phone icon" ? n < 1 : n !== 1) return fail("GoLander " + name + " changed"); }
        if (app.split('firstScreenPhoneLabel="' + GO_SM_PHONE_LABEL_EN + '"').length !== 3) return fail("App.tsx EN Simple Mobile label changed");
        if (i18n.split('phonePlaceholder: "(XXX) XXX-XXXX",').length !== 3) return fail("phone placeholder changed");
        return (goSmPhoneGuard = true);
      } catch (e) { return fail("read error " + String(e)); }
    };
    // GO-SIMPLE-MOBILE-PHONE-SHELL-1206 Rev 2 Part 2: EN /go/simple-mobile shell also prints GoLander's card (steps, hint, SMS consent, Pay-button box) so nothing larger paints at hydration. SMS checkbox -> blank aria-hidden span; Pay button -> blank span of the same box.
    const GO_SM_STEPS_EN = "3 steps: number → amount → pay";
    const GO_SM_HINT_EN = "Use the 10-digit number of an active Simple Mobile line.";
    let goSmCardGuard: boolean | null = null;
    const goSmCardMatchesSource = (): boolean => {
      if (goSmCardGuard !== null) return goSmCardGuard;
      const fail = (why: string) => { console.warn("[GO-SIMPLE-MOBILE-PHONE-SHELL-1206] Rev 2 card guard FAIL (" + why + "): today's shell kept for /go/simple-mobile"); return (goSmCardGuard = false); };
      try {
        const src = fs.readFileSync(path.resolve(__dirname, "src/pages/GoLander.tsx"), "utf8");
        const hero = fs.readFileSync(path.resolve(__dirname, "src/content/carrierHero.ts"), "utf8");
        const need: Array<[string, string, string, number]> = [
          ["GoLander", "steps line", 'const stepsLine = isEs ? "3 pasos: número → monto → pagar" : "' + GO_SM_STEPS_EN + '";', 1],
          ["GoLander", "card wrapper", '<div className="w-full max-w-[280px] sm:max-w-[420px] mx-auto px-4 pt-3 pb-1 sm:pt-4">', 1],
          ["GoLander", "card box", '<div className="bg-card rounded-xl shadow-lg border border-border p-3 sm:p-5 text-center">', 2],
          ["GoLander", "steps p", '<p className="text-[11px] sm:text-xs text-muted-foreground mb-3">', 2],
          ["GoLander", "hint p", '{lineNote && <p className="text-[10px] sm:text-xs text-muted-foreground mb-2 -mt-2">{lineNote}</p>}', 2],
          ["GoLander", "hint source", 'const lineNote = activeLineNote(carrierSlug, isEs ? "es" : "en");', 1],
          ["GoLander", "consent label", '<label className="flex items-start gap-2 mt-3 mb-3 text-left cursor-pointer" data-sms-optin="1020">', 1],
          ["GoLander", "SMS checkbox box", 'className="mt-0.5 h-4 w-4 shrink-0" />', 1],
          ["GoLander", "pay button box", 'className="mt-3 w-full h-10 sm:h-11 whitespace-normal font-bold text-sm sm:text-base"', 1],
          ["carrierHero", "Simple Mobile name", '  s1: { en: "Simple Mobile", es: "Simple Mobile" },', 1],
          ["carrierHero", "hint text", ': `Use the 10-digit number of an active ${c} line.`;', 1],
        ];
        for (const [file, name, s, want] of need) { const n = (file === "GoLander" ? src : hero).split(s).length - 1; if (n !== want) return fail(file + " " + name + " changed (" + n + ")"); }
        return (goSmCardGuard = true);
      } catch (e) { return fail("read error " + String(e)); }
    };
    const goSmCardHtml = (): string => `<div class="w-full max-w-[280px] sm:max-w-[420px] mx-auto px-4 pt-3 pb-1 sm:pt-4"><div class="bg-card rounded-xl shadow-lg border border-border p-3 sm:p-5 text-center"><p class="text-[11px] sm:text-xs text-muted-foreground mb-3">${GO_SM_STEPS_EN}</p><p class="text-[10px] sm:text-xs text-muted-foreground mb-2 -mt-2">${GO_SM_HINT_EN}</p><label class="flex items-start gap-2 mt-3 mb-3 text-left"><span aria-hidden="true" class="mt-0.5 h-4 w-4 shrink-0"></span><span class="text-xs text-muted-foreground leading-snug">${GO_SMS_SPAN_EN}</span></label><span aria-hidden="true" class="inline-flex mt-3 w-full h-10 sm:h-11"></span></div></div>`; // SPEC §2 Part 2 markup (= seo/daily-1208/ship-1r2/card-a.html)
    const goLcpCardScreen = (slug: string, isEs: boolean, look: { name: string; color: string }): string | null => {
      if (!(isEs ? GO_LCP_SHELL_ES_SLUGS : GO_LCP_SHELL_EN_SLUGS).includes(slug)) return null; // Part A EN + Part B ES slugs only
      if (!(isEs ? goSmsSpanEsMatchesSource() : goSmsSpanMatchesSource())) return null; // §4.4 guard: fall back to today's spinner shell
      const steps = isEs ? "3 pasos: número → monto → pagar" : "3 steps: number → amount → pay";
      const phone = isEs ? `Ingrese su número de teléfono de ${look.name}` : `Enter Your ${look.name} Phone Number`;
      const inputCls = "w-full h-10 sm:h-12 pl-10 sm:pl-11 pr-4 rounded-lg border border-input bg-background text-sm sm:text-base text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:border-transparent text-center";
      const loaderSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-loader-circle h-6 w-6 animate-spin text-muted-foreground"><path d="M21 12a9 9 0 1 1-6.219-8.56"></path></svg>`;
      return (
        `<div class="w-full max-w-[280px] sm:max-w-[420px] mx-auto px-4 pt-3 pb-1 sm:pt-4" aria-busy="true">` +
        `<div class="bg-card rounded-xl shadow-lg border border-border p-3 sm:p-5 text-center">` +
        `<p class="text-[11px] sm:text-xs text-muted-foreground mb-3">${steps}</p>` +
        `<p class="text-foreground" style="font-size:14px;line-height:1.3;margin:0 0 6px">${escAttr(goIndepLine(slug, isEs))}</p>` + // SPEC-DISCLOSURE-1201
        `<label for="go-phone-input" class="block text-xs sm:text-sm font-bold text-foreground mb-1.5 sm:mb-2">${escAttr(phone)}</label>` +
        `<div class="relative mb-3">${GO_PHONE_SVG}<input id="go-phone-input" name="phone" type="tel" readonly tabindex="-1" placeholder="(XXX) XXX-XXXX" aria-label="${escAttr(phone)}" class="${inputCls}" value="" style="--tw-ring-color: ${look.color};"></div>` +
        `<label class="flex items-start gap-2 mt-3 mb-3 text-left"><span aria-hidden="true" class="mt-0.5 h-4 w-4 shrink-0"></span>` +
        `<span class="text-xs text-muted-foreground leading-snug">${isEs ? GO_SMS_SPAN_ES : GO_SMS_SPAN_EN}</span></label>` +
        `<div class="flex justify-center py-4">${loaderSvg}</div>` +
        `</div></div>` +
        `<div class="flex justify-center items-start py-16 flex-1 min-h-screen" aria-busy="true"></div>`
      );
    };
    // SPEED-WWW-1008 (hoisted above goFirstScreen for CLS-FIX-1124): intrinsic logo sizes (width/height attributes, same numbers as LOGO_DIMS in DynamicCarrier.tsx), so the logo
    // box is reserved before the image arrives. CSS still sets the height; the width follows the image.
    const LOGO_DIMS: Record<string, [number, number]> = {
      "simple-mobile-logo.png": [479, 105], "cricket-logo.webp": [234, 52], "metro-logo.svg": [94, 41], "tmobile-logo.svg": [52, 52],
      "att-prepaid-logo.webp": [560, 120], "verizon-logo.png": [475, 106], "boost-logo.png": [225, 225], "h2o-logo.png": [241, 76], // ATT-LOGO-1023
      "lyca-logo.webp": [314, 123], "net10-logo.png": [140, 64], "pageplus-logo.png": [265, 73], "tracfone-logo.svg": [180, 84],
      "ultra-mobile-logo.png": [801, 501], "straight-talk-logo.svg": [117, 75],
    };
    const logoDims = (file?: string): string => {
      const d = file ? LOGO_DIMS[file] : undefined;
      return d ? ` width="${d[0]}" height="${d[1]}"` : "";
    };
    const goFirstScreen = (route: string): string | null => {
      const lpx = goLpxForRoute(route); // LPX-1010
      const content0 = GO_CONTENT[route];
      const content = content0 && lpx?.h1 ? { ...content0, h1: lpx.h1 } : content0;
      const slug = route.replace(/^es\//, "").replace(/^go\//, "").replace(/(\/index)?\.html$/, "");
      const look = GO_LOOK[slug];
      if (!content || !look) return null;
      const cellpayLogo = goAssetUrl("cellpay-logo.svg");
      if (!cellpayLogo) return null;
      const logo = look.logo ? goAssetUrl(look.logo) : null;
      const tagline = lpx?.subline
        ? escAttr(lpx.subline)
        : route.startsWith("es/") ? "Sin cuenta. Pague por usted o por otra persona." : "No login. Pay for yourself or someone else.";
      // SPEED-LANDER-LCP2: Autopay benefit in the static shell (same classes/copy as GoLander) so LCP can paint with H1.
      const isEs = route.startsWith("es/");
      const cs = goRouteInfo(route)?.slug ?? ""; // SPEC-DISCLOSURE-1201
      const goMfs = (slug === "metro" || slug === "simple-mobile") || (isEs && slug === "tmobile"); // SPEC-DISCLOSURE-1201: routes with metroFirstScreen in App.tsx
      const autoPayLine = goAutoPayLine(goRouteInfo(route)?.slug ?? "", isEs ? "es" : "en"); // LPX-1017
      const feeLine = isEs
        ? "Cargo por servicio mostrado antes de pagar"
        : "Service fee shown before you pay";
      // GO-COPY-1008: same as GoLander (Boost no-call line; "En español" link on English pages).
      const noCallLine =
        slug === "boost"
          ? isEs
            ? "Sin llamar. Pague Boost en línea en 3 pasos."
            : "No phone call needed. Pay Boost online in 3 steps."
          : null;
      const esHref = isEs ? null : "/es/" + route.replace(/\/index\.html$/, "");
      // PAYCOPY-1008: shared list (same as GoLander PAY_METHODS)
      const payMethods = payBrandsComma();
      const esApBelow = isEs && (slug === "att" || slug === "verizon" || slug === "ultra"); // GO-ES-VZ-ATT-LCP-1114-v2: same rule as GoLander esApBelow // GO-ES-ULTRA-LCP-1115: + ES Ultra
      const apBelow = esApBelow || (!isEs && slug === "h2o"); // GO-H2O-FOLD-1205: EN /go/h2o shell: Auto Pay card after the loader block (same placement as ES AT&T/Verizon/Ultra); layout only
      const smPs = !isEs && slug === "simple-mobile" && !noCallLine && goSmPhoneShellMatchesSource() && goSmsSpanMatchesSource() && goSmCardMatchesSource(); // GO-SIMPLE-MOBILE-PHONE-SHELL-1206 (Rev 2: hero phone block + card together, or neither)
      const smPhoneDiv = smPs ? `<div class="max-w-[280px] sm:max-w-[420px] mx-auto mt-3 text-center"><p class="" style="font-size:14px;line-height:1.3;margin:0 0 6px">${escAttr(goIndepLine(cs, isEs))}</p><label for="go-phone-input" class="block text-xs sm:text-sm font-bold mb-1.5">${GO_SM_PHONE_LABEL_EN}</label><div class="relative">${GO_PHONE_SVG}<input id="go-phone-input" name="phone" type="tel" readonly tabindex="-1" placeholder="(XXX) XXX-XXXX" aria-label="${GO_SM_PHONE_LABEL_EN}" class="${GO_SM_PHONE_INPUT_CLS}" value=""></div></div>` : ""; // GO-SIMPLE-MOBILE-PHONE-SHELL-1206: same markup/order as GoLander metroFirstScreen block (tagline, [indep+label+input], sentence, En español)
      const apCardHtml = // GO-ES-VZ-ATT-LCP-1114-v2: same Auto Pay card markup as before, now a const so it can be placed
        `<div class="w-full max-w-[280px] sm:max-w-[420px] mx-auto px-4 pt-2 pb-2">` +
        `<div class="bg-card rounded-xl border border-border px-3 py-3 sm:px-4 sm:py-3 text-left">` +
        `<label class="flex items-start gap-2">` +
        `<input type="checkbox" class="mt-0.5 h-4 w-4 rounded border-input" style="accent-color:${look.color}">` +
        `<span class="text-[11px] sm:text-xs text-foreground leading-relaxed">${autoPayLine}</span>` +
        `</label>` +
        `<p class="mt-2 text-[11px] sm:text-xs font-semibold text-foreground text-center">${feeLine}</p>` +
        `<div class="mt-2 flex flex-wrap items-center justify-center gap-1.5">${GO_PAY_MARKS}</div>` +
        `<p class="mt-1 text-[10px] sm:text-[11px] text-muted-foreground leading-snug text-center">${payMethods}</p>` +
        `</div></div>`;
      const carrier = logo
        ? `<img src="${escAttr(logo)}" alt="${slug === "metro" && !isEs ? "Metro by T-Mobile" : escAttr(look.name)} logo"${logoDims(look.logo) || ' width="94" height="28"'} class="h-[28px] sm:h-[36px] w-auto object-contain">`
        : `<span class="text-lg font-extrabold" style="color:${a11yText(look.color)}">${escAttr(look.name)}</span>`; // A11Y-WCAG-1201-D4
      return (
        `<div id="root" data-go-prerender="1">` +
        `<div class="min-h-screen bg-background font-sans antialiased flex flex-col">` +
        `<header class="sticky top-0 z-50 bg-card border-b-4 shadow-sm" style="border-color:${look.color}">` +
        `<div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">` +
        `<div class="flex justify-center h-14 sm:h-16 items-center gap-3">` +
        `<img src="${escAttr(cellpayLogo)}" alt="CellPay" width="110" height="28" class="h-7 sm:h-8 w-auto">` +
        `<span class="text-muted-foreground text-sm hidden sm:inline">·</span>` +
        carrier +
        `</div></div></header>` +
        `<section class="text-primary-foreground" style="${d4Fill(look.color)}">` + // A11Y-WCAG-1201-D4
        `<div class="max-w-7xl mx-auto px-5 py-3 sm:py-4 text-center">` +
        `<h1 class="text-lg sm:text-xl md:text-2xl font-extrabold leading-snug">${escAttr(content.h1)}</h1>` +
        ((!isEs && slug === "att" && !noCallLine) ? `<p class="text-xs sm:text-sm mt-1 font-semibold">AT&amp;T Prepaid pay bill or recharge for any plan here.</p>` : "") + // GO-ATT-PLAN-LINE-1119: EN /go/att shell only, same markup as GoLander // A11Y-WCAG-1201-D4
        (!isEs && slug === "boost" && noCallLine // GO-BOOST-LCP-1112: one static lead block, same as GoLander boostLead
          ? `<p class="text-xs sm:text-sm mt-1" style="padding-bottom:0.75rem">${tagline}<br>${goStaticSentence(route)}<br><span class="font-bold">${noCallLine}</span><br><a href="${escAttr(esHref as string)}" lang="es" hreflang="es" class="font-semibold underline underline-offset-2">En español</a></p>` // GO-BOOST-LCP-1112 // A11Y-WCAG-1201-D4
          : (!isEs && (slug === "att" || (slug === "simple-mobile" && !smPs) || slug === "metro" || slug === "tmobile" || slug === "verizon" || slug === "straight-talk" || slug === "h2o" || slug === "ultra" || slug === "cricket") && !noCallLine // GO-ATT-LCP-1111B // GO-SM-LCP-1112: same static lead block for EN /go/simple-mobile (shell only) // GO-METRO-LCP-1112: same, EN /go/metro (shell only) // GO-TMOBILE-LCP-1112 // GO-VERIZON-LCP-1112 // GO-ST-LCP-1112 // GO-H2O-LCP-1112 // GO-ULTRA-LCP-1113 // GO-CRICKET-LCP-1118
          ? `<p class="text-xs sm:text-sm mt-1" style="padding-bottom:0.5rem">${tagline}<br>${goStaticSentence(route)}<br><a href="${escAttr(esHref as string)}" lang="es" hreflang="es" class="font-semibold underline underline-offset-2">En español</a></p>` // GO-ATT-LCP-1111B // A11Y-WCAG-1201-D4
          : (isEs && (slug === "tmobile" || slug === "simple-mobile" || slug === "verizon" || slug === "att" || slug === "ultra" || slug === "metro" || slug === "h2o" || slug === "cricket") && !noCallLine // GO-ES-LCP-1113: one static lead block for ES T-Mobile / Simple Mobile (shell only, no language link) // GO-ES-VZ-ATT-LCP-1114: + ES Verizon / AT&T // GO-ES-ULTRA-LCP-1115: + ES Ultra // ES-GO-MERGED-LEAD-1117: + ES Metro / H2O // GO-CRICKET-LCP-1118
          ? `<p class="text-xs sm:text-sm mt-1" style="padding-bottom:0.25rem">${tagline}<br>${goStaticSentence(route)}</p>` // GO-ES-LCP-1113 // A11Y-WCAG-1201-D4
          : (isEs && slug === "boost" && noCallLine // GO-ES-BOOST-LCP-1113: one static lead block for ES Boost (shell only, no language link; bold no-call line kept as a span)
          ? `<p class="text-xs sm:text-sm mt-1" style="padding-bottom:0.25rem">${tagline}<br>${goStaticSentence(route)}<br><span class="font-bold">${noCallLine}</span></p>` // GO-ES-BOOST-LCP-1113 // A11Y-WCAG-1201-D4
          : ( // GO-ATT-LCP-1111B
          `<p class="text-xs sm:text-sm mt-1">${tagline}</p>` + smPhoneDiv + // A11Y-WCAG-1201-D4 // GO-SIMPLE-MOBILE-PHONE-SHELL-1206
          (goStaticSentence(route) ? `<p class="text-xs sm:text-sm mt-1">${goStaticSentence(route)}</p>` : "") + // A11Y-WCAG-1201-D4
          (noCallLine ? `<p class="text-xs sm:text-sm font-bold mt-1">${noCallLine}</p>` : "") +
          (esHref
            ? `<p class="text-xs sm:text-sm mt-1"><a href="${escAttr(esHref)}" lang="es" hreflang="es" class="font-semibold underline underline-offset-2">En español</a></p>`
            : "")))))) + // GO-BOOST-LCP-1112 // GO-ES-LCP-1113 // GO-ES-BOOST-LCP-1113
        (goMfs && !smPs ? `<div class="max-w-[280px] sm:max-w-[420px] mx-auto mt-3 text-center"><p class="" style="font-size:14px;line-height:1.3;margin:0 0 6px">${escAttr(goIndepLine(cs, isEs))}</p></div>` : "") + // SPEC-DISCLOSURE-1201: same spot/classes as GoLander metroFirstScreen
        `</div></section>` +
        ((!isEs && slug === "att") ? goAttEnScreen(look.color) : "") + // ATT-LP-QS-1114
        (apBelow ? "" : apCardHtml) + // GO-ES-VZ-ATT-LCP-1114-v2: ES AT&T / Verizon render the same card after the loader block
        (slug === "cricket"
          ? goCricketScreen(isEs, look.color)
          : (goLcpCardScreen(slug, isEs, look) ?? // GO-LANDER-LCP-1124
            ((goMfs || (!isEs && slug === "att") ? "" : `<div class="w-full max-w-[280px] sm:max-w-[420px] mx-auto px-4 pt-3 pb-1 sm:pt-4"><div class="bg-card rounded-xl shadow-lg border border-border p-3 sm:p-5 text-center"><p class="text-[11px] sm:text-xs text-muted-foreground mb-3">${isEs ? "3 pasos: número → monto → pagar" : "3 steps: number → amount → pay"}</p><p class="text-foreground" style="font-size:14px;line-height:1.3;margin:0 0 6px">${escAttr(goIndepLine(cs, isEs))}</p></div></div>`) + // SPEC-DISCLOSURE-1201: same spot/classes as GoLander's card
            (smPs ? goSmCardHtml() : "") + // GO-SIMPLE-MOBILE-PHONE-SHELL-1206 Rev 2 Part 2: card right before the loader div
            `<div class="flex justify-center items-start py-16 flex-1 min-h-screen">` +
            `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-loader-circle h-10 w-10 animate-spin text-muted-foreground"><path d="M21 12a9 9 0 1 1-6.219-8.56"></path></svg>` +
            `</div>`)) + (apBelow ? apCardHtml : "") + goStaticFaqHtml(route, a11yText(look.color, "#f5f5f5"))) + // GO-ES-VZ-ATT-LCP-1114-v2 // A11Y-WCAG-1201-D4
        `</div></div>`
      );
    };

    // LCP-ADS-1007: static first screen for DynamicCarrier pages (nav, colored headline bar, Auto Pay info card,
    // loading block) with the same classes/copy as DynamicCarrier.tsx, so LCP paints before the app code runs.
    // Uses data-go-prerender so main.tsx lets the browser paint it first. Keep in sync with DynamicCarrier.tsx.
    // Only routes in CARRIER_SHELLS get it; anything missing falls back to the old output (build never fails on it).
    const CARRIER_LOOK: Record<string, { name: string; color: string; logo?: string }> = {
      s1: { name: "Simple Mobile", color: "hsl(101,67%,44%)", logo: "simple-mobile-logo.png" },
      "topup-crc": { name: "Cricket Wireless", color: "hsl(82,60%,42%)", logo: "cricket-logo.webp" },
      metropcs: { name: "Metro PCS", color: "hsl(270,60%,32%)", logo: "metro-logo.svg" },
      "tmobile-flexi": { name: "T-Mobile", color: "hsl(330,100%,45%)", logo: "tmobile-logo.svg" },
      "topup-at": { name: "AT&T Prepaid", color: "hsl(196,100%,44%)", logo: "att-prepaid-logo.webp" },
      boost: { name: "Boost Mobile", color: "hsl(27,100%,50%)", logo: "boost-logo.png" },
      h2o: { name: "H2O Wireless", color: "hsl(195,85%,50%)", logo: "h2o-logo.png" },
      lyca: { name: "Lyca Mobile", color: "hsl(220,50%,22%)", logo: "lyca-logo.webp" },
      net10: { name: "Net10 Wireless", color: "hsl(195,100%,50%)", logo: "net10-logo.png" },
      pageplus: { name: "Page Plus", color: "hsl(0,70%,50%)", logo: "pageplus-logo.png" },
      tracfone: { name: "TracFone", color: "hsl(230,70%,30%)", logo: "tracfone-logo.svg" },
      "ultra-mobile": { name: "Ultra Mobile", color: "hsl(270,50%,40%)", logo: "ultra-mobile-logo.png" },
    };
    // SPEED-WWW-1008: first-screen-only looks for /verizon (DynamicCarrier) and /total-wireless (DynamicCarrier, no logo: name in its
    // color). Kept out of CARRIER_LOOK on purpose, so the Spanish titles/meta built from CARRIER_LOOK stay exactly as they are today.
    const SHELL_ONLY_LOOK: Record<string, { name: string; color: string; logo?: string }> = {
      verizon: { name: "Verizon Wireless Prepaid", color: "hsl(0,100%,45%)", logo: "verizon-logo.png" },
      "total-wireless": { name: "Total Wireless", color: "hsl(200,70%,40%)" },
    };
    const CARRIER_SHELLS = new Set<string>([
      // LCP-ADS-1007 batch 1
      "metropcs.html", "metro-pcs.html", "es/metropcs.html", "metropcs-espanol.html",
      "boost.html", "es/boost.html", "boost-espanol.html",
      // LCP-ADS-1007 batch 2 (es only where the app's carrier name equals CARRIER_LOOK name)
      "topup-crc.html", "es/topup-crc.html", "s1.html", "es/s1.html", "net10.html", "h2o.html", "es/h2o.html",
      "lyca.html", "es/lyca.html", "pageplus.html", "es/pageplus.html", "tracfone.html",
      "ultra-mobile.html", "es/ultra-mobile.html", "topup-at.html",
      // LCP-ADS-1007 batch 3 (es names via CARRIER_ES_NAME)
      "es/net10.html", "es/tracfone.html", "es/topup-at.html", "tmobile-flexi.html", "es/tmobile-flexi.html",
      // SPEED-WWW-1008 (es/verizon not included: the app swaps in the API name "Verizon Wireless Flexi" after load)
      "verizon/index.html", "total-wireless/index.html", "es/total-wireless/index.html", "total-wireless.html", "es/total-wireless.html",
      // TOP4-T1-1009: es/verizon now has a fixed H1 (carrierHero.ts), no longer the API name
      "es/verizon/index.html",
    ]);
    // Spanish carrier name the app shows when it differs from CARRIER_LOOK name (keeps the es H1 identical).
    const CARRIER_ES_NAME: Record<string, string> = {
      net10: "NET10", tracfone: "Tracfone", "topup-at": "AT&T", "tmobile-flexi": "T-Mobile Flexi",
    };
    // LCP-ADS-1007 batch 3: Verizon (Verizon.tsx) first screen = nav + red H1 bar; card area blank until React.
    const VERIZON_SHELLS = new Set<string>(["verizon-wireless-flexi.html", "es/verizon-wireless-flexi.html"]);
    // TOP4-T1-1009: H1 + subline + trust row from carrierHero.ts (same as Verizon.tsx), EN or ES.
    const verizonFirstScreen = (isEs = false): string | null => {
      const logo = goAssetUrl("verizon-logo.png");
      if (!logo) return null;
      const vzHero = top4Hero("verizon", isEs ? "es" : "en");
      if (!vzHero) return null;
      return (
        `<div id="root" data-go-prerender="1">` +
        `<div class="min-h-screen bg-background font-sans antialiased">` +
        `<nav class="sticky top-0 z-50 bg-card border-b-4 shadow-sm" style="border-color:rgb(230,0,0)">` +
        `<div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8"><div class="relative flex justify-center h-14 sm:h-20 items-center">` +
        `<img src="${escAttr(logo)}" alt="Verizon Prepaid logo"${logoDims("verizon-logo.png")} class="h-[32px] sm:h-[44px] w-auto object-contain">` +
        `</div></div></nav>` +
        `<section class="text-primary-foreground" style="${d4Fill("rgb(230,0,0)")}">` + // A11Y-WCAG-1201-D4
        `<div class="max-w-7xl mx-auto px-5 py-3 sm:px-6 lg:px-8 text-center">` +
        `<h1 class="text-xl md:text-2xl font-extrabold">${escAttr(vzHero.h1)}</h1>` +
        `<p class="text-sm mt-1">${escAttr(vzHero.sub)}</p>` + // A11Y-WCAG-1201-D4
        `</div></section>` +
        `<div class="max-w-[420px] mx-auto px-4 pt-3">` +
        `<p class="bg-card rounded-xl border border-border px-3 py-2.5 text-xs text-foreground leading-relaxed text-center">${verizonTrustLine(isEs ? "es" : "en")}</p>` +
        `</div>` +
        `<div class="min-h-screen"></div>` +
        `</div></div>`
      );
    };
    // SPEED-WWW-1008: Straight Talk (StraightTalk.tsx; /es shows the same English page) first screen = nav + H1 bar + phone box,
    // then a full-height blank until React renders (plans load into that space). Same classes/copy as StraightTalk.tsx; keep in sync.
    const STRAIGHT_TALK_SHELLS = new Set<string>(["straight-talk.html", "es/straight-talk.html"]);
    const stEsFaqHtml = (): string => { const bill = billPageByPath("/es/straight-talk.html"); if (!bill || !bill.faqs || !bill.faqs.length) return ""; return `<section class="max-w-3xl mx-auto px-4 sm:px-6 py-8 text-left" data-st-es-faq="1"><h2 class="text-xl font-extrabold text-foreground mb-4">${escAttr(bill.faqTitle)}</h2>` + bill.faqs.map(({ q, a }) => `<div class="mb-4"><h3 class="font-bold">${escAttr(q)}</h3><p class="text-sm text-muted-foreground mt-1">${escAttr(a)}</p></div>`).join("") + `</section>`; }; // ST-ES-FAQ-1213
    const straightTalkFirstScreen = (isEs: boolean): string | null => { // BILLPAY-ST-SHELL-H1-1025
      const logo = goAssetUrl("straight-talk-logo.svg");
      if (!logo) return null;
      const bc = "hsl(72,74%,44%)";
      return (
        `<div id="root" data-go-prerender="1">` +
        `<div class="min-h-screen bg-background font-sans antialiased">` +
        `<nav class="sticky top-0 z-50 bg-card border-b-4 shadow-sm" style="border-color:${bc}">` +
        `<div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8"><div class="relative flex justify-center h-14 sm:h-20 items-center">` +
        `<img src="${escAttr(logo)}" alt="Straight Talk"${logoDims("straight-talk-logo.svg")} class="h-[32px] sm:h-[44px] w-auto object-contain">` +
        `</div></div></nav>` +
        `<section class="text-foreground" style="background-color:${bc}">` +
        `<div class="max-w-7xl mx-auto px-5 py-3 sm:px-6 lg:px-8 text-center">` +
        `<h1 class="text-xl md:text-2xl font-extrabold">${isEs ? "Pague su Factura de Straight Talk en Línea" : ST_ORG_H1}</h1>` + // BILLPAY-ST-SHELL-H1-1025 BILLPAY-TITLES-P1-1105 // SELECTIVE-REFILL-P2-1105 // ST-ORGANIC-1119
        `</div></section>` +
        `<div class="max-w-[280px] sm:max-w-[420px] mx-auto px-4 pt-4 pb-4 sm:pt-6 sm:pb-6">` +
        `<div class="bg-card rounded-xl shadow-lg border border-border p-4 sm:p-6 text-center">` +
        `<label class="block text-xs sm:text-sm font-bold text-foreground mb-1.5 sm:mb-2">Enter Your Straight Talk Phone Number</label>` +
        `<div class="relative mb-1 sm:mb-2">` +
        `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-phone absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 sm:h-5 sm:w-5 text-muted-foreground"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"></path></svg>` +
        `<input type="tel" readonly tabindex="-1" placeholder="(XXX) XXX-XXXX" class="w-full h-10 sm:h-12 pl-10 sm:pl-11 pr-4 rounded-lg border border-input bg-background text-sm sm:text-base text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-[hsl(72,74%,44%)] focus:border-transparent text-center">` +
        `</div>` +
        `<p class="text-[10px] sm:text-xs text-muted-foreground">Enter the phone number you want to recharge</p>` +
        `</div></div>` +
        `<div class="min-h-screen"></div>` +
        (!isEs ? stOrgHtml() : stEsFaqHtml()) + // ST-ORGANIC-1119 // ST-ES-FAQ-1213
        `</div></div>`
      );
    };
    // ATT-FIRSTNET-SHELL-1127: /att-firstnet + /es/att-firstnet render src/pages/ATT.tsx (English on both routes), not DynamicCarrier,
    // so they were not in CARRIER_SHELLS and shipped an empty #root. Static copy of ATT.tsx's first screen (nav, H1 bar, phone + amount
    // card), inputs readonly until React mounts; the plan grid and the "Important" checkboxes stay React-only. Speed/structure only:
    // every visible string is copied from ATT.tsx and checked at build time; any mismatch returns null = today's exact output.
    const ATT_FIRSTNET_SHELLS = new Set<string>(["att-firstnet/index.html", "es/att-firstnet/index.html"]);
    const attFirstnetFirstScreen = (): string | null => {
      try {
        const src = fs.readFileSync(path.resolve(__dirname, "src/pages/ATT.tsx"), "utf-8");
        const back = fs.readFileSync(path.resolve(__dirname, "src/components/BackButton.tsx"), "utf-8");
        const must = [
          `const BRAND = "hsl(196,100%,44%)";`,
          `alt="AT&T Prepaid"`,
          `<h1 className="text-xl md:text-2xl font-extrabold">AT&amp;T Prepaid Bill Pay</h1>`,
          `mb-1.5 sm:mb-2">Enter Your AT&amp;T Phone Number</label>`,
          `mb-1.5 sm:mb-2">Select Amount</label>`,
          `placeholder="(XXX) XXX-XXXX"`,
          "placeholder={`$${rangeMin} - $${rangeMax}`}",
          `const rangeMin = resolved.rangeMin ?? 5;`,
          `const rangeMax = Math.min(resolved.rangeMax ?? 300, 150);`,
          `text-muted-foreground">Or select a plan below</p>`,
        ];
        // FRAUD-PREQA-1127 (a): the amount placeholder is emitted only if ATT.tsx's first-render literals match byte for byte, exactly once each.
        const miss = must.filter((m) => src.split(m).length !== 2);
        if (miss.length || !back.includes(`aria-label="Go back"`)) {
          console.warn("[ATT-FIRSTNET-SHELL-1127] ATT.tsx/BackButton.tsx changed, keeping empty #root:", miss.join(" | "));
          return null;
        }
        const logo = goAssetUrl("att-prepaid-logo.webp");
        if (!logo) return null;
        const B = "hsl(196,100%,44%)";
        const inp = "w-full h-10 sm:h-12 pl-10 sm:pl-11 pr-4 rounded-lg border border-input bg-background text-sm sm:text-base text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:border-transparent text-center";
        return (
          `<div id="root" data-go-prerender="1">` +
          `<div class="min-h-screen bg-background font-sans antialiased">` +
          `<nav class="sticky top-0 z-50 bg-card border-b-4 shadow-sm" style="border-color:${B}">` +
          `<div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8"><div class="relative flex justify-center h-14 sm:h-20 items-center">` +
          `<button type="button" tabindex="-1" class="absolute left-3 sm:left-6 top-1/2 -translate-y-1/2 p-1.5 sm:p-2 rounded-full hover:bg-muted transition-colors text-foreground" aria-label="Go back"><svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-arrow-left h-5 w-5 sm:h-6 sm:w-6"><path d="m12 19-7-7 7-7"></path><path d="M19 12H5"></path></svg></button>` +
          `<img src="${escAttr(logo)}" alt="AT&amp;T Prepaid"${logoDims("att-prepaid-logo.webp")} class="h-[32px] sm:h-[44px] w-auto object-contain">` +
          `</div></div></nav>` +
          `<section class="text-primary-foreground" style="${d4Fill(B)}">` + // A11Y-WCAG-1201-D4
          `<div class="max-w-7xl mx-auto px-5 py-3 sm:px-6 lg:px-8 text-center">` +
          `<h1 class="text-xl md:text-2xl font-extrabold">AT&amp;T Prepaid Bill Pay</h1>` +
          `</div></section>` +
          `<div class="max-w-[280px] sm:max-w-[420px] mx-auto px-4 pt-4 pb-4 sm:pt-6 sm:pb-6">` +
          `<div class="bg-card rounded-xl shadow-lg border border-border p-4 sm:p-6 text-center">` +
          `<label class="block text-xs sm:text-sm font-bold text-foreground mb-1.5 sm:mb-2">Enter Your AT&amp;T Phone Number</label>` +
          `<div class="relative mb-3">` +
          `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-phone absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 sm:h-5 sm:w-5 text-muted-foreground"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"></path></svg>` +
          `<input type="tel" readonly tabindex="-1" placeholder="(XXX) XXX-XXXX" class="${inp}" style="--tw-ring-color:${B}">` +
          `</div>` +
          `<label class="block text-xs sm:text-sm font-bold text-foreground mb-1.5 sm:mb-2">Select Amount</label>` +
          `<div class="relative mb-1">` +
          `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-dollar-sign absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 sm:h-5 sm:w-5 text-muted-foreground"><line x1="12" x2="12" y1="2" y2="22"></line><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"></path></svg>` +
          `<input type="text" inputmode="numeric" readonly tabindex="-1" placeholder="$5 - $150" class="${inp}" style="--tw-ring-color:${B}">` +
          `</div>` +
          `<p class="text-[10px] sm:text-xs text-muted-foreground">Or select a plan below</p>` +
          `</div></div>` +
          `<div class="min-h-screen"></div>` +
          `</div></div>`
        );
      } catch {
        return null;
      }
    };
    const NAV_ITEMS: Array<[string, string, string]> = [
      ["Domestic Payments", "/", ""],
      ["Bill Payments", "https://billpay.cellpay.us/billpayment", ` rel="noopener noreferrer"`],
      ["International Topups", "https://international.cellpay.us/international/", ` rel="noopener noreferrer"`],
      ["Accessories", "https://shop.cellpay.us/", ` rel="noopener noreferrer" target="_blank"`],
    ];
    const navMenu =
      `<div class="bg-[hsl(174,45%,12%)] text-white"><div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">` +
      `<ul class="flex items-center justify-center gap-1 sm:gap-2 overflow-x-auto whitespace-nowrap py-2 sm:py-3 text-sm sm:text-base font-medium scrollbar-none">` +
      NAV_ITEMS.map(
        ([label, href, extra]) =>
          `<li><a href="${href}"${extra} class="inline-block px-3 sm:px-4 py-1.5 rounded-md hover:bg-white/10 transition-colors">${label}</a></li>`,
      ).join("") +
      `</ul></div></div>`;
    const carrierFirstScreen = (route: string): string | null => {
      const isEs = route.startsWith("es/") || route.endsWith("-espanol.html");
      let slug = route.replace(/^es\//, "").replace(/-espanol\.html$/, ".html").replace(/\.html$/, "").replace(/\/index$/, "");
      if (slug === "metro-pcs") slug = "metropcs";
      const look = CARRIER_LOOK[slug] || SHELL_ONLY_LOOK[slug];
      if (!look) return null;
      // SPEED-WWW-1008: no logo (Total Wireless) = the carrier name in its color, same as DynamicCarrier without a logo prop.
      const logo = look.logo ? goAssetUrl(look.logo) : null;
      if (look.logo && !logo) return null;
      const esName = CARRIER_ES_NAME[slug] || look.name;
      // TOP4-T1-1009: T-Mobile / AT&T / Simple Mobile / Verizon use the shared searcher-words copy (same as DynamicCarrier.tsx).
      const top4 = top4Hero(slug, isEs ? "es" : "en");
      const bill = billPageByPath("/" + route.replace(/\/index\.html$/, "")); // SEO-CONTENT-1014
      const h1 = bill
        ? bill.h1
        : top4
        ? top4.h1
        : isEs
        ? `Soluciones Rápidas y Seguras para Recargas Prepagadas de ${esName}`
        : slug === "metropcs"
        ? "Metro PCS Pay Bill Online"
        : slug === "total-wireless" && !isEs // COPY-1024
        ? "Pay Your Total Wireless Bill Online" // COPY-1024
        : "Top Up Your Mobile Number—Online & Securely";
      const h2 = bill
        ? bill.sub
        : top4
        ? top4.sub
        : isEs
        ? `Transacciones Sencillas y Seguras para Usuarios Prepagados de ${esName}`
        : slug === "metropcs"
        ? "Pay your Metro by T-Mobile prepaid bill online. No login needed."
        : slug === "total-wireless" && !isEs // COPY-1024
        ? "Pay as a guest with just the phone number. No login needed." // COPY-1024
        : "No login needed. Enter your phone number, choose your plan, and you're recharged.";
      const info = isEs // SEO-CONTENT-1014: bill pages use pay wording in the first sentence
        ? (bill ? bill.autoPayInfoLead : "Opcional: Auto Pago para no olvidar su pago.") + " Lo puede activar al pagar. El Pago Automático está desactivado a menos que usted lo marque o llegue desde un enlace de Pago Automático. Cargo por servicio bajo, mostrado antes de pagar. " + weAcceptLine("es") // PAYCOPY-1008: shared payment list // PLAN-BLOCK-CLEANUP-1017
        : (bill ? bill.autoPayInfoLead : slug === "metropcs" ? "Optional: Auto Pay so you never miss a payment." /* GSC-MAULIK-1014 */ : "Optional: Auto Pay so you never miss a refill.") + " You can turn it on at checkout. Auto Pay stays off unless you tick it, or you came from an Auto Pay link. Low service fee shown before you pay. " + weAcceptLine("en");
      const metroEnGuide = !isEs && slug === "metropcs" && !bill; // GSC-MAULIK-1014: guide link in raw HTML
      return (
        `<div id="root" data-go-prerender="1">` +
        `<div class="min-h-screen bg-background font-sans antialiased">` +
        `<nav class="sticky top-0 z-50 bg-card border-b-4 shadow-sm" style="border-color:${look.color}">` +
        `<div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8"><div class="relative flex justify-center h-14 sm:h-20 items-center">` +
        (logo
          ? `<img src="${escAttr(logo)}" alt="${escAttr(look.name)}${bill || slug === "metropcs" /* GSC-MAULIK-1014 */ ? "" : " prepaid refill"} logo"${logoDims(look.logo)} class="h-[32px] sm:h-[44px] w-auto object-contain">`
          : `<span class="text-xl sm:text-2xl font-extrabold" style="color:${a11yText(look.color)}">${escAttr(look.name)}</span>`) + // A11Y-WCAG-1201-D4
        `</div></div>` +
        navMenu +
        `</nav>` +
        `<section class="text-primary-foreground" style="${d4Fill(look.color)}">` + // A11Y-WCAG-1201-D4
        `<div class="max-w-7xl mx-auto px-5 py-4 sm:py-5 sm:px-6 lg:px-8 text-center">` +
        `<h1 class="text-xl md:text-2xl font-extrabold">${escAttr(h1)}</h1>` +
        `<p class="text-sm mt-1">${escAttr(h2)}</p>` + // A11Y-WCAG-1201-D4
        (usCellularNote(slug, isEs ? "es" : "en") ? `<p class="text-xs mt-1">${escAttr(usCellularNote(slug, isEs ? "es" : "en") as string)}</p>` : "") + // BATCH3-1014 // A11Y-WCAG-1201-D4
        `</div></section>` +
        `<div class="max-w-[420px] mx-auto px-4 pt-3">` +
        `<p class="bg-card rounded-xl border border-border px-3 py-2.5 text-xs text-foreground leading-relaxed text-center">${info}</p>` +
        `</div>` +
        `<div class="flex justify-center py-16 min-h-screen">` +
        `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-loader-circle h-10 w-10 animate-spin text-muted-foreground"><path d="M21 12a9 9 0 1 1-6.219-8.56"></path></svg>` +
        `</div>` +
        // SIMPLE-SPEC-1-1009: Simple Mobile: answer, plan list, FAQ and links in the raw HTML, below the first screen.
        (slug === "s1" ? simpleStaticBlock(isEs ? "es" : "en") : "") +
        (bill ? billStaticBlock(bill) : "") + // SEO-CONTENT-1014
        (metroEnGuide ? `<p class="max-w-3xl mx-auto px-4 py-4 text-sm text-center"><a href="/how-to-pay/metro-pcs" class="underline">How to pay Metro by T-Mobile</a></p>` : "") + // GSC-MAULIK-1014
        `</div></div>`
      );
    };
    // GUEST-SM-LCP-1127: /guest-simple-mobile.html renders DynamicCarrier (same component + carrier as /s1.html) but its shell has an
    // empty #root (GUEST-CLS-1029), so nothing paints until React mounts. Reuse the /s1.html carrier shell with the guest H1/intro that
    // App.tsx passes as seoH1Override/seoIntroOverride, minus the s1-only answer block. Speed only: every visible string is already on the
    // hydrated page. Any mismatch returns null = today's exact output.
    const GUEST_SM_H1 = "Simple Mobile Guest Payment — No Login Needed";
    const GUEST_SM_INTRO = "Pay your Simple Mobile bill as a guest online. Enter your phone number, pick a 30-day plan, and check out securely. No login needed. Your payment is applied to your line after checkout.";
    const guestSimpleShell = (): string | null => {
      try {
        const app = fs.readFileSync(path.resolve(__dirname, "src/App.tsx"), "utf-8");
        if (!app.includes(`seoH1Override="${GUEST_SM_H1}"`) || !app.includes(`seoIntroOverride="${GUEST_SM_INTRO}"`)) {
          console.warn("[GUEST-SM-LCP-1127] App.tsx guest H1/intro changed, keeping empty #root");
          return null;
        }
        const base = carrierFirstScreen("s1.html");
        if (!base) return null;
        const H1_RE = /<h1 class="text-xl md:text-2xl font-extrabold">[^<]*<\/h1>/g;
        const SUB_RE = /<p class="text-sm mt-1">[^<]*<\/p>/g; // A11Y-WCAG-1201-D4
        const BLOCK_RE = /<section class="max-w-3xl mx-auto px-4 sm:px-6 py-8" data-simple-static="1">[\s\S]*?<\/section>/g;
        const n = (re: RegExp) => (base.match(re) || []).length;
        if (n(H1_RE) !== 1 || n(SUB_RE) !== 1 || n(BLOCK_RE) !== 1) {
          console.warn("[GUEST-SM-LCP-1127] s1 shell shape changed, keeping empty #root");
          return null;
        }
        return base
          .replace(H1_RE, () => `<h1 class="text-xl md:text-2xl font-extrabold">${escAttr(GUEST_SM_H1)}</h1>`)
          .replace(SUB_RE, () => `<p class="text-sm mt-1">${escAttr(GUEST_SM_INTRO)}</p>`) // A11Y-WCAG-1201-D4
          .replace(BLOCK_RE, "");
      } catch {
        return null;
      }
    };
    // LCP-ADS-1007: home page (/) first screen = Home.tsx nav + green headline bar; the rest is a full-height blank
    // until React renders (nothing visible moves). Written into dist/index.html with a guard script: any other path the
    // host serves index.html for (checkout, order confirmation, unknown paths) clears it before the first paint.
    const homeFirstScreen = (lang: "en" | "es" = "en"): string | null => {
      const es = lang === "es";
      const cellpayLogo = goAssetUrl("cellpay-logo.svg");
      if (!cellpayLogo) return null;
      return (
        `<div id="root" data-go-prerender="1">` +
        `<div class="min-h-screen bg-background font-sans antialiased flex flex-col">` +
        `<nav class="sticky top-0 z-50 bg-card border-b-4 border-cellpay-green shadow-sm">` +
        `<div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8"><div class="relative flex justify-center h-14 sm:h-20 items-center">` +
        `<div class="flex items-center"><img src="${escAttr(cellpayLogo)}" alt="CellPay" width="160" height="44" decoding="async" fetchpriority="high" class="h-8 sm:h-11 w-auto object-contain"></div>` +
        `</div></div>` +
        navMenu +
        `</nav>` +
        `<section class="bg-cellpay-green text-primary-foreground" style="${d4Fill("#55bb25")}">` + // A11Y-WCAG-1201-D4
        `<div class="max-w-7xl mx-auto px-5 py-5 sm:py-6 sm:px-6 lg:px-8 text-center">` +
        (es
          ? `<h1 class="text-2xl md:text-3xl font-extrabold leading-tight">Recargue su Teléfono Prepagado en Línea</h1>` +
            `<p class="text-sm sm:text-base mt-1.5">Recargas para más de 15 operadores · Sin necesidad de iniciar sesión</p>` // A11Y-WCAG-1201-D4
          : `<h1 class="text-2xl md:text-3xl font-extrabold leading-tight">Mobile Recharge &amp; Prepaid Phone Refills Online</h1>` +
            `<p class="text-sm sm:text-base mt-1.5">CellPay top-ups for 15+ US carriers · No login needed</p>`) + // A11Y-WCAG-1201-D4
        `</div></section>` +
        `<div class="min-h-screen"></div>` +
        `</div></div>` +
        `<script>(function(){if(${es ? `!/^\\/es\\/?$/.test(location.pathname)` : `location.pathname!=="/"`}){var r=document.getElementById("root");r.removeAttribute("data-go-prerender");r.innerHTML="";` +
        // GSC-DUP-1007: any other path served by this fallback file (unknown URLs, /index.html, checkout) is noindex and has no canonical/hreflang.
        `var m=document.querySelector('meta[name="robots"]');if(m)m.setAttribute("content","noindex,follow");` +
        `document.querySelectorAll('link[rel="canonical"],link[rel="alternate"][hreflang]').forEach(function(l){l.parentNode.removeChild(l);});}})();</script>`
      );
    };

    // GSC-DUP-1007: one canonical host for organic search (www). Static absolute canonical + hreflang helpers.
    // Both hosts serve this same file, so every tag points at https://www.cellpay.us (a tag, not a redirect).
    const WWW = "https://www.cellpay.us";
    const ROUTE_SET = new Set<string>(HTML_ROUTES);
    const VARIANT_CANON: Record<string, string> = {
      "metro-pcs.html": "/metropcs.html",
      "es/metro-pcs.html": "/es/metropcs.html",
      "total-wireless.html": "/total-wireless",
      "es/total-wireless.html": "/es/total-wireless",
      // SIMPLE-SPEC-3-1009: one Simple Mobile page: the guest page stays live (index,follow) but points its canonical at /s1.html.
      "guest-simple-mobile.html": "/s1.html",
      "guest-boost.html": "/boost.html", // BILLPAY-BOOST-1022
      "guest-metro-pcs.html": "/metropcs.html", // GUEST-CANONICAL-1103
      "guest-metropcs.html": "/metropcs.html", // GUEST-CANONICAL-1103
      "guest-h2o.html": "/h2o.html", // GUEST-CANONICAL-1103
      "guest-lyca.html": "/lyca.html", // GUEST-CANONICAL-1103
      "guest-net10.html": "/net10.html", // GUEST-CANONICAL-1103
      "guest-pageplus.html": "/pageplus.html", // GUEST-CANONICAL-1103
    };
    const routeToPath = (route: string): string => {
      const p = "/" + route.replace(/(^|\/)index\.html$/, "");
      return p.length > 1 ? p.replace(/\/$/, "") : "/";
    };
    const canonicalPathFor = (route: string, meta: Meta): string =>
      meta.canonical || VARIANT_CANON[route] || routeToPath(route);
    const pairFor = (canonPath: string): [string, string] | null => {
      if (canonPath === HUB_PATHS.en || canonPath === HUB_PATHS.es) return [HUB_PATHS.en, HUB_PATHS.es]; // ES-FIRST-1014
      const swP = SW_PAGES.find((p) => p.path === canonPath); // SWITCHER-1014
      if (swP) return [swP.enPath, swP.esPath];
      // AEO-PAGES-1007: /how-to-pay/x <-> /es/como-pagar/x
      const en = canonPath === "/es" ? "/" : canonPath.startsWith("/es/como-pagar/") ? canonPath.replace("/es/como-pagar/", "/how-to-pay/") : canonPath.replace(/^\/es(?=\/)/, "");
      const es = en === "/" ? "/es" : en.startsWith("/how-to-pay/") ? en.replace("/how-to-pay/", "/es/como-pagar/") : "/es" + en;
      const has = (p: string) => p === "/" || ROUTE_SET.has(p.slice(1)) || ROUTE_SET.has(p.slice(1) + "/index.html");
      return has(en) && has(es) ? [en, es] : null;
    };
    const seoHeadLinks = (canonPath: string, withHreflang: boolean): string => {
      const links = [`<link rel="canonical" href="${WWW}${canonPath}" />`];
      const pair = withHreflang ? pairFor(canonPath) : null;
      if (pair) {
        links.push(`<link rel="alternate" hreflang="en" href="${WWW}${pair[0]}" />`);
        links.push(`<link rel="alternate" hreflang="es" href="${WWW}${pair[1]}" />`);
        links.push(`<link rel="alternate" hreflang="x-default" href="${WWW}${pair[0]}" />`);
      }
      return links.join("\n    ");
    };
    // GSC-DUP-1007: variant URLs without ".html" (and stale /lp/*) get their own folder shell = the target page's HTML,
    // so the raw HTML carries the target's canonical. App.tsx sends them to the target on the same host.
    const VARIANT_SHELLS: Record<string, string> = {
      "boost/index.html": "boost.html", "bmobile/index.html": "boost.html",
      "metropcs/index.html": "metropcs.html", "metro-pcs/index.html": "metropcs.html",
      "s1/index.html": "s1.html", "topup-crc/index.html": "topup-crc.html",
      "tmobile-flexi/index.html": "tmobile-flexi.html", "tmobile/index.html": "tmobile-flexi.html",
      "topup-at/index.html": "topup-at.html", "h2o/index.html": "h2o.html", "lyca/index.html": "lyca.html",
      "net10/index.html": "net10.html", "tracfone/index.html": "tracfone.html",
      "ultra-mobile/index.html": "ultra-mobile.html", "straight-talk/index.html": "straight-talk.html",
      "verizon-wireless-flexi/index.html": "verizon-wireless-flexi.html",
      "es/boost/index.html": "es/boost.html", "es/metropcs/index.html": "es/metropcs.html",
      "es/s1/index.html": "es/s1.html", "es/topup-crc/index.html": "es/topup-crc.html",
      "es/tmobile-flexi/index.html": "es/tmobile-flexi.html", "es/topup-at/index.html": "es/topup-at.html",
      "es/ultra-mobile/index.html": "es/ultra-mobile.html",
      "es/pageplus/index.html": "es/pageplus.html", // ES-PAGEPLUS-ROUTE-1030
      "es/tracfone/index.html": "es/tracfone.html", // BILLPAY-TRACFONE-1030
      "es/h2o/index.html": "es/h2o.html", // BILLPAY-H2O-1031
      "h2o-wireless/index.html": "h2o.html", "h2o-wireless/bill-payment/index.html": "h2o.html", // H2O-WIRELESS-CANONICAL-1105
      "es/h2o-wireless/index.html": "es/h2o.html", "es/h2o-wireless/bill-payment/index.html": "es/h2o.html", // H2O-WIRELESS-CANONICAL-1105
      "es/lyca/index.html": "es/lyca.html", // BILLPAY-LYCA-1101
      "es/net10/index.html": "es/net10.html", // BILLPAY-NET10-1101
      "es/straight-talk/index.html": "es/straight-talk.html", // BILLPAY-ST-SHELL-H1-1025
      "lp/metro/index.html": "metropcs.html", "lp/boost/index.html": "boost.html",
      // AEO-PAGES-1007: /terms and /about short URLs (App.tsx sends them to the full page)
      "terms/index.html": "terms-and-conditions/index.html", "about/index.html": "about-us/index.html",
      "privacy/index.html": "privacy-policy/index.html", // SMS-34332-1020
    };

    // PRIVACY-1007: privacy policy pages carry the full policy in the raw HTML: Navbar look + the same <main> as
    // PrivacyPolicy.tsx (same classes), so the text paints before the app code runs and sits in the same place after.
    const PRIVACY_BY_ROUTE: Record<string, PpPage> = {
      "privacy-policy/index.html": PRIVACY_PAGES.en,
      "es/privacy-policy/index.html": PRIVACY_PAGES.es,
    };
    const privacyFirstScreen = (pg: PpPage): string => {
      const logo = goAssetUrl("cellpay-logo.svg");
      const nav = logo
        ? `<nav class="sticky top-0 z-50 bg-card border-b-4 border-cellpay-green shadow-sm">` +
          `<div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8"><div class="relative flex justify-center h-14 sm:h-20 items-center">` +
          `<a href="/" aria-label="CellPay home" class="flex items-center"><img src="${escAttr(logo)}" alt="CellPay" class="h-8 sm:h-11 w-auto object-contain"></a>` +
          `</div></div>` +
          navMenu +
          `</nav>`
        : "";
      return `<div id="root"><div class="min-h-screen flex flex-col bg-background">${nav}${privacyMainHtml(pg)}</div></div>`;
    };

    // SPA-SHELLS-1011: same Navbar look as the privacy shell + the page's own <main> (src/content/infoPages.ts), so the text paints
    // before the app code runs and sits in the same place after React mounts. No logo asset -> throws -> plain shell (caught at the call).
    const infoFirstScreen = (main: string): string => {
      const logo = goAssetUrl("cellpay-logo.svg");
      if (!logo) throw new Error("no logo asset");
      const nav =
        `<nav class="sticky top-0 z-50 bg-card border-b-4 border-cellpay-green shadow-sm">` +
        `<div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8"><div class="relative flex justify-center h-14 sm:h-20 items-center">` +
        `<a href="/" aria-label="CellPay home" class="flex items-center"><img src="${escAttr(logo)}" alt="CellPay" class="h-8 sm:h-11 w-auto object-contain"></a>` +
        `</div></div>` +
        navMenu +
        `</nav>`;
      return `<div id="root"><div class="min-h-screen flex flex-col bg-background">${nav}${main}</div></div>`;
    };

    // CRICKET-LCP-1020: defer only these four shells' app assets until after first paint.
    const cricketAfterPaint = (route: string, shell: string): string => {
      if (!["go/cricket.html", "go/cricket/index.html", "es/go/cricket.html", "es/go/cricket/index.html", "go/boost.html", "go/boost/index.html", "es/go/boost.html", "es/go/boost/index.html", "es/go/tmobile.html", "es/go/tmobile/index.html", "es/go/metro.html", "es/go/metro/index.html", "es/go/pageplus.html", "es/go/pageplus/index.html", "go/tmobile.html", "go/tmobile/index.html", "go/att.html", "go/att/index.html", "go/metro.html", "go/metro/index.html", "go/verizon.html", "go/verizon/index.html", "go/straight-talk.html", "go/straight-talk/index.html", "go/h2o.html", "go/h2o/index.html", "go/ultra.html", "go/ultra/index.html", "go/simple-mobile.html", "go/simple-mobile/index.html", "es/go/simple-mobile.html", "es/go/simple-mobile/index.html", "es/go/verizon.html", "es/go/verizon/index.html", "es/go/net10.html", "es/go/net10/index.html", "es/go/att.html", "es/go/att/index.html", "es/go/ultra.html", "es/go/ultra/index.html", "es/go/h2o.html", "es/go/h2o/index.html", "es/go/straight-talk.html", "es/go/straight-talk/index.html", "go/tracfone.html", "go/tracfone/index.html", "es/go/tracfone.html", "es/go/tracfone/index.html", "go/net10.html", "go/net10/index.html", "go/lyca.html", "go/lyca/index.html", "es/go/lyca.html", "es/go/lyca/index.html", "tmobile-flexi.html"].includes(route)) return shell; // FLEXI-LCP-1210: + T-Mobile Flexi EN shell // GO-LYCA-LCP-1209: + 4 Lyca shells // BOOST-LCP-1021: + 4 Boost shells // ES-GO-LCP-1021: + 6 ES T-Mobile/Metro/Page Plus shells // GO-EN-LCP-1022: + 4 EN T-Mobile/AT&T shells // GO-EN-LCP-1022b: + 2 EN Metro shells // GO-VZ-LCP-1023 // SIMPLE-PUSH-1023 // ES-GO-LCP-1024: + 6 ES Simple Mobile/Verizon/Net10 shells // GO-SM-LCP-1103 // GO-ST-LCP-1112: + 2 EN Straight Talk shells // GO-H2O-LCP-1112: + 2 EN H2O shells // GO-ULTRA-LCP-1113: + 2 EN Ultra shells // GO-ES-VZ-ATT-LCP-1114: + 2 ES AT&T shells // GO-ES-ULTRA-LCP-1115: + 2 ES Ultra shells // ES-GO-LCP-1117: + 2 ES H2O shells // GO-ES-ST-LCP-1123: + 2 ES Straight Talk shells, 4 Tracfone shells, 2 EN Net10 shells
      try {
        const head = shell.match(/<head\b[^>]*>[\s\S]*?<\/head>/i);
        if (!head || !/<\/body>/i.test(shell)) return shell;
        const attributes = (tag: string): [string, string][] =>
          Array.from(tag.replace(/^<\w+\b|\/?>(?:<\/script>)?$/gi, "").matchAll(/([^\s=<>/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g), m => [m[1], m[2] ?? m[3] ?? m[4] ?? ""]);
        const value = (attrs: [string, string][], name: string) => attrs.find(([key]) => key.toLowerCase() === name)?.[1];
        const entries = Array.from(head[0].matchAll(/<script\b[^>]*>\s*<\/script>/gi))
          .filter(([tag]) => {
            const attrs = attributes(tag);
            return value(attrs, "type") === "module" && /^\/assets\/index-[^/]+\.js$/.test(value(attrs, "src") ?? "");
          });
        if (entries.length !== 1) return shell;
        const entry = entries[0][0];
        const preloads = Array.from(head[0].matchAll(/<link\b[^>]*>/gi))
          .map(([tag]) => tag).filter(tag => value(attributes(tag), "rel") === "modulepreload");
        if (preloads.some(tag => !value(attributes(tag), "href"))) return shell;
        const assets = [...preloads.map(tag => ["link", attributes(tag)]), ["script", attributes(entry)]];
        const data = JSON.stringify(assets).replace(/</g, "\\u003c");
        const loader = `<script>/* CRICKET-LCP-1020 */(function(){var done=false;function load(){if(done)return;done=true;${data}.forEach(function(asset){var el=document.createElement(asset[0]);asset[1].forEach(function(attr){el.setAttribute(attr[0],attr[1]);});el.crossOrigin='';document.head.appendChild(el);});}requestAnimationFrame(function(){setTimeout(load,0)});setTimeout(load,300);})();</script>`;
        let deferredHead = head[0].replace(entry, "");
        for (const tag of preloads) deferredHead = deferredHead.replace(tag, "");
        const placed = shell.replace(head[0], () => deferredHead);
        const rootTag = placed.match(/<div id="root"[^>]*>/g); // FLEXI-LCP-1210 R3.1 (F-A1): exactly one root tag, else Rev 2 behaviour below
        if (route === "tmobile-flexi.html" && rootTag && rootTag.length === 1) return placed.replace(/<div id="root"[^>]*>/, (m) => `${m}${loader}`); // loader = first child of #root, so #root exists when the entry runs; CF email-decode stays after the email (after the loader)
        return placed.replace(/<\/body>/i, () => `${loader}</body>`);
      } catch {
        return shell;
      }
    };

    // HOME-JS-1215: same after-first-paint asset loader as CRICKET-LCP-1020, for dist/index.html (home "/").
    // dist/index.html is also the fallback file for /checkout, order confirmation, /index.html and unknown paths:
    // on any path other than "/" the loader loads the app at once. Anything unexpected returns the file unchanged.
    const homeAfterPaint1215 = (shell: string): string => {
      try {
        const head = shell.match(/<head\b[^>]*>[\s\S]*?<\/head>/i);
        if (!head || !/<\/body>/i.test(shell)) return shell;
        const attributes = (tag: string): [string, string][] =>
          Array.from(tag.replace(/^<\w+\b|\/?>(?:<\/script>)?$/gi, "").matchAll(/([^\s=<>/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g), m => [m[1], m[2] ?? m[3] ?? m[4] ?? ""]);
        const value = (attrs: [string, string][], name: string) => attrs.find(([key]) => key.toLowerCase() === name)?.[1];
        const entries = Array.from(head[0].matchAll(/<script\b[^>]*>\s*<\/script>/gi))
          .filter(([tag]) => {
            const attrs = attributes(tag);
            return value(attrs, "type") === "module" && /^\/assets\/index-[^/]+\.js$/.test(value(attrs, "src") ?? "");
          });
        if (entries.length !== 1) return shell;
        const entry = entries[0][0];
        const preloads = Array.from(head[0].matchAll(/<link\b[^>]*>/gi))
          .map(([tag]) => tag).filter(tag => value(attributes(tag), "rel") === "modulepreload");
        if (preloads.some(tag => !value(attributes(tag), "href"))) return shell;
        const assets = [...preloads.map(tag => ["link", attributes(tag)]), ["script", attributes(entry)]];
        const data = JSON.stringify(assets).replace(/</g, "\\u003c");
        const loader = `<script>/* HOME-JS-1215 */(function(){var done=false;function load(){if(done)return;done=true;${data}.forEach(function(asset){var el=document.createElement(asset[0]);asset[1].forEach(function(attr){el.setAttribute(attr[0],attr[1]);});el.crossOrigin='';document.head.appendChild(el);});}if(location.pathname!=="/"){load();return}requestAnimationFrame(function(){setTimeout(load,0)});setTimeout(load,300);})();</script>`;
        let deferredHead = head[0].replace(entry, "");
        for (const tag of preloads) deferredHead = deferredHead.replace(tag, "");
        return shell.replace(head[0], () => deferredHead).replace(/<\/body>/i, () => `${loader}</body>`);
      } catch {
        return shell;
      }
    };

    const renderHtml = (route: string): string => {
      const meta = buildMeta(route);
      const url = `/${route.replace(/\/index\.html$/, "/")}`; // relative: resolves to whichever host serves the file
      let out = html;

      // <html lang="...">
      out = out.replace(/<html\s+lang="[^"]*"/i, `<html lang="${meta.lang || "en"}"`);

      // <title>
      out = out.replace(/<title>[\s\S]*?<\/title>/i, `<title>${escAttr(meta.title)}</title>`);

      // meta description
      out = out.replace(
        /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i,
        `<meta name="description" content="${escAttr(meta.description)}" />`,
      );

      // canonical
      out = out.replace(
        /<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/i,
        `<link rel="canonical" href="${url}" />`,
      );

      // og:url must be absolute and the host is only known at runtime: drop any static og:url (seo.ts sets it).
      out = out.replace(/\s*<meta\s+property="og:url"\s+content="[^"]*"\s*\/?>/i, "");
      // og:title, og:description
      out = out.replace(
        /<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/i,
        `<meta property="og:title" content="${escAttr(meta.title)}" />`,
      );
      out = out.replace(
        /<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/i,
        `<meta property="og:description" content="${escAttr(meta.description)}" />`,
      );
      out = out.replace(
        /<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/?>/i,
        `<meta name="twitter:title" content="${escAttr(meta.title)}" />`,
      );
      out = out.replace(
        /<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/?>/i,
        `<meta name="twitter:description" content="${escAttr(meta.description)}" />`,
      );

      // robots — only override when we want noindex
      if (meta.noindex) {
        out = out.replace(
          /<meta\s+name="robots"\s+content="[^"]*"\s*\/?>/i,
          `<meta name="robots" content="${meta.nofollow ? "noindex,nofollow" : "noindex,follow"}" />`,
        );
        // If no robots tag existed, inject one
        if (!/name="robots"/i.test(out)) {
          out = out.replace(/<\/head>/i, `  <meta name="robots" content="${meta.nofollow ? "noindex,nofollow" : "noindex,follow"}" />\n  </head>`);
        }
      }

      if (!meta.noindex && isRefillNoindexShell(route)) { // REFILL-NOINDEX-P3-1105
        // Inject sync host-aware flip immediately after robots meta so refill first paint can noindex without touching www raw intent. // REFILL-NOINDEX-P3-1105
        out = out.replace( // REFILL-NOINDEX-P3-1105
          /(<meta\s+name="robots"\s+content="[^"]*"\s*\/?>)/i, // REFILL-NOINDEX-P3-1105
          `$1\n    ${refillNoindexScript}`, // REFILL-NOINDEX-P3-1105
        ); // REFILL-NOINDEX-P3-1105
      } // REFILL-NOINDEX-P3-1105
      // GSC-DUP-1007: static absolute canonical to www on every indexable page (both hosts), plus hreflang en/es/x-default
      // when the page is self-canonical and has an EN/ES twin. noindex shells (/go, aliases, -espanol, removed carriers, admin)
      // get none. seo.ts sets the same canonical at runtime.
      out = out.replace(/\s*<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/gi, "");
      if (!meta.noindex) {
        const canonPath = canonicalPathFor(route, meta);
        const headLinks = seoHeadLinks(canonPath, (!meta.canonical && canonPath === routeToPath(route)) || route === "total-wireless.html" || route === "es/total-wireless.html"); // ORGANIC-ES-BILLPAY-TW-TMO-1027
        out = out.replace(/<\/head>/i, () => `  ${headLinks}\n  </head>`);
      } else if (GO_LINKED.has(route)) {
        // GO-LANDERS-1007: noindex /go pair: self-canonical (www) + hreflang en/es/x-default.
        const goLinks = seoHeadLinks(routeToPath(route), true);
        out = out.replace(/<\/head>/i, () => `  ${goLinks}\n  </head>`);
      }

      // Inject H1 + intro into the static body for guest landing pages so
      // crawlers see real above-the-fold content in raw HTML (before JS).
      // React's createRoot replaces #root children on hydration, so users
      // briefly see this fallback then the full app mounts — no lasting
      // visual change to the app's design.
      // SPEED-1006b: /go landers get the GoLander first screen instead (see goFirstScreen); any problem
      // building it falls back to the plain H1 + intro block below, so the build never fails on it.
      let goScreen: string | null = null;
      try {
        goScreen = GO_SHELLS.has(route)
          ? goFirstScreen(route)
          : CARRIER_SHELLS.has(route)
          ? carrierFirstScreen(route)
          : VERIZON_SHELLS.has(route)
          ? verizonFirstScreen(route.startsWith("es/"))
          : STRAIGHT_TALK_SHELLS.has(route)
          ? straightTalkFirstScreen(route.startsWith("es/")) // BILLPAY-ST-SHELL-H1-1025
          : ATT_FIRSTNET_SHELLS.has(route)
          ? attFirstnetFirstScreen() // ATT-FIRSTNET-SHELL-1127
          : route === "es/index.html"
          ? homeFirstScreen("es")
          : null;
      } catch {
        goScreen = null;
      }
      // AEO-PAGES-1007: how-to-pay pages: static article + JSON-LD (FAQPage/HowTo/Breadcrumb) in the raw HTML.
      const htpPage = HTP_BY_ROUTE.get(route);
      if (htpPage) {
        try {
          const ld = `<script type="application/ld+json" data-htp="1">${howToPayJsonLd(htpPage)}</script>`;
          const body = howToPayStaticHtml(htpPage);
          out = out.replace(/<\/head>/i, () => `  ${ld}\n  </head>`).replace(/<div id="root"><\/div>/i, () => body);
        } catch {
          /* keep plain shell */
        }
      }
      // GSC-MAULIK-1014: /metropcs.html never says "refill": drop the sitewide keywords tag and use the page title as image alt.
      if (route === "metropcs.html" || route === "metro-pcs.html") {
        const mt = "Pay Metro PCS Bill Online as a Guest – No Login | CellPay";
        out = out.replace(/\s*<meta name="keywords"[^>]*>/i, "");
        out = out.replace(/(<meta (?:property="og:image:alt"|name="twitter:image:alt") content=")[^"]*"/gi, (_m, p1) => `${p1}${mt}"`);
      }
      // LPX-1017: only Metro/Boost/Cricket ad shells replace sitewide keywords and image-alt copy.
      const goInfo = goRouteInfo(route);
      const goKeywords = goInfo ? goKeywordsFor(goInfo.slug, goInfo.lang) : undefined;
      if (goKeywords !== undefined) {
        out = out.replace(/<meta name="keywords"[^>]*>/i, () => `<meta name="keywords" content="${escAttr(goKeywords)}" />`);
        const goImageAlt = goInfo?.lang === "en" && goInfo.slug === "h2o" ? "H2O Payment: Pay Your H2O Bill Without Signing In | CellPay" : goInfo?.lang === "en" && goInfo.slug === "verizon" ? "Pay Your Verizon Prepaid Bill Without Signing In | CellPay" : meta.title; // SPEC-GO-EN-REFILL-1110
        out = out.replace(/(<meta (?:property="og:image:alt"|name="twitter:image:alt") content=")[^"]*"/gi, (_m, p1) => `${p1}${escAttr(goImageAlt)}"`); // SPEC-GO-EN-REFILL-1110
      }
      // AI-ANSWERS-1014: amount answer pages never say "refill": drop the sitewide keywords tag; image alt = page title.
      if (htpPage?.amount) {
        const at = htpPage.title.replace(/"/g, "&quot;");
        out = out.replace(/\s*<meta name="keywords"[^>]*>/i, "");
        out = out.replace(/(<meta (?:property="og:image:alt"|name="twitter:image:alt") content=")[^"]*"/gi, (_m, p1) => `${p1}${at}"`);
      }
      // ES-FIRST-1014: bill-pay hub: static first screen + WebPage/BreadcrumbList/FAQPage/Organization JSON-LD.
      const hubPg = HUB_BY_ROUTE[route];
      if (hubPg) {
        try {
          const ld = `<script type="application/ld+json" data-hub="1">${hubJsonLd(hubPg)}</script>`;
          out = out.replace(/<\/head>/i, () => `  ${ld}\n  </head>`).replace(/<div id="root"><\/div>/i, () => hubStaticHtml(hubPg));
          out = out.replace(/\s*<meta name="keywords"[^>]*>/i, ""); // ES-FIRST-1014: sitewide keywords say "refill"
          out = out.replace(/(<meta (?:property="og:image:alt"|name="twitter:image:alt") content=")[^"]*"/gi, (_m, p1) => `${p1}${hubPg.title}"`); // ES-FIRST-1014
        } catch {
          /* keep plain shell */
        }
      }
      // SWITCHER-1014: carrier-switcher pages: static first screen + WebPage/BreadcrumbList/FAQPage/Organization JSON-LD.
      const swPg = SW_BY_ROUTE.get(route);
      if (swPg) {
        try {
          const ld = `<script type="application/ld+json" data-sw="1">${swJsonLd(swPg)}</script>`;
          out = out.replace(/<\/head>/i, () => `  ${ld}\n  </head>`).replace(/<div id="root"><\/div>/i, () => swStaticHtml(swPg));
          out = out.replace(/\s*<meta name="keywords"[^>]*>/i, ""); // SWITCHER-1014: sitewide keywords say "refill"
          out = out.replace(/(<meta (?:property="og:image:alt"|name="twitter:image:alt") content=")[^"]*"/gi, (_m, p1) => `${p1}${swPg.title}"`); // SWITCHER-1014
        } catch {
          /* keep plain shell */
        }
      }
      // SIMPLE-SPEC-1-1009: /s1.html + /es/s1.html: FAQPage + BreadcrumbList JSON-LD (same FAQ text as the page).
      const simpleLang = route === "s1.html" ? "en" : route === "es/s1.html" ? "es" : null;
      if (simpleLang) {
        try {
          const ld = `<script type="application/ld+json" data-simple="1">${simpleJsonLd(simpleLang)}</script>`;
          out = out.replace(/<\/head>/i, () => `  ${ld}\n  </head>`);
        } catch {
          /* keep plain shell */
        }
      }
      // SEO-CONTENT-1014: es Metro / es Boost / en+es Cricket: FAQPage + BreadcrumbList JSON-LD (same FAQ text as the page).
      const VZ_BILL_ROUTE: Record<string, string> = { "verizon/index.html": "/verizon", "es/verizon/index.html": "/es/verizon" }; // BILLPAY-VERIZON-PREPAID-1027
      const billPg = billPageByPath(VZ_BILL_ROUTE[route] ?? "/" + route); // BILLPAY-VERIZON-PREPAID-1027
      if (billPg && (route === "topup-crc.html" || route === "es/topup-crc.html")) { // BILLPAY-CRICKET-1023
        out = out.replace(/\s*<meta name="keywords"[^>]*>/i, ""); // BILLPAY-CRICKET-1023: omit global refill keywords only on these pages
        out = out.replace(/(<meta (?:property="og:image:alt"|name="twitter:image:alt") content=")[^"]*"/gi, (_m, p1) => `${p1}${escAttr(billPg.title || billPg.h1)}"`); // BILLPAY-CRICKET-1023
      } // BILLPAY-CRICKET-1023
      if (billPg) {
        try {
          const ld = `<script type="application/ld+json" data-bill="1">${billJsonLd(billPg)}</script>`;
          out = out.replace(/<\/head>/i, () => `  ${ld}\n  </head>`);
        } catch {
          /* keep plain shell */
        }
      }
      // PRIVACY-1007: full privacy policy text in the raw HTML (EN + ES). Any problem keeps the plain shell.
      // SPA-SHELLS-1011: about-us / faq / how-to-use (EN+ES) / terms-and-conditions: the page's first screen in the raw HTML. Any problem keeps the plain shell.
      try {
        const infoMain = infoMainHtml(route);
        if (infoMain) {
          const body = infoFirstScreen(infoMain);
          out = out.replace(/<div id="root"><\/div>/i, () => body);
        }
      } catch {
        /* keep plain shell */
      }
      const ppPage = PRIVACY_BY_ROUTE[route];
      if (route === "sms-terms/index.html") { // SMS-34332-1020
        try { out = out.replace(/<div id="root"><\/div>/i, () => infoFirstScreen(smsMainHtml())); } catch { /* keep plain shell */ } // SMS-34332-1020
      } // SMS-34332-1020
      const a11yPg = route === "accessibility/index.html" ? A11Y_PAGES.en : route === "es/accesibilidad/index.html" ? A11Y_PAGES.es : null; // A11Y-WCAG-1201 B4
      if (a11yPg) { try { out = out.replace(/<div id="root"><\/div>/i, () => infoFirstScreen(a11yMainHtml(a11yPg))); } catch { /* keep plain shell */ } } // A11Y-WCAG-1201 B4
      if (ppPage) {
        try {
          const body = privacyFirstScreen(ppPage);
          out = out.replace(/<div id="root"><\/div>/i, () => body);
        } catch {
          /* keep plain shell */
        }
      }
      if (goScreen) {
        const screen = goScreen;
        out = out.replace(/<div id="root"><\/div>/i, () => screen);
      }
      const guest = goScreen ? undefined : GUEST_CONTENT[route]; // GUEST-CLS-1029
      if (guest) {
        const prerender =
          ((route === "guest-simple-mobile.html" ? guestSimpleShell() : null) ?? `<div id="root"></div>`) + // GUEST-SM-LCP-1127
          `<div style="height:0;overflow:hidden">` +
          `<main role="main" style="font-family:'Open Sans',system-ui,Arial,sans-serif;max-width:760px;margin:48px auto;padding:0 20px;color:#0f172a;text-align:center">` +
          `<h1 style="font-size:28px;line-height:1.25;font-weight:800;margin:0 0 16px">${escAttr(guest.h1)}</h1>` +
          `<p style="font-size:16px;line-height:1.55;margin:0;color:#334155">${escAttr(GO_SHELLS.has(route) ? goFeeCopy(guest.intro) : guest.intro)}</p>` +
          (route === "guest-boost.html" ? `<p style="font-size:14px;margin:16px 0 0"><a href="/how-to-pay/boost-mobile" style="text-decoration:underline">How to pay Boost Mobile</a></p>` : "") + // SEO-CONTENT-1014
          (route === "guest-boost.html" ? `<h3 style="font-size:18px;font-weight:700;margin:16px 0 0">Does Boost Mobile have its own online guest payment?</h3><p style="font-size:14px;margin:8px 0 0;color:#334155">Boost Mobile's help page lists guest payment by phone: you call Boost Customer Care and use the automated system. On CellPay you can pay online as a guest with just the 10-digit Boost number. No login needed.</p>` : "") + // GUEST-BOOST-PRERENDER-1118
          (route === "guest-boost.html" ? `<p style="font-size:14px;margin:16px 0 0"><a href="/boost.html" style="text-decoration:underline">Pay your Boost Mobile bill online</a></p>` : "") + // BILLPAY-BOOST-1022
          (route === "guest-net10.html" ? `<p style="font-size:14px;margin:16px 0 0"><a href="/how-to-pay/net10" style="text-decoration:underline">How to pay Net10 Wireless</a></p>` : "") + // AEO-09-NET10-1015
          (route === "guest-h2o.html" ? `<p style="font-size:14px;margin:16px 0 0"><a href="/how-to-pay/h2o" style="text-decoration:underline">How to pay H2O</a></p>` : "") + // AEO-10-H2O-1016
          `</main>` +
          `</div>`;
        out = out.replace(/<div id="root"><\/div>/i, prerender);
      } else if (!goScreen && GO_CONTENT[route]) {
        const guest = GO_CONTENT[route];
        const prerender =
          `<div id="root">` +
          `<main role="main" style="font-family:'Open Sans',system-ui,Arial,sans-serif;max-width:760px;margin:48px auto;padding:0 20px;color:#0f172a;text-align:center">` +
          `<h1 style="font-size:28px;line-height:1.25;font-weight:800;margin:0 0 16px">${escAttr(guest.h1)}</h1>` +
          `<p style="font-size:16px;line-height:1.55;margin:0;color:#334155">${escAttr(GO_SHELLS.has(route) ? goFeeCopy(guest.intro) : guest.intro)}</p>` +
          (route === "guest-boost.html" ? `<p style="font-size:14px;margin:16px 0 0"><a href="/how-to-pay/boost-mobile" style="text-decoration:underline">How to pay Boost Mobile</a></p>` : "") + // SEO-CONTENT-1014
          (route === "guest-boost.html" ? `<p style="font-size:14px;margin:16px 0 0"><a href="/boost.html" style="text-decoration:underline">Pay your Boost Mobile bill online</a></p>` : "") + // BILLPAY-BOOST-1022
          (route === "guest-net10.html" ? `<p style="font-size:14px;margin:16px 0 0"><a href="/how-to-pay/net10" style="text-decoration:underline">How to pay Net10 Wireless</a></p>` : "") + // AEO-09-NET10-1015
          (route === "guest-h2o.html" ? `<p style="font-size:14px;margin:16px 0 0"><a href="/how-to-pay/h2o" style="text-decoration:underline">How to pay H2O</a></p>` : "") + // AEO-10-H2O-1016
          `</main>` +
          `</div>`;
        out = out.replace(/<div id="root"><\/div>/i, prerender);
      }

      if (goScreen && GO_SHELLS.has(route)) out = goCrit1017(out, goCritSetup); // CSS-CRIT-1017
      out = fee1019(route, out); // METRO-FEECOPY-1019
      return cricketAfterPaint(route, out); // CRICKET-LCP-1020
    };

    const TW_SHELL_ALIAS: Record<string, string> = { // BILLPAY-TW-SHELL-1026
      "total-wireless/index.html": "total-wireless.html",
      "es/total-wireless/index.html": "es/total-wireless.html",
    };
    for (const route of HTML_ROUTES) {
      const dest = path.join(outDir, route);
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      fs.writeFileSync(dest, renderHtml(TW_SHELL_ALIAS[route] ?? route)); // BILLPAY-TW-SHELL-1026
    }
    // GSC-DUP-1007: variant folder shells (see VARIANT_SHELLS); never overwrite a route that has its own shell.
    for (const [variant, target] of Object.entries(VARIANT_SHELLS)) {
      if (ROUTE_SET.has(variant) || !ROUTE_SET.has(target)) continue;
      const dest = path.join(outDir, variant);
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      fs.writeFileSync(dest, renderHtml(target));
    }
    // LCP-ADS-1007: home first screen in dist/index.html (see homeFirstScreen). Any problem keeps the plain file.
    try {
      const homeScreen = homeFirstScreen();
      if (homeScreen && /<div id="root"><\/div>/i.test(html)) {
        // GSC-DUP-1007: home canonical + hreflang (www) in the raw HTML.
        const homeHead = `  ${seoHeadLinks("/", true)}\n  </head>`;
        fs.writeFileSync(
          indexPath,
          homeAfterPaint1215(html.replace(/<div id="root"><\/div>/i, () => homeScreen).replace(/<\/head>/i, () => homeHead)), // HOME-JS-1215
        );
      }
    } catch {
      /* keep plain index.html */
    }

    // Build regression check: every route in HTML_ROUTES must exist in dist/
    // with non-empty HTML content. Fails the build if anything is missing so
    // we can never silently ship a 404 for an advertised landing page again.
    const missing: string[] = [];
    const empty: string[] = [];
    for (const route of HTML_ROUTES) {
      const dest = path.join(outDir, route);
      if (!fs.existsSync(dest)) {
        missing.push(route);
        continue;
      }
      const stat = fs.statSync(dest);
      if (stat.size === 0) empty.push(route);
    }
    if (missing.length || empty.length) {
      const lines: string[] = ["[html-route-aliases] Build regression check FAILED."];
      if (missing.length) lines.push(`  Missing: ${missing.join(", ")}`);
      if (empty.length) lines.push(`  Empty:   ${empty.join(", ")}`);
      throw new Error(lines.join("\n"));
    }
    // eslint-disable-next-line no-console
    console.log(
      `[html-route-aliases] Verified ${HTML_ROUTES.length} alias HTML routes in dist/.`,
    );
  },
});

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  server: {
    host: "::",
    port: 8080,
    hmr: {
      overlay: false,
    },
  },
  plugins: [
    react(),
    mode === "development" && componentTagger(),
    htmlAliasPlugin(),
  ].filter(Boolean),
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
}));
