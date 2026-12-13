import { BrowserRouter, Route, Routes, useLocation, Navigate } from "react-router-dom";
import { Component, lazy, Suspense, useEffect, useState, type ReactNode } from "react";
import { HELP_CHAT_ENABLED } from "@/components/help/helpChatFlag";
import { AuthProvider } from "@/contexts/AuthContext";
import { captureTrackingIdsFromUrl } from "@/lib/tracking";
import { startTrackQueue } from "@/lib/trackQueue"; // DB-OUTAGE-TRACK-1017
import { usePresence } from "@/hooks/usePresence";
import { ScrollToTop } from "@/components/ScrollToTop";
import CcpaBar from "@/components/CcpaBar"; // CCPA-BANNER-1029
import Home from "./pages/Home.tsx";
import DynamicCarrier from "./pages/DynamicCarrier.tsx";
import NotFound from "./pages/NotFound.tsx";
import AmountRedirect from "./pages/AmountRedirect.tsx";
import LegacyAmountRedirect from "./pages/LegacyAmountRedirect.tsx";
import StraightTalk from "./pages/StraightTalk.tsx";
import Verizon from "./pages/Verizon.tsx";
import ATT from "./pages/ATT.tsx";
// SPEED-1006: paid-ad landers (/go/*, /es/go/*) load with the main bundle, so the headline paints in the first render (no extra file to wait for).
import GoLander from "./pages/GoLander.tsx";
import { Toaster } from "@/components/ui/toaster";

import simpleMobileLogo from "@/assets/simple-mobile-logo.png";
import cricketLogo from "@/assets/cricket-logo.webp";
import metroLogo from "@/assets/metro-logo.svg";
import tmobileLogo from "@/assets/tmobile-logo.svg";
import attLogo from "@/assets/att-prepaid-logo.webp";
import verizonLogo from "@/assets/verizon-logo.png";
import boostLogo from "@/assets/boost-logo.png";
import straightTalkLogo from "@/assets/straight-talk-logo.svg";
import h2oLogo from "@/assets/h2o-logo.png";
import lycaLogo from "@/assets/lyca-logo.webp";
import net10Logo from "@/assets/net10-logo.png";
import pageplusLogo from "@/assets/pageplus-logo.png";
import tracfoneLogo from "@/assets/tracfone-logo.svg";
import ultraLogo from "@/assets/ultra-mobile-logo.png";

// Help chat (#9): lazy chunk, loaded after first render; renders nothing until help_settings.chat_enabled is true.
// SP-1b-fix: if the help chunk can't load (network blip, blocker, load cancelled), render nothing so the page keeps working
// (never the whole-page "Something went wrong" screen). No retry here: browsers keep the failed module for that URL.
const HelpChatOff = () => null;
const HelpChat = lazy(() => import("@/components/help/HelpChat").catch(() => ({ default: HelpChatOff })));
// Same for anything inside Help chat (its panel / Auto Pay chunks load when Help is opened): an error there hides Help only.
/** SPEED-WWW-1008: the help launcher (and its dock-position layout reads) mounts once the page is idle after load
 *  (requestIdleCallback, 3 s cap) or on the visitor's first tap / key press, so it adds no forced layout while the page first paints. */
const WhenIdle = ({ children }: { children: ReactNode }) => {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (ready) return;
    const w = window as Window & {
      requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    const events = ["pointerdown", "keydown", "touchstart"] as const;
    let idleId: number | undefined;
    let timer: number | undefined;
    const cleanup = () => {
      events.forEach((e) => window.removeEventListener(e, go));
      window.removeEventListener("load", schedule);
      if (idleId !== undefined) w.cancelIdleCallback?.(idleId);
      if (timer !== undefined) window.clearTimeout(timer);
    };
    function go() {
      cleanup();
      setReady(true);
    }
    function schedule() {
      if (w.requestIdleCallback) idleId = w.requestIdleCallback(go, { timeout: 3000 });
      else timer = window.setTimeout(go, 1500);
    }
    events.forEach((e) => window.addEventListener(e, go, { passive: true }));
    if (document.readyState === "complete") schedule();
    else window.addEventListener("load", schedule);
    return cleanup;
  }, [ready]);
  return ready ? <>{children}</> : null;
};

class HelpChatBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

// Speed S1c: pages a paid visitor doesn't need on first load are split into their own chunks (landing pages,
// carrier pages, the static carrier pages and the payment return/confirmation pages stay in the main bundle).
// If a chunk fails to load (e.g. a tab left open across a new publish) the page reloads once; if it fails again,
// a short "please refresh" note shows instead of a blank page.
const CHUNK_RELOAD_KEY = "cp_chunk_reload";
const ChunkLoadError = () => {
  const es = typeof window !== "undefined" && /^\/es(\/|$)/.test(window.location.pathname);
  return (
    <div className="min-h-screen bg-background flex items-center justify-center px-6 text-center">
      <p className="text-base text-foreground">
        {es ? "No pudimos cargar esta página. " : "We couldn't load this page. "}
        <a href={typeof window !== "undefined" ? window.location.href : "/"} className="underline font-semibold">
          {es ? "Toque para recargar" : "Tap to reload"}
        </a>
      </p>
    </div>
  );
};
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function lazyPage<T extends import("react").ComponentType<any>>(load: () => Promise<{ default: T }>) {
  return lazy(() =>
    load()
      .then((m) => {
        try { sessionStorage.removeItem(CHUNK_RELOAD_KEY); } catch { /* private mode */ }
        return m;
      })
      .catch(() => {
        try {
          if (!sessionStorage.getItem(CHUNK_RELOAD_KEY)) {
            sessionStorage.setItem(CHUNK_RELOAD_KEY, "1");
            window.location.reload();
            return new Promise<{ default: T }>(() => {});
          }
        } catch { /* private mode: fall through */ }
        return { default: ChunkLoadError as unknown as T };
      }),
  );
}
const loadCheckout = () => import("./pages/Checkout.tsx");
const Checkout = lazyPage(loadCheckout);
const PaymentCallback = lazyPage(() => import("./pages/PaymentCallback.tsx")); // GO-MAINJS-SHRINK-1102
const OrderConfirmation = lazyPage(() => import("./pages/OrderConfirmation.tsx")); // GO-MAINJS-SHRINK-1102
const CashAppReturn = lazyPage(() => import("./pages/CashAppReturn.tsx")); // GO-MAINJS-SHRINK-1102
const Profile = lazyPage(() => import("./pages/Profile.tsx"));
const Orders = lazyPage(() => import("./pages/Orders.tsx"));
const ForgotPassword = lazyPage(() => import("./pages/ForgotPassword.tsx"));
const AboutUs = lazyPage(() => import("./pages/AboutUs.tsx"));
const ContactUs = lazyPage(() => import("./pages/ContactUs.tsx"));
const FAQ = lazyPage(() => import("./pages/FAQ.tsx"));
const HowToUse = lazyPage(() => import("./pages/HowToUse.tsx"));
const PayHub = lazyPage(() => import("./pages/PayHub.tsx")); // ES-FIRST-1014
const Switcher = lazyPage(() => import("./pages/Switcher.tsx")); // SWITCHER-1014
// AEO-PAGES-1007
// TOP4-T4-1009 (guide LCP): main.tsx preloads the guide chunk before React starts on /how-to-pay/* and /es/como-pagar/*.
// Once it has loaded, the guide resolves synchronously (no empty Suspense fallback), so React's first render is the guide
// itself, with the same markup as the static copy in the raw HTML. Everywhere else it still loads on demand, as before.
type HowToPayModule = typeof import("./pages/HowToPay.tsx");
let howToPayModule: HowToPayModule | null = null;
const loadHowToPay = () => import("./pages/HowToPay.tsx").then((m) => (howToPayModule = m));
export const preloadHowToPay = (): Promise<unknown> => loadHowToPay();
export const isHowToPayPath = (p: string): boolean => /^\/(how-to-pay|es\/como-pagar)\/[^/]+(\/\d+)?\/?$/.test(p); // AI-ANSWERS-1014: + /<amount>
const HowToPayLazy = lazyPage(loadHowToPay);
const HowToPayReady = lazy(
  () => ({ then: (ok: (m: HowToPayModule) => void) => ok(howToPayModule as HowToPayModule) }) as unknown as Promise<HowToPayModule>,
);
const HowToPay = () => (howToPayModule ? <HowToPayReady /> : <HowToPayLazy />);
const PrivacyPolicy = lazyPage(() => import("./pages/PrivacyPolicy.tsx"));
const SmsTerms = lazyPage(() => import("./pages/SmsTerms.tsx")); // SMS-34332-1020
const Accessibility = lazyPage(() => import("./pages/Accessibility.tsx")); // A11Y-WCAG-1201 B4
const TermsAndConditions = lazyPage(() => import("./pages/TermsAndConditions.tsx"));
const ReturnsPolicy = lazyPage(() => import("./pages/ReturnsPolicy.tsx"));
const DMCA = lazyPage(() => import("./pages/DMCA.tsx"));
const AdminLogin = lazyPage(() => import("./pages/AdminLogin.tsx"));
const Login = lazyPage(() => import("./pages/Login.tsx"));
const AdminDashboard = lazyPage(() => import("./pages/AdminDashboard.tsx"));
// GO-1: dedicated paid-ad landers (/go/*) — noindex shells in vite.config.ts. SPEED-1006: GoLander is imported at the top (main bundle), not split.
// RT-3: pay-again page (number saved on this device after a confirmed order) — split chunk
const PayAgain = lazyPage(() => import("./pages/PayAgain.tsx"));
// retention-1006: pages behind email links (unsubscribe, refill link, Auto Pay cancel confirm) — split chunk
const EmailUnsubscribe = lazyPage(() => import("./pages/EmailLinks.tsx").then((m) => ({ default: m.EmailUnsubscribe })));
const RefillLink = lazyPage(() => import("./pages/EmailLinks.tsx").then((m) => ({ default: m.RefillLink })));
const AutoPayCancel = lazyPage(() => import("./pages/EmailLinks.tsx").then((m) => ({ default: m.AutoPayCancel })));

/** Full-height blank while a split page loads, so the footer never flashes up and nothing jumps. */
const RouteFallback = () => <div className="min-h-screen bg-background" aria-busy="true" />;

/** Starts downloading the checkout chunk on the visitor's first tap or key press, so PLACE ORDER never waits for it. */
const CheckoutPrefetch = () => {
  useEffect(() => {
    const events = ["pointerdown", "keydown", "touchstart"] as const;
    let started = false;
    const off = () => events.forEach((e) => window.removeEventListener(e, start));
    function start() {
      if (started) return;
      started = true;
      off();
      loadCheckout().catch(() => { /* lazyPage retries when the route renders */ });
    }
    events.forEach((e) => window.addEventListener(e, start, { passive: true }));
    return off;
  }, []);
  return null;
};

interface CarrierRouteDef {
  path: string;            // English path (without leading /es)
  name: string;
  slug: string;
  carrierId: number;
  brandColor: string;
  logo?: string;
}

// Single source of truth for every carrier route. English path + auto /es/ mirror.
const carrierRoutes: CarrierRouteDef[] = [
  { path: "/s1.html", name: "Simple Mobile", slug: "s1", carrierId: 15, brandColor: "hsl(101,67%,44%)", logo: simpleMobileLogo },
  { path: "/topup-crc.html", name: "Cricket Wireless", slug: "topup-crc", carrierId: 45, brandColor: "hsl(82,60%,42%)", logo: cricketLogo },
  { path: "/metropcs.html", name: "Metro PCS", slug: "metropcs", carrierId: 38, brandColor: "hsl(270,60%,32%)", logo: metroLogo },
  // /metro-pcs.html intentionally omitted — redirected to /metropcs.html below to avoid duplicate content.
  { path: "/tmobile-flexi.html", name: "T-Mobile", slug: "tmobile", carrierId: 43, brandColor: "hsl(330,100%,45%)", logo: tmobileLogo },
  { path: "/topup-at.html", name: "AT&T Prepaid", slug: "topup-at", carrierId: 3, brandColor: "hsl(196,100%,44%)", logo: attLogo },
  { path: "/verizon", name: "Verizon Wireless Prepaid", slug: "verizon", carrierId: 14, brandColor: "hsl(0,100%,45%)", logo: verizonLogo },
  { path: "/boost.html", name: "Boost Mobile", slug: "boost", carrierId: 36, brandColor: "hsl(27,100%,50%)", logo: boostLogo },
  // Straight Talk intentionally omitted — backend has no carrier entry, served by static StraightTalk.tsx below.
  { path: "/h2o.html", name: "H2O Wireless", slug: "h2o", carrierId: 6, brandColor: "hsl(195,85%,50%)", logo: h2oLogo },
  { path: "/lyca.html", name: "Lyca Mobile", slug: "lyca", carrierId: 29, brandColor: "hsl(220,50%,22%)", logo: lycaLogo },
  { path: "/net10.html", name: "Net10 Wireless", slug: "net10", carrierId: 7, brandColor: "hsl(195,100%,50%)", logo: net10Logo },
  { path: "/pageplus.html", name: "Page Plus", slug: "pageplus", carrierId: 1, brandColor: "hsl(0,70%,50%)", logo: pageplusLogo },
  { path: "/tracfone.html", name: "TracFone", slug: "tracfone", carrierId: 10, brandColor: "hsl(230,70%,30%)", logo: tracfoneLogo },
  { path: "/ultra-mobile.html", name: "Ultra Mobile", slug: "ultra-mobile", carrierId: 25, brandColor: "hsl(270,50%,40%)", logo: ultraLogo },
  // US Cellular removed from the site (Oct 2026): its old URLs redirect to the home page (see the routes below).
  // AT&T FirstNet intentionally omitted — backend has no carrier entry, served by static ATT.tsx below.
  { path: "/pageplus-addon", name: "Page Plus Addon Balance", slug: "pageplusadd", carrierId: 50, brandColor: "hsl(0,70%,50%)", logo: pageplusLogo },
  // Red Pocket, Xbox and Movistar were removed from the site (Oct 2026); their old URLs redirect home (REMOVED_CARRIER_PATHS).
  { path: "/total-wireless", name: "Total Wireless", slug: "total-wireless", carrierId: 79, brandColor: "hsl(200,70%,40%)" },
  // Verizon Wireless Flexi intentionally omitted — backend has no carrier entry, served by static Verizon.tsx below.
];

// Legacy `-espanol.html` URLs (kept as redirects to /es/* for backward compatibility)
const legacyEspanolRedirects: Array<[string, string]> = [
  ["/s1-espanol.html", "/es/s1.html"],
  ["/topup-crc-espanol.html", "/es/topup-crc.html"],
  ["/metropcs-espanol.html", "/es/metropcs.html"],
  ["/tmobile-flexi-espanol.html", "/es/tmobile-flexi.html"],
  ["/topup-at-espanol.html", "/es/topup-at.html"],
  ["/verizon-espanol", "/es/verizon"],
  ["/boost-espanol.html", "/es/boost.html"],
  ["/straight-talk-espanol.html", "/es/straight-talk.html"],
  ["/h2o-espanol.html", "/es/h2o.html"],
  ["/lyca-espanol.html", "/es/lyca.html"],
  ["/net10-espanol.html", "/es/net10.html"],
  ["/pageplus-espanol.html", "/es/pageplus.html"],
  ["/tracfone-espanol.html", "/es/tracfone.html"],
  ["/ultra-mobile-espanol.html", "/es/ultra-mobile.html"],
  ["/us-cellular-espanol.html", "/es"],
  ["/verizon-wireless-flexi-espanol.html", "/es/verizon-wireless-flexi.html"],
];

// Carriers removed from the site (Parvez via CellPay Lead, Oct 2026): Red Pocket, Xbox, Movistar.
// Every old URL (plus its /es mirror) gets noindex and a client-side redirect to the home page.
const REMOVED_CARRIER_PATHS = [
  "/red-pocket", "/red-pocket/pay", "/red-pocket-mobile", "/red-pocket-mobile.html",
  "/xbox", "/xbox/pay",
  "/movistar", "/movistar.html", "/movistar/pay",
  "/movistar-flexi", "/movistar-flexi.html", "/movistar-flexi/pay",
];

// Carrier URLs typed without ".html" (Oct 2026): no route matched them, so they showed "page not found".
// Each goes to its real page (English -> English, /es -> /es); AliasRedirect keeps the query string and hash.
// /es/guest-* need no entry: EsFallback sends them to /guest-*, which redirects to /guest-*.html.
const NO_HTML_CARRIER_ALIASES: Array<[string, string]> = [
  ["/s1", "/s1.html"],
  ["/topup-crc", "/topup-crc.html"],
  ["/metropcs", "/metropcs.html"],
  ["/tmobile-flexi", "/tmobile-flexi.html"],
  ["/topup-at", "/topup-at.html"],
  ["/boost", "/boost.html"],
  ["/h2o", "/h2o.html"],
  ["/lyca", "/lyca.html"],
  ["/net10", "/net10.html"],
  ["/tracfone", "/tracfone.html"],
  ["/ultra-mobile", "/ultra-mobile.html"],
  ["/straight-talk", "/straight-talk.html"],
  ["/verizon-wireless-flexi", "/verizon-wireless-flexi.html"],
  ["/metro-pcs", "/metropcs.html"],
  ["/tmobile", "/tmobile-flexi.html"],
  ["/bmobile", "/boost.html"],
  ["/guest-metro-pcs", "/guest-metro-pcs.html"],
  ["/guest-metropcs", "/guest-metropcs.html"],
  ["/guest-boost", "/guest-boost.html"],
  ["/guest-h2o", "/guest-h2o.html"],
  ["/guest-pageplus", "/guest-pageplus.html"],
  ["/guest-simple-mobile", "/guest-simple-mobile.html"],
  ["/guest-net10", "/guest-net10.html"],
  ["/guest-lyca", "/guest-lyca.html"],
  ["/es/s1", "/es/s1.html"],
  ["/es/topup-crc", "/es/topup-crc.html"],
  ["/es/metropcs", "/es/metropcs.html"],
  ["/es/tmobile-flexi", "/es/tmobile-flexi.html"],
  ["/es/topup-at", "/es/topup-at.html"],
  ["/es/boost", "/es/boost.html"],
  ["/es/h2o", "/es/h2o.html"],
  ["/es/lyca", "/es/lyca.html"],
  ["/es/net10", "/es/net10.html"],
  ["/es/tracfone", "/es/tracfone.html"],
  ["/es/ultra-mobile", "/es/ultra-mobile.html"],
  ["/es/straight-talk", "/es/straight-talk.html"],
  ["/es/verizon-wireless-flexi", "/es/verizon-wireless-flexi.html"],
  ["/es/metro-pcs", "/es/metropcs.html"],
  ["/es/tmobile", "/es/tmobile-flexi.html"],
  ["/es/bmobile", "/es/boost.html"],
  ["/es/pageplus", "/es/pageplus.html"],
  // GSC-DUP-1007: stale landing URLs go to the carrier page on the same host.
  ["/lp/metro", "/metropcs.html"],
  ["/lp/boost", "/boost.html"],
];

const TrackingCapture = () => {
  const location = useLocation();
  useEffect(() => {
    captureTrackingIdsFromUrl();
  }, [location.search]);
  usePresence();
  return null;
};

/** Spanish fallback: if no /es/* route matched, strip the `/es` prefix and redirect to English. */
const EsFallback = () => {
  const { pathname, search, hash } = useLocation();
  const stripped = pathname.replace(/^\/es(?=\/|$)/, "") || "/";
  return <Navigate to={`${stripped}${search}${hash}`} replace />;
};

/** Alias redirect that keeps the query string and hash (gclid/gbraid/wbraid/utm from Google Ads) on the target page. */
const AliasRedirect = ({ to }: { to: string }) => {
  const { search, hash } = useLocation();
  return <Navigate to={`${to}${search}${hash}`} replace />;
};

/** Removed carrier URL: mark noindex, then hard-redirect home (query string kept, fresh page head). */
const RemovedCarrierRedirect = ({ to }: { to: string }) => {
  useEffect(() => {
    let tag = document.querySelector('meta[name="robots"]');
    if (!tag) {
      tag = document.createElement("meta");
      tag.setAttribute("name", "robots");
      document.head.appendChild(tag);
    }
    tag.setAttribute("content", "noindex,follow");
    window.location.replace(`${to}${window.location.search}${window.location.hash}`);
  }, [to]);
  return null;
};

/** Friendly slug → canonical carrier slug mapping for legacy/marketing URLs. */
const SLUG_ALIASES: Record<string, string> = {
  cricket: "topup-crc",
  att: "topup-at",
  "at-t": "topup-at",
  "simple-mobile": "s1",
  simple: "s1",
  metro: "metropcs",
  "metro-pcs": "metropcs",
  tmobile: "tmobile-flexi",
  "t-mobile": "tmobile-flexi",
};

/** Catch-all:
 *  1) Legacy /{amount}-{slug}-prepaid-refill.html → LegacyAmountRedirect
 *  2) Generic /{slug}-espanol(.html)? or /{slug}-espanol/  → strip "-espanol" and redirect to /es/{slug}(.html)
 *  3) Otherwise render NotFound. */
const CatchAll = () => {
  const { pathname, search, hash } = useLocation();
  if (/^\/\d+-.+-prepaid-refill\.html$/i.test(pathname)) {
    return <LegacyAmountRedirect />;
  }
  // Match /<slug>-espanol or /<slug>-espanol.html with optional trailing slash
  const esp = pathname.match(/^\/(.+?)-espanol(\.html)?\/?$/i);
  if (esp) {
    const rawSlug = esp[1].toLowerCase();
    const slug = SLUG_ALIASES[rawSlug] || rawSlug;
    const ext = esp[2] || "";
    return <Navigate to={`/es/${slug}${ext}${search}${hash}`} replace />;
  }
  return <NotFound />;
};

const TrackQueueStarter = () => { useEffect(() => { startTrackQueue(); }, []); return null; }; // DB-OUTAGE-TRACK-1017
// ES-LANG-1023: on /es/go/* only, mark the document Spanish at runtime. Other routes are not touched.
const EsGoLang = () => { const { pathname } = useLocation(); useEffect(() => { try { if (/^\/es(\/|$|\.html)/.test(pathname)) document.documentElement.lang = "es"; } catch { /* ignore */ } }, [pathname]); return null; }; // ES-LANG-1023 // ES-LANG-1023b: all /es routes
// A11Y-WCAG-1201 A2: skip link = first Tab stop, visible on focus; moves focus to the page's <main> without changing the URL.
// A11Y-WCAG-1201-D2 R1: after a client-side route change, move the focus start point back to the top of the document so the skip link is the first Tab stop (no scroll, no visual change).
let a11yLastPath: string | null = null;
const useRouteFocusReset = (pathname: string) => { useEffect(() => { const prev = a11yLastPath; a11yLastPath = pathname; if (prev === null || prev === pathname) return; const b = document.body; const ae = document.activeElement as HTMLElement | null; if (ae && ae !== b && typeof ae.blur === "function") ae.blur(); const had = b.hasAttribute("tabindex"); if (!had) b.setAttribute("tabindex", "-1"); b.focus({ preventScroll: true }); if (!had) b.removeAttribute("tabindex"); }, [pathname]); }; // A11Y-WCAG-1201-D2 R1
const SkipLink = () => { const { pathname } = useLocation(); useRouteFocusReset(pathname); /* A11Y-WCAG-1201-D2 R1 */ const es = /^\/es(\/|$|\.html)/.test(pathname); return (<a href="#main" onClick={(e) => { const m = (document.getElementById("main") || document.querySelector("main")) as HTMLElement | null; if (!m) return; e.preventDefault(); if (!m.hasAttribute("tabindex")) { m.setAttribute("tabindex", "-1"); m.style.outline = "none"; } m.focus({ preventScroll: true }); m.scrollIntoView(); }} className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-[200] focus:rounded-md focus:bg-white focus:px-4 focus:py-2 focus:text-sm focus:font-bold focus:text-black focus:shadow-lg focus:outline-none focus:ring-2 focus:ring-black">{es ? "Saltar al contenido principal" : "Skip to main content"}</a>); }; // A11Y-WCAG-1201 A2
const App = () => (
  <AuthProvider>
    <BrowserRouter>
      <SkipLink />{/* A11Y-WCAG-1201 A2 */}
      <EsGoLang />{/* // ES-LANG-1023 */}
      <TrackingCapture />
      <TrackQueueStarter />
      <ScrollToTop />
      <CheckoutPrefetch />
      <CcpaBar />{/* CCPA-BANNER-1029: outside routes; internally excluded from checkout. */}
      <Suspense fallback={<RouteFallback />}>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/es" element={<Home />} />


        {/* Carrier pages — English + /es/ mirrors, plus /{slug}/pay aliases */}
        {carrierRoutes.flatMap((c) => {
          // Derive a clean slug from the canonical path: strip leading "/" and trailing ".html"
          const cleanSlug = c.path.replace(/^\//, "").replace(/\.html$/, "");
          const payPath = `/${cleanSlug}/pay`;
          const renderEn = (
            <DynamicCarrier
              carrierName={c.name}
              carrierSlug={c.slug}
              carrierId={c.carrierId}
              brandColor={c.brandColor}
              logo={c.logo}
            />
          );
          const renderEs = (
            <DynamicCarrier
              lang="es"
              carrierName={c.name}
              carrierSlug={c.slug}
              carrierId={c.carrierId}
              brandColor={c.brandColor}
              logo={c.logo}
            />
          );
          return [
            <Route key={`en-${c.path}`} path={c.path} element={renderEn} />,
            <Route key={`es-${c.path}`} path={`/es${c.path}`} element={renderEs} />,
            // /{slug}/pay aliases → redirect to canonical carrier page (avoid duplicate-content SEO flags)
            <Route key={`en-pay-${c.path}`} path={payPath} element={<AliasRedirect to={c.path} />} />,
            <Route key={`es-pay-${c.path}`} path={`/es${payPath}`} element={<AliasRedirect to={`/es${c.path}`} />} />,
          ];
        })}

        {/* Straight Talk — static hardcoded page (no backend carrier entry). */}
        <Route path="/straight-talk.html" element={<StraightTalk />} />
        <Route path="/es/straight-talk.html" element={<StraightTalk />} />
        <Route path="/straight-talk/pay" element={<AliasRedirect to="/straight-talk.html" />} />
        <Route path="/es/straight-talk/pay" element={<AliasRedirect to="/es/straight-talk.html" />} />

        {/* US Cellular — removed from the site (Oct 2026): every old URL goes to the home page (query string and hash kept). */}
        <Route path="/us-cellular" element={<AliasRedirect to="/" />} />
        <Route path="/us-cellular.html" element={<AliasRedirect to="/" />} />
        <Route path="/us-cellular/pay" element={<AliasRedirect to="/" />} />
        <Route path="/es/us-cellular" element={<AliasRedirect to="/es" />} />
        <Route path="/es/us-cellular.html" element={<AliasRedirect to="/es" />} />
        <Route path="/es/us-cellular/pay" element={<AliasRedirect to="/es" />} />

        {/* Verizon Wireless Flexi — reuses static Verizon.tsx (no backend carrier entry). */}
        <Route path="/verizon-wireless-flexi.html" element={<Verizon />} />
        <Route path="/es/verizon-wireless-flexi.html" element={<Verizon />} />
        <Route path="/verizon-wireless-flexi/pay" element={<AliasRedirect to="/verizon-wireless-flexi.html" />} />
        <Route path="/es/verizon-wireless-flexi/pay" element={<AliasRedirect to="/es/verizon-wireless-flexi.html" />} />

        {/* Legacy carrier URL aliases → canonical carrier pages */}
        <Route path="/verizon.html" element={<AliasRedirect to="/verizon" />} />
        <Route path="/es/verizon.html" element={<AliasRedirect to="/es/verizon" />} />
        <Route path="/tmobile.html" element={<AliasRedirect to="/tmobile-flexi.html" />} />
        <Route path="/es/tmobile.html" element={<AliasRedirect to="/es/tmobile-flexi.html" />} />
        <Route path="/bmobile.html" element={<AliasRedirect to="/boost.html" />} />
        <Route path="/es/bmobile.html" element={<AliasRedirect to="/es/boost.html" />} />
        {/* Total Wireless .html — render the page directly (no redirect) so gclid/utm params survive for Google Ads. */}
        <Route
          path="/total-wireless.html"
          element={
            <DynamicCarrier
              carrierName="Total Wireless"
              carrierSlug="total-wireless"
              carrierId={79}
              brandColor="hsl(200,70%,40%)"
            />
          }
        />
        <Route
          path="/es/total-wireless.html"
          element={
            <DynamicCarrier
              lang="es"
              carrierName="Total Wireless"
              carrierSlug="total-wireless"
              carrierId={79}
              brandColor="hsl(200,70%,40%)"
            />
          }
        />
        <Route path="/users/login" element={<AliasRedirect to="/login" />} />
        <Route path="/users/login/" element={<AliasRedirect to="/login" />} />
        <Route path="/es/users/login" element={<AliasRedirect to="/es/login" />} />


        {/* AT&T FirstNet — reuses static ATT.tsx (no backend carrier entry). */}
        <Route path="/att-firstnet" element={<ATT />} />
        <Route path="/es/att-firstnet" element={<ATT />} />
        <Route path="/att-firstnet/pay" element={<AliasRedirect to="/att-firstnet" />} />
        <Route path="/es/att-firstnet/pay" element={<AliasRedirect to="/es/att-firstnet" />} />

        {/* Legacy Google Ads landing URLs — keep working for crawlers/bots */}
        <Route path="/amount.php" element={<AmountRedirect />} />
        {/* H2O Wireless legacy/alt paths (handle both '+' and '-' separators) */}
        {(["/h2o-wireless", "/h2o+wireless", "/h2o-wireless/bill+payment", "/h2o-wireless/bill-payment", "/h2o+wireless/bill+payment"]).map((p) => ( // H2O-WIRELESS-CANONICAL-1105
          <Route key={p} path={p} element={<AliasRedirect to="/h2o.html" />} /> // H2O-WIRELESS-CANONICAL-1105
        ))}{/* H2O-WIRELESS-CANONICAL-1105 */}
        {/* PagePlus path-style alias */}
        <Route path="/pageplus" element={<AliasRedirect to="/pageplus.html" />} />
        {/* Metro PCS legacy alias → canonical /metropcs.html */}
        <Route path="/metro-pcs.html" element={<AliasRedirect to="/metropcs.html" />} />
        <Route path="/es/metro-pcs.html" element={<AliasRedirect to="/es/metropcs.html" />} />
        {/* Metro PCS guest/one-time payment landing — renders full Metro PCS content (no redirect) so Google Ads sees real content. */}
        <Route
          path="/guest-metro-pcs.html"
          element={
            <DynamicCarrier
              carrierName="Metro PCS"
              carrierSlug="metropcs"
              carrierId={38}
              brandColor="hsl(270,60%,32%)"
              logo={metroLogo}
              seoTitleOverride="Metro PCS Guest Payment — Pay Your Bill Online | CellPay"
              seoDescriptionOverride="Make a Metro by T-Mobile (Metro PCS) guest payment online. No login needed — enter your phone number, choose your 30-day plan, and pay securely."
              seoH1Override="Metro PCS Guest Payment — One-Time Payment, No login needed"
              seoIntroOverride="Pay your Metro by T-Mobile (Metro PCS) bill as a guest online. Enter your phone number, pick a 30-day plan, and check out securely. No login needed. Your payment posts to your line after checkout."
            />
          }
        />
        {/* Metro PCS guest landing, alternate URL used by Google Ads (was a 404). */}
        <Route
          path="/guest-metropcs.html"
          element={
            <DynamicCarrier
              carrierName="Metro PCS"
              carrierSlug="metropcs"
              carrierId={38}
              brandColor="hsl(270,60%,32%)"
              logo={metroLogo}
              seoTitleOverride="Metro PCS Guest Payment — Pay Your Bill Online | CellPay"
              seoDescriptionOverride="Make a Metro by T-Mobile (Metro PCS) guest payment online. No login needed — enter your phone number, choose your 30-day plan, and pay securely."
              seoH1Override="Metro PCS Guest Payment — One-Time Payment, No login needed"
              seoIntroOverride="Pay your Metro by T-Mobile (Metro PCS) bill as a guest online. Enter your phone number, pick a 30-day plan, and check out securely. No login needed. Your payment posts to your line after checkout."
            />
          }
        />
        {/* Boost Mobile guest landing used by Google Ads (was a 404). */}
        <Route
          path="/guest-boost.html"
          element={
            <DynamicCarrier
              carrierName="Boost Mobile"
              carrierSlug="boost"
              carrierId={36}
              brandColor="hsl(27,100%,50%)"
              logo={boostLogo}
              seoTitleOverride="Pay Your Boost Mobile Bill as a Guest"
              seoDescriptionOverride="Make a Boost Mobile guest payment online. No login needed — enter your phone number, choose your 30-day plan, and pay securely."
              seoH1Override="Pay Your Boost Mobile Bill as a Guest"
              seoIntroOverride="Pay your Boost Mobile bill as a guest online. Enter your phone number, pick a 30-day plan, and check out securely. No login needed. Your payment posts to your line after checkout."
            />
          }
        />
        {/* Guest/one-time payment landing pages — render full DynamicCarrier (no redirect) so Google Ads sees real content. */}
        <Route
          path="/guest-h2o.html"
          element={
            <DynamicCarrier
              carrierName="H2O Wireless"
              carrierSlug="h2o"
              carrierId={6}
              brandColor="hsl(195,85%,50%)"
              logo={h2oLogo}
              seoTitleOverride="H2O Wireless Guest Payment — One-Time Refill | CellPay"
              seoDescriptionOverride="Make an H2O Wireless guest payment online. No login needed — enter your phone number, choose your 30-day plan, and pay securely."
              seoH1Override="H2O Wireless Guest Payment — One-Time Refill, No login needed"
              seoIntroOverride="Pay your H2O Wireless bill as a guest online. Enter your phone number, pick a 30-day plan, and check out securely. No login needed. Your refill is sent to your line after payment."
            />
          }
        />
        <Route
          path="/guest-pageplus.html"
          element={
            <DynamicCarrier
              carrierName="Page Plus"
              carrierSlug="pageplus"
              carrierId={1}
              brandColor="hsl(0,70%,50%)"
              logo={pageplusLogo}
              seoTitleOverride="Page Plus Guest Payment — One-Time Refill | CellPay"
              seoDescriptionOverride="Make a Page Plus Cellular guest payment online. No login needed — enter your phone number, choose your 30-day plan, and pay securely."
              seoH1Override="Page Plus Guest Payment — One-Time Refill, No login needed"
              seoIntroOverride="Pay your Page Plus Cellular bill as a guest online. Enter your phone number, pick a 30-day plan, and check out securely. No login needed. Your refill is sent to your line after payment."
            />
          }
        />
        <Route
          path="/guest-simple-mobile.html"
          element={
            <DynamicCarrier
              carrierName="Simple Mobile"
              carrierSlug="s1"
              carrierId={15}
              brandColor="hsl(101,67%,44%)"
              logo={simpleMobileLogo}
              seoTitleOverride="Simple Mobile Guest Payment — Pay Your Bill, No Login | CellPay" // SIMPLE-PUSH-1023
              seoDescriptionOverride="Make a Simple Mobile guest payment online. No login needed — enter your phone number, choose your 30-day plan, and pay securely."
              seoH1Override="Simple Mobile Guest Payment — No Login Needed" // SIMPLE-PUSH-1023
              seoIntroOverride="Pay your Simple Mobile bill as a guest online. Enter your phone number, pick a 30-day plan, and check out securely. No login needed. Your payment is applied to your line after checkout." // SIMPLE-PUSH-1023
            />
          }
        />
        <Route
          path="/guest-net10.html"
          element={
            <DynamicCarrier
              carrierName="Net10 Wireless"
              carrierSlug="net10"
              carrierId={7}
              brandColor="hsl(195,100%,50%)"
              logo={net10Logo}
              seoTitleOverride="NET10 Wireless Guest Payment — One-Time Refill | CellPay"
              seoDescriptionOverride="Make a NET10 Wireless guest payment online. No login needed — enter your phone number, choose your 30-day plan, and pay securely."
              seoH1Override="NET10 Wireless Guest Payment — One-Time Refill, No login needed"
              seoIntroOverride="Pay your NET10 Wireless bill as a guest online. Enter your phone number, pick a 30-day plan, and check out securely. No login needed. Your refill is sent to your line after payment."
            />
          }
        />
        <Route
          path="/guest-lyca.html"
          element={
            <DynamicCarrier
              carrierName="Lyca Mobile"
              carrierSlug="lyca"
              carrierId={29}
              brandColor="hsl(220,50%,22%)"
              logo={lycaLogo}
              seoTitleOverride="Lycamobile Guest Payment — One-Time Refill | CellPay"
              seoDescriptionOverride="Make a Lycamobile guest payment online. No login needed — enter your phone number, choose your 30-day plan, and pay securely."
              seoH1Override="Lycamobile Guest Payment — One-Time Refill, No login needed"
              seoIntroOverride="Pay your Lycamobile bill as a guest online. Enter your phone number, pick a 30-day plan, and check out securely. No login needed. Your refill is sent to your line after payment."
            />
          }
        />

        {/* GO-1 / GO-1b / GO-2: dedicated ad landers. noindex, ads only, legal footer only. Clean + .html URLs. */}
        <Route
          path="/go/boost"
          element={
            <GoLander
              carrierName="Boost Mobile"
              carrierSlug="boost"
              carrierId={36}
              brandColor="hsl(27,100%,50%)"
              logo={boostLogo}
              h1="Pay Your Boost Mobile Bill as a Guest"
              title="Boost Mobile Guest Pay – Pay Your Phone Bill | CellPay"
              description="Boost Mobile guest pay: pay your Boost Mobile phone bill with just your phone number, no login. Make a Boost payment with debit or credit card. Service fee shown before you pay."
            />
          }
        />
        <Route
          path="/go/boost.html"
          element={
            <GoLander
              carrierName="Boost Mobile"
              carrierSlug="boost"
              carrierId={36}
              brandColor="hsl(27,100%,50%)"
              logo={boostLogo}
              h1="Pay Your Boost Mobile Bill as a Guest"
              title="Boost Mobile Guest Pay – Pay Your Phone Bill | CellPay"
              description="Boost Mobile guest pay: pay your Boost Mobile phone bill with just your phone number, no login. Make a Boost payment with debit or credit card. Service fee shown before you pay."
            />
          }
        />
        <Route
          path="/go/metro"
          element={
            <GoLander
              metroFirstScreen={true} // METRO-FIRSTSCREEN-1023b
              carrierName="Metro PCS"
              carrierSlug="metropcs"
              carrierId={38}
              brandColor="hsl(270,60%,32%)"
              logo={metroLogo}
              h1="Pay Your Metro Bill as a Guest — Just the Phone Number"
              title="MetroPCS Bill Payment Online — Pay as a Guest | CellPay" // METRO-LPX-1019
              description="Pay your Metro PCS bill online as a guest. Enter the Metro by T-Mobile phone number, pick a plan, pay with debit or credit card. Service fee shown before you pay."
            />
          }
        />
        <Route
          path="/go/metro.html"
          element={
            <GoLander
              metroFirstScreen={true} // METRO-FIRSTSCREEN-1023b
              carrierName="Metro PCS"
              carrierSlug="metropcs"
              carrierId={38}
              brandColor="hsl(270,60%,32%)"
              logo={metroLogo}
              h1="Pay Your Metro Bill as a Guest — Just the Phone Number"
              title="MetroPCS Bill Payment Online — Pay as a Guest | CellPay" // METRO-LPX-1019
              description="Pay your Metro PCS bill online as a guest. Enter the Metro by T-Mobile phone number, pick a plan, pay with debit or credit card. Service fee shown before you pay."
            />
          }
        />
        <Route
          path="/go/simple-mobile"
          element={
            <GoLander
              carrierName="Simple Mobile"
              carrierSlug="s1"
              carrierId={15}
              brandColor="hsl(101,67%,44%)"
              logo={simpleMobileLogo}
              h1="Pay Your Simple Mobile Bill Online"
              title="Pay Your Simple Mobile Bill Online | CellPay"
              description="Pay your Simple Mobile bill online. Enter the phone number, pick a plan, pay. No login. Low service fee shown before you pay."
              metroFirstScreen={true} // FIRSTSCREEN-PAY-EXTEND-1026
              firstScreenPhoneLabel="Enter Your Simple Mobile Phone Number" // FIRSTSCREEN-PAY-EXTEND-1026
              firstScreenCta="Pay Simple Mobile Bill" // FIRSTSCREEN-PAY-EXTEND-1026
            />
          }
        />
        <Route
          path="/go/simple-mobile.html"
          element={
            <GoLander
              carrierName="Simple Mobile"
              carrierSlug="s1"
              carrierId={15}
              brandColor="hsl(101,67%,44%)"
              logo={simpleMobileLogo}
              h1="Pay Your Simple Mobile Bill Online"
              title="Pay Your Simple Mobile Bill Online | CellPay"
              description="Pay your Simple Mobile bill online. Enter the phone number, pick a plan, pay. No login. Low service fee shown before you pay."
              metroFirstScreen={true} // FIRSTSCREEN-PAY-EXTEND-1026
              firstScreenPhoneLabel="Enter Your Simple Mobile Phone Number" // FIRSTSCREEN-PAY-EXTEND-1026
              firstScreenCta="Pay Simple Mobile Bill" // FIRSTSCREEN-PAY-EXTEND-1026
            />
          }
        />
        <Route
          path="/go/cricket"
          element={
            <GoLander
              carrierName="Cricket Wireless"
              carrierSlug="topup-crc"
              carrierId={45}
              brandColor="hsl(82,60%,42%)"
              logo={cricketLogo}
              h1="Pay Your Cricket Bill as a Guest"
              title="Pay Your Cricket Bill as a Guest | CellPay"
              description="Pay your Cricket Wireless bill as a guest. Enter the phone number, pick a plan, pay. Low service fee shown before you pay."
            />
          }
        />
        <Route
          path="/go/cricket.html"
          element={
            <GoLander
              carrierName="Cricket Wireless"
              carrierSlug="topup-crc"
              carrierId={45}
              brandColor="hsl(82,60%,42%)"
              logo={cricketLogo}
              h1="Pay Your Cricket Bill as a Guest"
              title="Pay Your Cricket Bill as a Guest | CellPay"
              description="Pay your Cricket Wireless bill as a guest. Enter the phone number, pick a plan, pay. Low service fee shown before you pay."
            />
          }
        />
        <Route
          path="/go/att"
          element={
            <GoLander
              carrierName="AT&T Prepaid"
              carrierSlug="topup-at"
              carrierId={3}
              brandColor="hsl(196,100%,44%)"
              logo={attLogo}
              h1="AT&T Prepaid Pay My Bill, No Login Needed" // ATT-LP-QS-1114 // SPEC-ATT-GO-LP-1030 // GO-ATT-HEAD-MATCH-1124
              title="AT&T Prepaid Pay My Bill – Pay Online, No Login | CellPay" // SPEC-ATT-GO-LP-1030
              description="AT&T Prepaid pay my bill online: enter the phone number, pick the amount, pay. No login. Service fee shown before you pay." // SPEC-ATT-GO-LP-1030
            />
          }
        />
        <Route
          path="/go/att.html"
          element={
            <GoLander
              carrierName="AT&T Prepaid"
              carrierSlug="topup-at"
              carrierId={3}
              brandColor="hsl(196,100%,44%)"
              logo={attLogo}
              h1="AT&T Prepaid Pay My Bill, No Login Needed" // ATT-LP-QS-1114 // SPEC-ATT-GO-LP-1030 // GO-ATT-HEAD-MATCH-1124
              title="AT&T Prepaid Pay My Bill – Pay Online, No Login | CellPay" // SPEC-ATT-GO-LP-1030
              description="AT&T Prepaid pay my bill online: enter the phone number, pick the amount, pay. No login. Service fee shown before you pay." // SPEC-ATT-GO-LP-1030
            />
          }
        />
        <Route
          path="/go/ultra"
          element={
            <GoLander
              carrierName="Ultra Mobile"
              carrierSlug="ultra-mobile"
              carrierId={25}
              brandColor="hsl(270,50%,40%)"
              logo={ultraLogo}
              h1="Pay Your Ultra Mobile Bill Online"
              title="Pay Your Ultra Mobile Bill Online | CellPay"
              description="Pay your Ultra Mobile bill online. Enter the phone number, pick a plan, pay. No login. Low service fee shown before you pay."
            />
          }
        />
        <Route
          path="/go/ultra.html"
          element={
            <GoLander
              carrierName="Ultra Mobile"
              carrierSlug="ultra-mobile"
              carrierId={25}
              brandColor="hsl(270,50%,40%)"
              logo={ultraLogo}
              h1="Pay Your Ultra Mobile Bill Online"
              title="Pay Your Ultra Mobile Bill Online | CellPay"
              description="Pay your Ultra Mobile bill online. Enter the phone number, pick a plan, pay. No login. Low service fee shown before you pay."
            />
          }
        />

        {/* GO-1b / GO-2: ES ad landers. Fully Spanish UI. noindex. No Total Wireless. */}
        <Route
          path="/es/go/metro"
          element={
            <GoLander
              metroFirstScreen={true} // METRO-FIRSTSCREEN-1023b
              lang="es"
              carrierName="Metro PCS"
              carrierSlug="metropcs"
              carrierId={38}
              brandColor="hsl(270,60%,32%)"
              logo={metroLogo}
              h1="Pague su factura de Metro como invitado — solo con el número de teléfono"
              title="Pagar Metro PCS en línea como invitado | CellPay" // METRO-LPX-1019
              description="Pague su factura de Metro PCS en línea como invitado. Ingrese el número de Metro by T-Mobile, elija el plan y pague con tarjeta de débito o crédito. La tarifa de servicio se muestra antes de pagar."
            />
          }
        />
        <Route
          path="/es/go/metro.html"
          element={
            <GoLander
              metroFirstScreen={true} // METRO-FIRSTSCREEN-1023b
              lang="es"
              carrierName="Metro PCS"
              carrierSlug="metropcs"
              carrierId={38}
              brandColor="hsl(270,60%,32%)"
              logo={metroLogo}
              h1="Pague su factura de Metro como invitado — solo con el número de teléfono"
              title="Pagar Metro PCS en línea como invitado | CellPay" // METRO-LPX-1019
              description="Pague su factura de Metro PCS en línea como invitado. Ingrese el número de Metro by T-Mobile, elija el plan y pague con tarjeta de débito o crédito. La tarifa de servicio se muestra antes de pagar."
            />
          }
        />
        <Route
          path="/es/go/boost"
          element={
            <GoLander
              lang="es"
              carrierName="Boost Mobile"
              carrierSlug="boost"
              carrierId={36}
              brandColor="hsl(27,100%,50%)"
              logo={boostLogo}
              h1="Pague su factura de Boost como invitado"
              title="Pague su factura de Boost como invitado | CellPay"
              description="Pague su factura de Boost Mobile como invitado. Solo su número de teléfono, sin iniciar sesión. Tarjeta de débito o crédito. Cargo por servicio mostrado antes de pagar."
            />
          }
        />
        <Route
          path="/es/go/boost.html"
          element={
            <GoLander
              lang="es"
              carrierName="Boost Mobile"
              carrierSlug="boost"
              carrierId={36}
              brandColor="hsl(27,100%,50%)"
              logo={boostLogo}
              h1="Pague su factura de Boost como invitado"
              title="Pague su factura de Boost como invitado | CellPay"
              description="Pague su factura de Boost Mobile como invitado. Solo su número de teléfono, sin iniciar sesión. Tarjeta de débito o crédito. Cargo por servicio mostrado antes de pagar."
            />
          }
        />
        <Route
          path="/es/go/cricket"
          element={ // CRICKET-BROAD-COPY-1020
            <GoLander
              lang="es"
              carrierName="Cricket Wireless"
              carrierSlug="topup-crc"
              carrierId={45}
              brandColor="hsl(82,60%,42%)"
              logo={cricketLogo}
              h1={"Pagar Cricket en línea o por teléfono — con tarjeta, sin iniciar sesión" /* ES-PAGAR-CRICKET-1025 */}
              title={"Pagar Cricket en línea o por teléfono | CellPay" /* ES-PAGAR-CRICKET-1025 */}
              description={"Pagar Cricket en línea o por teléfono, en español. Sin cuenta. Escriba su número, elija su plan y pague con tarjeta." /* ES-PAGAR-CRICKET-1025 */}
            />
          }
        />
        <Route
          path="/es/go/cricket.html"
          element={ // CRICKET-BROAD-COPY-1020
            <GoLander
              lang="es"
              carrierName="Cricket Wireless"
              carrierSlug="topup-crc"
              carrierId={45}
              brandColor="hsl(82,60%,42%)"
              logo={cricketLogo}
              h1={"Pagar Cricket en línea o por teléfono — con tarjeta, sin iniciar sesión" /* ES-PAGAR-CRICKET-1025 */}
              title={"Pagar Cricket en línea o por teléfono | CellPay" /* ES-PAGAR-CRICKET-1025 */}
              description={"Pagar Cricket en línea o por teléfono, en español. Sin cuenta. Escriba su número, elija su plan y pague con tarjeta." /* ES-PAGAR-CRICKET-1025 */}
            />
          }
        />

        {/* GO-ES-ST Batch A: EN + ES Straight Talk ad landers (keep legacy /straight-talk.html). */}
        <Route
          path="/go/straight-talk"
          element={
            <GoLander
              carrierName="Straight Talk"
              carrierSlug="straight-talk"
              carrierId={333370}
              brandColor="hsl(72,74%,44%)"
              logo={straightTalkLogo}
              h1="Pay Your Straight Talk Bill Online"
              title="Pay Your Straight Talk Bill Online | CellPay"
              description="Pay your Straight Talk bill online. No login. Pay for anyone. Low service fee shown before you pay."
            />
          }
        />
        <Route
          path="/go/straight-talk.html"
          element={
            <GoLander
              carrierName="Straight Talk"
              carrierSlug="straight-talk"
              carrierId={333370}
              brandColor="hsl(72,74%,44%)"
              logo={straightTalkLogo}
              h1="Pay Your Straight Talk Bill Online"
              title="Pay Your Straight Talk Bill Online | CellPay"
              description="Pay your Straight Talk bill online. No login. Pay for anyone. Low service fee shown before you pay."
            />
          }
        />
        <Route
          path="/es/go/straight-talk"
          element={
            <GoLander
              lang="es"
              carrierName="Straight Talk"
              carrierSlug="straight-talk"
              carrierId={333370}
              brandColor="hsl(72,74%,44%)"
              logo={straightTalkLogo}
              h1="Pague Straight Talk en línea"
              title="Pague Straight Talk en línea | CellPay"
              description="Pague su Straight Talk en línea. Sin cuenta. Escriba el número, elija el plan y pague. Cargo por servicio bajo, mostrado antes de pagar."
            />
          }
        />
        <Route
          path="/es/go/straight-talk.html"
          element={
            <GoLander
              lang="es"
              carrierName="Straight Talk"
              carrierSlug="straight-talk"
              carrierId={333370}
              brandColor="hsl(72,74%,44%)"
              logo={straightTalkLogo}
              h1="Pague Straight Talk en línea"
              title="Pague Straight Talk en línea | CellPay"
              description="Pague su Straight Talk en línea. Sin cuenta. Escriba el número, elija el plan y pague. Cargo por servicio bajo, mostrado antes de pagar."
            />
          }
        />

        {/* GO-ES-SM: ES Simple Mobile ad lander (/es/go/simple-mobile). */}
        <Route
          path="/es/go/simple-mobile"
          element={
            <GoLander
              lang="es"
              carrierName="Simple Mobile"
              carrierSlug="s1"
              carrierId={15}
              brandColor="hsl(101,67%,44%)"
              logo={simpleMobileLogo}
              h1="Pague Simple Mobile en línea"
              title="Pague Simple Mobile en línea | CellPay"
              description="Pague su Simple Mobile en línea. Sin cuenta. Escriba el número, elija el plan y pague. Cargo por servicio bajo, mostrado antes de pagar."
              metroFirstScreen={true} // FIRSTSCREEN-PAY-EXTEND-1026
              firstScreenPhoneLabel="Ingrese su número de teléfono de Simple Mobile" // FIRSTSCREEN-PAY-EXTEND-1026
              firstScreenCta="Pague su factura de Simple Mobile" // FIRSTSCREEN-PAY-EXTEND-1026
            />
          }
        />
        <Route
          path="/es/go/simple-mobile.html"
          element={
            <GoLander
              lang="es"
              carrierName="Simple Mobile"
              carrierSlug="s1"
              carrierId={15}
              brandColor="hsl(101,67%,44%)"
              logo={simpleMobileLogo}
              h1="Pague Simple Mobile en línea"
              title="Pague Simple Mobile en línea | CellPay"
              description="Pague su Simple Mobile en línea. Sin cuenta. Escriba el número, elija el plan y pague. Cargo por servicio bajo, mostrado antes de pagar."
              metroFirstScreen={true} // FIRSTSCREEN-PAY-EXTEND-1026
              firstScreenPhoneLabel="Ingrese su número de teléfono de Simple Mobile" // FIRSTSCREEN-PAY-EXTEND-1026
              firstScreenCta="Pague su factura de Simple Mobile" // FIRSTSCREEN-PAY-EXTEND-1026
            />
          }
        />

        {/* GO-ES-ULTRA: ES Ultra Mobile ad lander (/es/go/ultra). */}
        <Route
          path="/es/go/ultra"
          element={
            <GoLander
              lang="es"
              carrierName="Ultra Mobile"
              carrierSlug="ultra-mobile"
              carrierId={25}
              brandColor="hsl(270,50%,40%)"
              logo={ultraLogo}
              h1="Pague Ultra Mobile en línea"
              title="Pague Ultra Mobile en línea | CellPay"
              description="Pague su Ultra Mobile en línea. Sin cuenta. Escriba el número, elija el plan y pague. Cargo por servicio bajo, mostrado antes de pagar."
            />
          }
        />
        <Route
          path="/es/go/ultra.html"
          element={
            <GoLander
              lang="es"
              carrierName="Ultra Mobile"
              carrierSlug="ultra-mobile"
              carrierId={25}
              brandColor="hsl(270,50%,40%)"
              logo={ultraLogo}
              h1="Pague Ultra Mobile en línea"
              title="Pague Ultra Mobile en línea | CellPay"
              description="Pague su Ultra Mobile en línea. Sin cuenta. Escriba el número, elija el plan y pague. Cargo por servicio bajo, mostrado antes de pagar."
            />
          }
        />

        {/* GO-ES-LYCA: ES Lyca Mobile ad lander (/es/go/lyca). */}
        <Route
          path="/es/go/lyca"
          element={
            <GoLander
              lang="es"
              carrierName="Lyca Mobile"
              carrierSlug="lyca"
              carrierId={29}
              brandColor="hsl(220,50%,22%)"
              logo={lycaLogo}
              h1="Pague Lyca Mobile en línea"
              title="Pague Lyca Mobile en línea | CellPay"
              description="Pague su Lyca Mobile en línea. Sin cuenta. Escriba el número, elija el plan y pague. Cargo por servicio bajo, mostrado antes de pagar."
            />
          }
        />
        <Route
          path="/es/go/lyca.html"
          element={
            <GoLander
              lang="es"
              carrierName="Lyca Mobile"
              carrierSlug="lyca"
              carrierId={29}
              brandColor="hsl(220,50%,22%)"
              logo={lycaLogo}
              h1="Pague Lyca Mobile en línea"
              title="Pague Lyca Mobile en línea | CellPay"
              description="Pague su Lyca Mobile en línea. Sin cuenta. Escriba el número, elija el plan y pague. Cargo por servicio bajo, mostrado antes de pagar."
            />
          }
        />

        {/* GO-ES-H2O: ES H2O Wireless ad lander (/es/go/h2o). */}
        <Route
          path="/es/go/h2o"
          element={
            <GoLander
              lang="es"
              carrierName="H2O Wireless"
              carrierSlug="h2o"
              carrierId={6}
              brandColor="hsl(195,85%,50%)"
              logo={h2oLogo}
              h1="Pague H2O Wireless en línea"
              title="Pague H2O Wireless en línea | CellPay"
              description="Pague su H2O Wireless en línea. Sin cuenta. Escriba el número, elija el plan y pague. Cargo por servicio bajo, mostrado antes de pagar."
            />
          }
        />
        <Route
          path="/es/go/h2o.html"
          element={
            <GoLander
              lang="es"
              carrierName="H2O Wireless"
              carrierSlug="h2o"
              carrierId={6}
              brandColor="hsl(195,85%,50%)"
              logo={h2oLogo}
              h1="Pague H2O Wireless en línea"
              title="Pague H2O Wireless en línea | CellPay"
              description="Pague su H2O Wireless en línea. Sin cuenta. Escriba el número, elija el plan y pague. Cargo por servicio bajo, mostrado antes de pagar."
            />
          }
        />

        {/* GO-ES-NET10: ES Net10 Wireless ad lander (/es/go/net10). */}
        <Route
          path="/es/go/net10"
          element={
            <GoLander
              lang="es"
              carrierName="Net10 Wireless"
              carrierSlug="net10"
              carrierId={7}
              brandColor="hsl(195,100%,50%)"
              logo={net10Logo}
              h1="Pague Net10 en línea"
              title="Pague Net10 en línea | CellPay"
              description="Pague su Net10 en línea. Sin cuenta. Escriba el número, elija el plan y pague. Cargo por servicio bajo, mostrado antes de pagar."
            />
          }
        />
        <Route
          path="/es/go/net10.html"
          element={
            <GoLander
              lang="es"
              carrierName="Net10 Wireless"
              carrierSlug="net10"
              carrierId={7}
              brandColor="hsl(195,100%,50%)"
              logo={net10Logo}
              h1="Pague Net10 en línea"
              title="Pague Net10 en línea | CellPay"
              description="Pague su Net10 en línea. Sin cuenta. Escriba el número, elija el plan y pague. Cargo por servicio bajo, mostrado antes de pagar."
            />
          }
        />

        {/* GO-ES-ATT: ES AT&T Prepaid ad lander (/es/go/att). */}
        <Route
          path="/es/go/att"
          element={
            <GoLander
              lang="es"
              carrierName="AT&T Prepaid"
              carrierSlug="topup-at"
              carrierId={3}
              brandColor="hsl(196,100%,44%)"
              logo={attLogo}
              h1="Pague AT&T Prepaid en línea"
              title="Pague AT&T Prepaid en línea | CellPay"
              description="Pague su AT&T Prepago en línea. Sin cuenta. Escriba el número, elija el monto y pague. Cargo por servicio bajo, mostrado antes de pagar." // SPEC-GO-ES-RECARGA-1110
            />
          }
        />
        <Route
          path="/es/go/att.html"
          element={
            <GoLander
              lang="es"
              carrierName="AT&T Prepaid"
              carrierSlug="topup-at"
              carrierId={3}
              brandColor="hsl(196,100%,44%)"
              logo={attLogo}
              h1="Pague AT&T Prepaid en línea"
              title="Pague AT&T Prepaid en línea | CellPay"
              description="Pague su AT&T Prepago en línea. Sin cuenta. Escriba el número, elija el monto y pague. Cargo por servicio bajo, mostrado antes de pagar." // SPEC-GO-ES-RECARGA-1110
            />
          }
        />

                {/* GO-EN-MISSING: EN Net10 Wireless ad lander (/go/net10). */}
        <Route
          path="/go/net10"
          element={
            <GoLander
              carrierName="Net10 Wireless"
              carrierSlug="net10"
              carrierId={7}
              brandColor="hsl(195,100%,50%)"
              logo={net10Logo}
              h1="Pay Your Net10 Bill Online"
              title="Pay Your Net10 Bill Online | CellPay"
              description="Pay your Net10 bill online. No login. Pay for anyone. Enter the phone number, pick a plan, pay. Low service fee shown before you pay."
            />
          }
        />
        <Route
          path="/go/net10.html"
          element={
            <GoLander
              carrierName="Net10 Wireless"
              carrierSlug="net10"
              carrierId={7}
              brandColor="hsl(195,100%,50%)"
              logo={net10Logo}
              h1="Pay Your Net10 Bill Online"
              title="Pay Your Net10 Bill Online | CellPay"
              description="Pay your Net10 bill online. No login. Pay for anyone. Enter the phone number, pick a plan, pay. Low service fee shown before you pay."
            />
          }
        />
        {/* GO-EN-MISSING: EN H2O Wireless ad lander (/go/h2o). */}
        <Route
          path="/go/h2o"
          element={
            <GoLander
              carrierName="H2O Wireless"
              carrierSlug="h2o"
              carrierId={6}
              brandColor="hsl(195,85%,50%)"
              logo={h2oLogo}
              h1="Pay Your H2O Wireless Bill Online"
              title="Pay Your H2O Wireless Bill Online | CellPay"
              description="H2O payment online: pay your H2O Wireless bill with no login. Pay for anyone. Enter the phone number, pick a plan, pay. Low service fee shown before you pay."
            />
          }
        />
        <Route
          path="/go/h2o.html"
          element={
            <GoLander
              carrierName="H2O Wireless"
              carrierSlug="h2o"
              carrierId={6}
              brandColor="hsl(195,85%,50%)"
              logo={h2oLogo}
              h1="Pay Your H2O Wireless Bill Online"
              title="Pay Your H2O Wireless Bill Online | CellPay"
              description="H2O payment online: pay your H2O Wireless bill with no login. Pay for anyone. Enter the phone number, pick a plan, pay. Low service fee shown before you pay."
            />
          }
        />
        {/* GO-EN-MISSING: EN Lyca Mobile ad lander (/go/lyca). */}
        <Route
          path="/go/lyca"
          element={
            <GoLander
              carrierName="Lyca Mobile"
              carrierSlug="lyca"
              carrierId={29}
              brandColor="hsl(220,50%,22%)"
              logo={lycaLogo}
              h1="Pay Your Lyca Mobile Bill Online"
              title="Pay Your Lyca Mobile Bill Online | CellPay"
              description="Pay your Lyca Mobile bill online. No login. Pay for anyone. Enter the phone number, pick a plan, pay. Low service fee shown before you pay."
            />
          }
        />
        <Route
          path="/go/lyca.html"
          element={
            <GoLander
              carrierName="Lyca Mobile"
              carrierSlug="lyca"
              carrierId={29}
              brandColor="hsl(220,50%,22%)"
              logo={lycaLogo}
              h1="Pay Your Lyca Mobile Bill Online"
              title="Pay Your Lyca Mobile Bill Online | CellPay"
              description="Pay your Lyca Mobile bill online. No login. Pay for anyone. Enter the phone number, pick a plan, pay. Low service fee shown before you pay."
            />
          }
        />
        {/* GO-EN-MISSING: EN T-Mobile ad lander (/go/tmobile). */}
        <Route
          path="/go/tmobile"
          element={
            <GoLander
              carrierName="T-Mobile"
              carrierSlug="tmobile"
              carrierId={43}
              brandColor="hsl(330,100%,45%)"
              logo={tmobileLogo}
              h1="Pay Your T-Mobile Prepaid Bill as a Guest"
              title="Pay My T-Mobile Prepaid Bill as a Guest | CellPay"
              description="Pay your T-Mobile bill as a guest with just the phone number. No sign-in, no account. Debit or credit card. Service fee shown before you pay."
            />
          }
        />
        <Route
          path="/go/tmobile.html"
          element={
            <GoLander
              carrierName="T-Mobile"
              carrierSlug="tmobile"
              carrierId={43}
              brandColor="hsl(330,100%,45%)"
              logo={tmobileLogo}
              h1="Pay Your T-Mobile Prepaid Bill as a Guest"
              title="Pay My T-Mobile Prepaid Bill as a Guest | CellPay"
              description="Pay your T-Mobile bill as a guest with just the phone number. No sign-in, no account. Debit or credit card. Service fee shown before you pay."
            />
          }
        />
        {/* GO-EN-MISSING: EN Verizon Wireless Prepaid ad lander (/go/verizon). */}
        <Route
          path="/go/verizon"
          element={
            <GoLander
              carrierName="Verizon Wireless Prepaid"
              carrierSlug="verizon"
              carrierId={14}
              brandColor="hsl(0,100%,45%)"
              logo={verizonLogo}
              h1="Pay Your Verizon Prepaid Bill Online"
              title="Pay Your Verizon Prepaid Bill Online | CellPay"
              description="Pay your Verizon Prepaid bill online. Guest OK — enter the phone number, pick the amount, pay. Low service fee shown before you pay." /* // SPEC-GO-EN-REFILL-1110 */
            />
          }
        />
        <Route
          path="/go/verizon.html"
          element={
            <GoLander
              carrierName="Verizon Wireless Prepaid"
              carrierSlug="verizon"
              carrierId={14}
              brandColor="hsl(0,100%,45%)"
              logo={verizonLogo}
              h1="Pay Your Verizon Prepaid Bill Online"
              title="Pay Your Verizon Prepaid Bill Online | CellPay"
              description="Pay your Verizon Prepaid bill online. Guest OK — enter the phone number, pick the amount, pay. Low service fee shown before you pay." /* // SPEC-GO-EN-REFILL-1110 */
            />
          }
        />

        {/* GO-LANDERS-1007: ES T-Mobile ad lander (/es/go/tmobile). */}
        <Route
          path="/es/go/tmobile"
          element={
            <GoLander
              lang="es"
              carrierName="T-Mobile"
              carrierSlug="tmobile"
              carrierId={43}
              brandColor="hsl(330,100%,45%)"
              logo={tmobileLogo}
              h1="Pagar T-Mobile en línea — Pague su factura como invitado"
              title="Pagar T-Mobile en línea: su factura como invitado | CellPay"
              description="T-Mobile: pagar factura en línea como invitado. Solo el número de teléfono, sin iniciar sesión. Tarjeta de débito o crédito. Cargo por servicio mostrado antes de pagar."
              metroFirstScreen={true} // FIRSTSCREEN-PAY-EXTEND-1026
              firstScreenPhoneLabel="Ingrese su número de teléfono de T-Mobile" // FIRSTSCREEN-PAY-EXTEND-1026
              firstScreenCta="Pague su factura de T-Mobile" // FIRSTSCREEN-PAY-EXTEND-1026
            />
          }
        />
        <Route
          path="/es/go/tmobile.html"
          element={
            <GoLander
              lang="es"
              carrierName="T-Mobile"
              carrierSlug="tmobile"
              carrierId={43}
              brandColor="hsl(330,100%,45%)"
              logo={tmobileLogo}
              h1="Pagar T-Mobile en línea — Pague su factura como invitado"
              title="Pagar T-Mobile en línea: su factura como invitado | CellPay"
              description="T-Mobile: pagar factura en línea como invitado. Solo el número de teléfono, sin iniciar sesión. Tarjeta de débito o crédito. Cargo por servicio mostrado antes de pagar."
              metroFirstScreen={true} // FIRSTSCREEN-PAY-EXTEND-1026
              firstScreenPhoneLabel="Ingrese su número de teléfono de T-Mobile" // FIRSTSCREEN-PAY-EXTEND-1026
              firstScreenCta="Pague su factura de T-Mobile" // FIRSTSCREEN-PAY-EXTEND-1026
            />
          }
        />
        {/* GO-LANDERS-1007: ES Verizon Prepaid ad lander (/es/go/verizon). */}
        <Route
          path="/es/go/verizon"
          element={
            <GoLander
              lang="es"
              carrierName="Verizon Wireless Prepaid"
              carrierSlug="verizon"
              carrierId={14}
              brandColor="hsl(0,100%,45%)"
              logo={verizonLogo}
              h1="Pague Verizon Prepaid en línea"
              title="Pague Verizon Prepaid en línea | CellPay"
              description="Pague su Verizon Prepago en línea. Sin cuenta. Escriba el número, elija el monto y pague. Cargo por servicio bajo, mostrado antes de pagar." // SPEC-GO-ES-RECARGA-1110
            />
          }
        />
        <Route
          path="/es/go/verizon.html"
          element={
            <GoLander
              lang="es"
              carrierName="Verizon Wireless Prepaid"
              carrierSlug="verizon"
              carrierId={14}
              brandColor="hsl(0,100%,45%)"
              logo={verizonLogo}
              h1="Pague Verizon Prepaid en línea"
              title="Pague Verizon Prepaid en línea | CellPay"
              description="Pague su Verizon Prepago en línea. Sin cuenta. Escriba el número, elija el monto y pague. Cargo por servicio bajo, mostrado antes de pagar." // SPEC-GO-ES-RECARGA-1110
            />
          }
        />

        {/* GO-LANDERS-1007: EN Page Plus ad lander (/go/pageplus). */}
        <Route
          path="/go/pageplus"
          element={
            <GoLander
              carrierName="Page Plus"
              carrierSlug="pageplus"
              carrierId={1}
              brandColor="hsl(0,70%,50%)"
              logo={pageplusLogo}
              h1="Pay Your Page Plus Bill Online"
              title="Pay Your Page Plus Bill Online | CellPay"
              description="Pay your Page Plus bill online. No login. Pay for anyone. Enter the phone number, pick a plan, pay. Low service fee shown before you pay."
            />
          }
        />
        <Route
          path="/go/pageplus.html"
          element={
            <GoLander
              carrierName="Page Plus"
              carrierSlug="pageplus"
              carrierId={1}
              brandColor="hsl(0,70%,50%)"
              logo={pageplusLogo}
              h1="Pay Your Page Plus Bill Online"
              title="Pay Your Page Plus Bill Online | CellPay"
              description="Pay your Page Plus bill online. No login. Pay for anyone. Enter the phone number, pick a plan, pay. Low service fee shown before you pay."
            />
          }
        />
        {/* GO-LANDERS-1007: EN Total Wireless ad lander (/go/totalwireless). */}
        <Route
          path="/go/totalwireless"
          element={
            <GoLander
              carrierName="Total Wireless"
              carrierSlug="total-wireless"
              carrierId={79}
              brandColor="hsl(200,70%,40%)"
              h1="Pay Your Total Wireless Bill Online"
              title="Pay Your Total Wireless Bill Online | CellPay"
              description="Pay your Total Wireless bill online. No login. Pay for anyone. Enter the phone number, pick a plan, pay. Low service fee shown before you pay."
            />
          }
        />
        <Route
          path="/go/totalwireless.html"
          element={
            <GoLander
              carrierName="Total Wireless"
              carrierSlug="total-wireless"
              carrierId={79}
              brandColor="hsl(200,70%,40%)"
              h1="Pay Your Total Wireless Bill Online"
              title="Pay Your Total Wireless Bill Online | CellPay"
              description="Pay your Total Wireless bill online. No login. Pay for anyone. Enter the phone number, pick a plan, pay. Low service fee shown before you pay."
            />
          }
        />
        {/* GO-LANDERS-1007: EN Tracfone ad lander (/go/tracfone). */}
        <Route
          path="/go/tracfone"
          element={
            <GoLander
              carrierName="Tracfone"
              carrierSlug="tracfone"
              carrierId={10}
              brandColor="hsl(230,70%,30%)"
              logo={tracfoneLogo}
              h1="Pay Your Tracfone Bill Online"
              title="Tracfone Refill Online – Pay Your Tracfone Bill | CellPay"
              description="Tracfone refill online: pay your Tracfone bill or add airtime. No login. Pay for anyone. Enter the phone number, pick a plan, pay. Low service fee shown before you pay."
            />
          }
        />
        <Route
          path="/go/tracfone.html"
          element={
            <GoLander
              carrierName="Tracfone"
              carrierSlug="tracfone"
              carrierId={10}
              brandColor="hsl(230,70%,30%)"
              logo={tracfoneLogo}
              h1="Pay Your Tracfone Bill Online"
              title="Tracfone Refill Online – Pay Your Tracfone Bill | CellPay"
              description="Tracfone refill online: pay your Tracfone bill or add airtime. No login. Pay for anyone. Enter the phone number, pick a plan, pay. Low service fee shown before you pay."
            />
          }
        />
        {/* GO-LANDERS-1007: ES Page Plus ad lander (/es/go/pageplus). */}
        <Route
          path="/es/go/pageplus"
          element={
            <GoLander
              lang="es"
              carrierName="Page Plus"
              carrierSlug="pageplus"
              carrierId={1}
              brandColor="hsl(0,70%,50%)"
              logo={pageplusLogo}
              h1="Pague Page Plus en línea"
              title="Pague Page Plus en línea | CellPay"
              description="Pague su Page Plus en línea. Sin cuenta. Escriba el número, elija el plan y pague. Cargo por servicio bajo, mostrado antes de pagar."
            />
          }
        />
        <Route
          path="/es/go/pageplus.html"
          element={
            <GoLander
              lang="es"
              carrierName="Page Plus"
              carrierSlug="pageplus"
              carrierId={1}
              brandColor="hsl(0,70%,50%)"
              logo={pageplusLogo}
              h1="Pague Page Plus en línea"
              title="Pague Page Plus en línea | CellPay"
              description="Pague su Page Plus en línea. Sin cuenta. Escriba el número, elija el plan y pague. Cargo por servicio bajo, mostrado antes de pagar."
            />
          }
        />
        {/* GO-LANDERS-1007: ES Total Wireless ad lander (/es/go/totalwireless). */}
        <Route
          path="/es/go/totalwireless"
          element={
            <GoLander
              lang="es"
              carrierName="Total Wireless"
              carrierSlug="total-wireless"
              carrierId={79}
              brandColor="hsl(200,70%,40%)"
              h1="Pague Total Wireless en línea"
              title="Pague Total Wireless en línea | CellPay"
              description="Pague su Total Wireless en línea. Sin cuenta. Escriba el número, elija el plan y pague. Cargo por servicio bajo, mostrado antes de pagar."
            />
          }
        />
        <Route
          path="/es/go/totalwireless.html"
          element={
            <GoLander
              lang="es"
              carrierName="Total Wireless"
              carrierSlug="total-wireless"
              carrierId={79}
              brandColor="hsl(200,70%,40%)"
              h1="Pague Total Wireless en línea"
              title="Pague Total Wireless en línea | CellPay"
              description="Pague su Total Wireless en línea. Sin cuenta. Escriba el número, elija el plan y pague. Cargo por servicio bajo, mostrado antes de pagar."
            />
          }
        />
        {/* GO-LANDERS-1007: ES Tracfone ad lander (/es/go/tracfone). */}
        <Route
          path="/es/go/tracfone"
          element={
            <GoLander
              lang="es"
              carrierName="Tracfone"
              carrierSlug="tracfone"
              carrierId={10}
              brandColor="hsl(230,70%,30%)"
              logo={tracfoneLogo}
              h1="Pague Tracfone en línea"
              title="Pague Tracfone en línea | CellPay"
              description="Pague su Tracfone en línea. Sin cuenta. Escriba el número, elija el plan y pague. Cargo por servicio bajo, mostrado antes de pagar."
            />
          }
        />
        <Route
          path="/es/go/tracfone.html"
          element={
            <GoLander
              lang="es"
              carrierName="Tracfone"
              carrierSlug="tracfone"
              carrierId={10}
              brandColor="hsl(230,70%,30%)"
              logo={tracfoneLogo}
              h1="Pague Tracfone en línea"
              title="Pague Tracfone en línea | CellPay"
              description="Pague su Tracfone en línea. Sin cuenta. Escriba el número, elija el plan y pague. Cargo por servicio bajo, mostrado antes de pagar."
            />
          }
        />

        {/* Removed carriers (Red Pocket, Xbox, Movistar) — noindex + redirect to the home page. */}
        {REMOVED_CARRIER_PATHS.flatMap((p) => [
          <Route key={`removed-${p}`} path={p} element={<RemovedCarrierRedirect to="/" />} />,
          <Route key={`removed-es-${p}`} path={`/es${p}`} element={<RemovedCarrierRedirect to="/es" />} />,
        ])}
        <Route path="/movistar-espanol.html" element={<RemovedCarrierRedirect to="/es" />} />
        <Route path="/movistar-flexi-espanol.html" element={<RemovedCarrierRedirect to="/es" />} />
        {/* Carrier URLs typed without ".html" → the real page (query string and hash kept). */}
        {NO_HTML_CARRIER_ALIASES.map(([from, to]) => (
          <Route key={`nohtml-${from}`} path={from} element={<AliasRedirect to={to} />} />
        ))}


        {/* Legacy `-espanol` URLs → redirect to canonical /es/* */}
        {legacyEspanolRedirects.map(([from, to]) => (
          <Route key={from} path={from} element={<AliasRedirect to={to} />} />
        ))}

        {/* Checkout / confirmation flow — English + /es/ mirrors. Same components,
            language is detected from URL pathname inside each page. */}
        <Route path="/checkout" element={<Checkout />} />
        <Route path="/es/checkout" element={<Checkout />} />
        <Route path="/payment-callback" element={<PaymentCallback />} />
        <Route path="/es/payment-callback" element={<PaymentCallback />} />
        <Route path="/order-confirmation" element={<OrderConfirmation />} />
        <Route path="/es/order-confirmation" element={<OrderConfirmation />} />
        <Route path="/pay-again" element={<PayAgain />} />
        <Route path="/es/pay-again" element={<PayAgain />} />
        <Route path="/unsubscribe" element={<EmailUnsubscribe />} />
        <Route path="/es/unsubscribe" element={<EmailUnsubscribe />} />
        <Route path="/r" element={<RefillLink />} />
        <Route path="/es/r" element={<RefillLink />} />
        <Route path="/ap/cancel" element={<AutoPayCancel />} />
        <Route path="/es/ap/cancel" element={<AutoPayCancel />} />
        <Route path="/checkout/cashapp-return" element={<CashAppReturn />} />
        <Route path="/es/checkout/cashapp-return" element={<CashAppReturn />} />

        {/* Account & content pages */}
        <Route path="/profile" element={<Profile />} />
        <Route path="/orders" element={<Orders />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/forgot" element={<AliasRedirect to="/forgot-password" />} />
        <Route path="/es/forgot-password" element={<ForgotPassword />} />
        <Route path="/es/forgot" element={<AliasRedirect to="/es/forgot-password" />} />
        <Route path="/about-us" element={<AboutUs />} />
        <Route path="/about-us.html" element={<AliasRedirect to="/about-us" />} />
        <Route path="/contact-us" element={<ContactUs />} />
        <Route path="/contact-us.html" element={<AliasRedirect to="/contact-us" />} />
        <Route path="/faq" element={<FAQ />} />
        <Route path="/faq.html" element={<AliasRedirect to="/faq" />} />
        <Route path="/how-to-use" element={<HowToUse />} />
        <Route path="/how-to-use.html" element={<AliasRedirect to="/how-to-use" />} />
        {/* TOP4-T3-1009: Spanish How to Use (same page; text in src/content/howToUse.ts) */}
        <Route path="/es/how-to-use" element={<HowToUse />} />
        {/* AEO-PAGES-1007 how-to-pay pages */}
        <Route path="/how-to-pay/straight-talk" element={<HowToPay />} />
        <Route path="/how-to-pay/att-prepaid" element={<HowToPay />} />
        <Route path="/es/como-pagar/straight-talk" element={<HowToPay />} />
        <Route path="/es/como-pagar/att-prepaid" element={<HowToPay />} />
        {/* AEO-03-04-1008 */}
        <Route path="/how-to-pay/simple-mobile" element={<HowToPay />} />
        <Route path="/how-to-pay/t-mobile-prepaid" element={<HowToPay />} />
        <Route path="/es/como-pagar/simple-mobile" element={<HowToPay />} />
        <Route path="/es/como-pagar/t-mobile-prepaid" element={<HowToPay />} />
        {/* TOP4-T4-1009 */}
        <Route path="/how-to-pay/verizon-prepaid" element={<HowToPay />} />
        <Route path="/es/como-pagar/verizon-prepaid" element={<HowToPay />} />
        {/* AEO-06-LYCA-1011 */}
        <Route path="/how-to-pay/lyca-mobile" element={<HowToPay />} />
        <Route path="/es/como-pagar/lyca-mobile" element={<HowToPay />} />
        {/* AEO-07-METRO-1012 */}
        <Route path="/how-to-pay/metro-pcs" element={<HowToPay />} />
        <Route path="/es/como-pagar/metro-pcs" element={<HowToPay />} />
        {/* SEO-CONTENT-1014: Boost Mobile how-to-pay pair */}
        <Route path="/how-to-pay/boost-mobile" element={<HowToPay />} />
        <Route path="/es/como-pagar/boost-mobile" element={<HowToPay />} />
        {/* CRICKET-GUIDE-1014: Cricket Wireless how-to-pay pair */}
        <Route path="/how-to-pay/cricket" element={<HowToPay />} />
        <Route path="/es/como-pagar/cricket" element={<HowToPay />} />
        {/* AEO-09-NET10-1015: Net10 Wireless how-to-pay pair */}
        <Route path="/how-to-pay/net10" element={<HowToPay />} />
        <Route path="/es/como-pagar/net10" element={<HowToPay />} />
        {/* AEO-10-H2O-1016: H2O Wireless how-to-pay pair */}
        <Route path="/how-to-pay/h2o" element={<HowToPay />} />
        <Route path="/es/como-pagar/h2o" element={<HowToPay />} />
        <Route path="/how-to-pay/ultra-mobile" element={<HowToPay />} /> {/* // AEO-11-ULTRA-1017 */}
        <Route path="/es/como-pagar/ultra-mobile" element={<HowToPay />} /> {/* // AEO-11-ULTRA-1017 */}
        <Route path="/how-to-pay/tracfone" element={<HowToPay />} /> {/* // AEO-12-TRACFONE-1018 */}
        <Route path="/es/como-pagar/tracfone" element={<HowToPay />} /> {/* // AEO-12-TRACFONE-1018 */}
        <Route path="/how-to-pay/page-plus" element={<HowToPay />} /> {/* // AEO-13-PAGEPLUS-1019 */}
        <Route path="/es/como-pagar/page-plus" element={<HowToPay />} /> {/* // AEO-13-PAGEPLUS-1019 */}
        <Route path="/how-to-pay/total-wireless" element={<HowToPay />} /> {/* // AEO-14-TOTAL-1020 */}
        <Route path="/es/como-pagar/total-wireless" element={<HowToPay />} /> {/* // AEO-14-TOTAL-1020 */}
        {/* AI-ANSWERS-1014: amount answer pages */}
        <Route path="/how-to-pay/boost-mobile/25" element={<HowToPay />} />
        <Route path="/es/como-pagar/boost-mobile/25" element={<HowToPay />} />
        <Route path="/how-to-pay/boost-mobile/45" element={<HowToPay />} />
        <Route path="/es/como-pagar/boost-mobile/45" element={<HowToPay />} />
        <Route path="/how-to-pay/boost-mobile/50" element={<HowToPay />} />
        <Route path="/es/como-pagar/boost-mobile/50" element={<HowToPay />} />
        <Route path="/how-to-pay/metro-pcs/25" element={<HowToPay />} />
        <Route path="/es/como-pagar/metro-pcs/25" element={<HowToPay />} />
        <Route path="/how-to-pay/metro-pcs/45" element={<HowToPay />} />
        <Route path="/es/como-pagar/metro-pcs/45" element={<HowToPay />} />
        <Route path="/how-to-pay/metro-pcs/50" element={<HowToPay />} />
        <Route path="/es/como-pagar/metro-pcs/50" element={<HowToPay />} />
        <Route path="/how-to-pay/cricket/25" element={<HowToPay />} />
        <Route path="/es/como-pagar/cricket/25" element={<HowToPay />} />
        <Route path="/how-to-pay/cricket/45" element={<HowToPay />} />
        <Route path="/es/como-pagar/cricket/45" element={<HowToPay />} />
        <Route path="/how-to-pay/cricket/50" element={<HowToPay />} />
        <Route path="/es/como-pagar/cricket/50" element={<HowToPay />} />
        <Route path="/how-to-pay/t-mobile-prepaid/25" element={<HowToPay />} /> {/* // AEO-15-TMO-AMOUNTS-1021 */}
        <Route path="/es/como-pagar/t-mobile-prepaid/25" element={<HowToPay />} /> {/* // AEO-15-TMO-AMOUNTS-1021 */}
        <Route path="/how-to-pay/t-mobile-prepaid/45" element={<HowToPay />} /> {/* // AEO-15-TMO-AMOUNTS-1021 */}
        <Route path="/es/como-pagar/t-mobile-prepaid/45" element={<HowToPay />} /> {/* // AEO-15-TMO-AMOUNTS-1021 */}
        <Route path="/how-to-pay/t-mobile-prepaid/50" element={<HowToPay />} /> {/* // AEO-15-TMO-AMOUNTS-1021 */}
        <Route path="/es/como-pagar/t-mobile-prepaid/50" element={<HowToPay />} /> {/* // AEO-15-TMO-AMOUNTS-1021 */}
        {/* ES-FIRST-1014: Spanish-first bill-pay hub + EN twin */}
        <Route path="/es/paga-tu-factura" element={<PayHub />} />
        <Route path="/pay-your-phone-bill" element={<PayHub />} />
        {/* SWITCHER-1014: carrier-switcher pages */}
        <Route path="/switched-to-boost" element={<Switcher />} />
        <Route path="/es/cambiaste-a-boost" element={<Switcher />} />
        <Route path="/switched-to-metro" element={<Switcher />} />
        <Route path="/es/cambiaste-a-metro" element={<Switcher />} />
        <Route path="/accessibility" element={<Accessibility />} />{/* A11Y-WCAG-1201 B4 */}
        <Route path="/es/accesibilidad" element={<Accessibility />} />{/* A11Y-WCAG-1201 B4 */}
        <Route path="/privacy-policy" element={<PrivacyPolicy />} />
        <Route path="/sms-terms" element={<SmsTerms />} />{/* // SMS-34332-1020 */}
        <Route path="/sms-terms.html" element={<AliasRedirect to="/sms-terms" />} />{/* // SMS-34332-1020 */}
        <Route path="/privacy-policy.html" element={<AliasRedirect to="/privacy-policy" />} />
        {/* PRIVACY-1007: Spanish privacy policy (same page; text in src/content/privacyPolicy.ts) */}
        <Route path="/es/privacy-policy" element={<PrivacyPolicy />} />
        <Route path="/es/privacy-policy.html" element={<AliasRedirect to="/es/privacy-policy" />} />
        <Route path="/terms-and-conditions" element={<TermsAndConditions />} />
        <Route path="/terms-and-conditions.html" element={<AliasRedirect to="/terms-and-conditions" />} />
        {/* AEO-PAGES-1007: short legal/about URLs (footer + external links) were the SPA 404 */}
        <Route path="/terms" element={<AliasRedirect to="/terms-and-conditions" />} />
        <Route path="/privacy" element={<AliasRedirect to="/privacy-policy" />} />{/* // SMS-34332-1020 */}
        <Route path="/about" element={<AliasRedirect to="/about-us" />} />
        <Route path="/returns-policy" element={<ReturnsPolicy />} />
        <Route path="/returns-policy.html" element={<AliasRedirect to="/returns-policy" />} />
        <Route path="/returns-and-refunds-policy" element={<AliasRedirect to="/returns-policy" />} />
        <Route path="/returns-and-refunds-policy.html" element={<AliasRedirect to="/returns-policy" />} />
        <Route path="/es/returns-and-refunds-policy.html" element={<AliasRedirect to="/returns-policy" />} />
        <Route path="/digital-millennium-copyright-act-dmca-compliance.html" element={<DMCA />} />
        <Route path="/es/digital-millennium-copyright-act-dmca-compliance.html" element={<DMCA />} />
        <Route path="/admin/login" element={<AdminLogin />} />
        <Route path="/admin/*" element={<AdminDashboard />} />

        {/* Customer login/register (matches legacy cellpay.us URLs) */}
        <Route path="/login" element={<Login mode="login" />} />
        <Route path="/register" element={<Login mode="register" />} />
        <Route path="/customer/account/login" element={<Login mode="login" />} />
        <Route path="/customer/account/login/" element={<Login mode="login" />} />
        <Route path="/customer/account/create" element={<Login mode="register" />} />
        <Route path="/customer/account/create/" element={<Login mode="register" />} />
        <Route path="/es/login" element={<Login mode="login" />} />
        <Route path="/es/customer/account/login" element={<Login mode="login" />} />

        <Route path="/go/simple" element={<AliasRedirect to="/go/simple-mobile" />} />{/* // SIMPLE-PUSH-1023 */}
        <Route path="/go/simple.html" element={<AliasRedirect to="/go/simple-mobile" />} />{/* // SIMPLE-PUSH-1023 */}
        <Route path="/go/simple/" element={<AliasRedirect to="/go/simple-mobile" />} />{/* // SIMPLE-PUSH-1023 */}
        <Route path="/es/go/simple" element={<AliasRedirect to="/es/go/simple-mobile" />} />{/* // SIMPLE-PUSH-1023 */}
        <Route path="/es/go/simple.html" element={<AliasRedirect to="/es/go/simple-mobile" />} />{/* // SIMPLE-PUSH-1023 */}
        <Route path="/es/go/simple/" element={<AliasRedirect to="/es/go/simple-mobile" />} />{/* // SIMPLE-PUSH-1023 */}
        {/* Fallback: any unmatched /es/* path → strip /es and redirect to English. */}
        <Route path="/es/h2o-wireless" element={<AliasRedirect to="/es/h2o.html" />} />{/* H2O-WIRELESS-CANONICAL-1105 */}
        <Route path="/es/h2o-wireless/bill-payment" element={<AliasRedirect to="/es/h2o.html" />} />{/* H2O-WIRELESS-CANONICAL-1105 */}
        <Route path="/es/h2o+wireless" element={<AliasRedirect to="/es/h2o.html" />} />{/* H2O-WIRELESS-CANONICAL-1105 */}
        <Route path="/es/h2o-wireless/bill+payment" element={<AliasRedirect to="/es/h2o.html" />} />{/* H2O-WIRELESS-CANONICAL-1105 */}
        <Route path="/es/h2o+wireless/bill+payment" element={<AliasRedirect to="/es/h2o.html" />} />{/* H2O-WIRELESS-CANONICAL-1105 */}
        <Route path="/es/*" element={<EsFallback />} />
        <Route path="*" element={<CatchAll />} />
      </Routes>
      </Suspense>
      <Toaster />
      {HELP_CHAT_ENABLED && (
        <HelpChatBoundary>
          <WhenIdle>
            <Suspense fallback={null}>
              <HelpChat />
            </Suspense>
          </WhenIdle>
        </HelpChatBoundary>
      )}
    </BrowserRouter>
  </AuthProvider>
);

export default App;
