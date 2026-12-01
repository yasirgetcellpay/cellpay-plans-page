import { useEffect, useState, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Footer } from "@/components/Footer";
import { useAuth } from "@/contexts/AuthContext";
import { AuthDialog } from "@/components/AuthDialog";
import { User, LogOut, ChevronDown, ShoppingBag, UserCog } from "lucide-react";
import { LegalBar } from "@/components/LegalBar";
import { a11yFill, a11yText } from "@/lib/a11yColor"; // A11Y-WCAG-1201-D4
import { HelpQuickActions } from "@/components/HelpQuickActions";
import { PaymentBar } from "@/components/PaymentBar";
import { fetchCarriers, type Carrier } from "@/services/apiWrapper";
import { applySeoHead } from "@/lib/seo";
import cellpayLogo from "@/assets/cellpay-logo.svg";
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
import totalWirelessLogo from "@/assets/total-wireless-logo.png";
import { ShieldCheck, Zap, Headphones, Receipt, Smartphone, MousePointerClick, ListChecks, CreditCard } from "lucide-react";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { useLang, t, langPath } from "@/lib/i18n";
import { getHomeBadgeGroup, logHomeBadgeExposure, type HomeBadgeGroup } from "@/lib/homeBadgeAb"; // HOME-INSTANT-BADGE-1023

/* ── API slug → local logo ── */
const localLogos: Record<string, string> = {
  "topup-at": attLogo,
  "topup-af": attLogo,
  boost: boostLogo,
  "topup-crc": cricketLogo,
  h2o: h2oLogo,
  lyca: lycaLogo,
  metropcs: metroLogo,
  net10: net10Logo,
  pageplus: pageplusLogo,
  pageplusadd: pageplusLogo,
  s1: simpleMobileLogo,
  tmobile: tmobileLogo,
  tracfone: tracfoneLogo,
  "ultra-mobile": ultraLogo,
  verizon: verizonLogo,
  "verizon-wireless-flexi": verizonLogo,
  "straight-talk": straightTalkLogo,
  straighttalk: straightTalkLogo,
  "total-wireless": totalWirelessLogo,
};

/* ── API slug → app route ── */
const slugToPath: Record<string, string> = {
  "topup-at": "/topup-at.html",
  "topup-af": "/att-firstnet",
  boost: "/boost.html",
  "topup-crc": "/topup-crc.html",
  h2o: "/h2o.html",
  lyca: "/lyca.html",
  metropcs: "/metropcs.html",
  net10: "/net10.html",
  pageplus: "/pageplus.html",
  pageplusadd: "/pageplus-addon",
  s1: "/s1.html",
  tmobile: "/tmobile-flexi.html",
  "total-wireless": "/total-wireless",
  tracfone: "/tracfone.html",
  "ultra-mobile": "/ultra-mobile.html",
  verizon: "/verizon",
  "verizon-wireless-flexi": "/verizon-wireless-flexi.html",
  "straight-talk": "/straight-talk.html",
  straighttalk: "/straight-talk.html",
};

/* ── API slug → brand colour ── */
// A11Y-WCAG-1201-D4: WCAG AA text colors (color only; the brand classes stay for layout/fallback).
const HOME_FILL = a11yFill("#55bb25"); // A11Y-WCAG-1201-D4: hero band behind white text
const HOME_LINK = a11yText("#55bb25", "#f5f5f5"); // A11Y-WCAG-1201-D4: quick links on bg-background
const HOME_STEP = a11yText("#55bb25", "#eef8e9"); // A11Y-WCAG-1201-D4: step numbers on bg-cellpay-green/10
const tileFillStyle = (cls: string): { backgroundColor?: string; color?: string } => { // A11Y-WCAG-1201-D4: tile name strip; color read from the bg-[...] class
  const m = cls.match(/^bg-\[(.+)\]$/); // A11Y-WCAG-1201-D4
  if (!m) return {}; // A11Y-WCAG-1201-D4: non-arbitrary classes (bg-primary fallback) unchanged
  const f = a11yFill(m[1]); // A11Y-WCAG-1201-D4
  return { backgroundColor: f.bg, color: f.fg }; // A11Y-WCAG-1201-D4
}; // A11Y-WCAG-1201-D4
const slugToColor: Record<string, string> = {
  "topup-at": "bg-[hsl(196,100%,44%)]",
  "topup-af": "bg-[hsl(196,100%,44%)]",
  boost: "bg-[hsl(27,100%,50%)]",
  "topup-crc": "bg-[hsl(82,60%,42%)]",
  h2o: "bg-[hsl(195,85%,50%)]",
  lyca: "bg-[hsl(220,50%,22%)]",
  metropcs: "bg-[hsl(270,60%,32%)]",
  net10: "bg-[hsl(195,100%,50%)]",
  pageplus: "bg-[hsl(0,70%,50%)]",
  pageplusadd: "bg-[hsl(0,70%,50%)]",
  s1: "bg-[hsl(101,67%,44%)]",
  tmobile: "bg-[hsl(330,100%,45%)]",
  "total-wireless": "bg-[hsl(200,70%,40%)]",
  tracfone: "bg-[hsl(230,70%,30%)]",
  "ultra-mobile": "bg-[hsl(270,50%,40%)]",
  verizon: "bg-[hsl(0,100%,45%)]",
  "verizon-wireless-flexi": "bg-[hsl(0,100%,45%)]",
  "straight-talk": "bg-[hsl(72,74%,44%)]",
  straighttalk: "bg-[hsl(72,74%,44%)]",
};

/* ── static fallback (all carriers) ── */
const staticCarriers: DisplayCarrier[] = [
  { name: "Simple Mobile", logo: simpleMobileLogo, path: "/s1.html", bg: "bg-[hsl(101,67%,44%)]" },
  { name: "Cricket Wireless", logo: cricketLogo, path: "/topup-crc.html", bg: "bg-[hsl(82,60%,42%)]" },
  { name: "Metro PCS", logo: metroLogo, path: "/metropcs.html", bg: "bg-[hsl(270,60%,32%)]" },
  { name: "T-Mobile", logo: tmobileLogo, path: "/tmobile-flexi.html", bg: "bg-[hsl(330,100%,45%)]" },
  { name: "AT&T Prepaid", logo: attLogo, path: "/topup-at.html", bg: "bg-[hsl(196,100%,44%)]" },
  { name: "Verizon", logo: verizonLogo, path: "/verizon", bg: "bg-[hsl(0,100%,45%)]" },
  { name: "Boost Mobile", logo: boostLogo, path: "/boost.html", bg: "bg-[hsl(27,100%,50%)]" },
  { name: "Straight Talk", logo: straightTalkLogo, path: "/straight-talk.html", bg: "bg-[hsl(72,74%,44%)]" },
  { name: "H2O Wireless", logo: h2oLogo, path: "/h2o.html", bg: "bg-[hsl(195,85%,50%)]" },
  { name: "Lyca Mobile", logo: lycaLogo, path: "/lyca.html", bg: "bg-[hsl(220,50%,22%)]" },
  { name: "Net10 Wireless", logo: net10Logo, path: "/net10.html", bg: "bg-[hsl(195,100%,50%)]" },
  { name: "Page Plus", logo: pageplusLogo, path: "/pageplus.html", bg: "bg-[hsl(0,70%,50%)]" },
  
  { name: "Total Wireless", logo: totalWirelessLogo, path: "/total-wireless", bg: "bg-[hsl(200,70%,40%)]" },
  { name: "TracFone", logo: tracfoneLogo, path: "/tracfone.html", bg: "bg-[hsl(230,70%,30%)]" },
  { name: "Ultra Mobile", logo: ultraLogo, path: "/ultra-mobile.html", bg: "bg-[hsl(270,50%,40%)]" },
];

interface DisplayCarrier {
  name: string;
  logo?: string;
  path: string;
  bg: string;
}

/** Deduplicate by path */
function dedup(list: DisplayCarrier[]): DisplayCarrier[] {
  const seen = new Set<string>();
  return list.filter((c) => {
    if (seen.has(c.path)) return false;
    seen.add(c.path);
    return true;
  });
}

// Slugs to hide from the homepage grid (duplicate variants of carriers already shown)
const excludedSlugs = new Set<string>([
  "topup-af",                  // AT&T FirstNet (duplicate of AT&T)
  "verizon-wireless-flexi",    // Verizon Flexi (duplicate of Verizon)
  "pageplusadd",               // Page Plus Addon (duplicate of Page Plus)
  // Carriers removed from the site (Oct 2026): never show them, even if the carriers API returns them.
  "red-pocket-mobile",
  "xbox",
  "movistar",
  "movistar-flexi",
  "us-cellular",
  "uscellular",
]);

function mapApiCarrier(c: Carrier): DisplayCarrier | null {
  const slug = (c.slug || "").toLowerCase();
  if (excludedSlugs.has(slug)) return null;
  const path = slugToPath[slug];
  if (!path) return null;
  const logo = localLogos[slug] || (c.logo as string) || undefined;
  const bg = slugToColor[slug] || "bg-primary";
  return { name: c.name, logo, path, bg };
}

// MUSE-1 (Oct 6, 2026): home page title/description for / and /es. The carriers API also returns title_for_layout and
// seo_description ("Payment Solutions for the Wireless Industry"); those overwrote this copy on both hosts and are no longer applied.
const HOME_SEO = {
  en: {
    title: "CellPay — Mobile Recharge & Prepaid Phone Refills Online",
    description:
      /* BATCH3-1014 */ "Pay your prepaid phone bill for 15+ US carriers — AT&T, T-Mobile, Metro, Cricket, Verizon, Boost & more. No login needed. Service fee shown before you pay.",
  },
  es: {
    title: "Recargas Móviles y Pagos Prepagados en Línea | CellPay",
    description:
      "Recargas prepagadas para más de 15 operadores de EE. UU.: AT&T, T-Mobile, Metro, Cricket, Verizon, Boost y más. Sin iniciar sesión. Cargo por servicio bajo, mostrado antes de pagar.",
  },
};

const Home = () => {
  const [carriers, setCarriers] = useState<DisplayCarrier[]>(staticCarriers);
  const [authOpen, setAuthOpen] = useState(false);
  const { isLoggedIn, user, logout } = useAuth();
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const lang = useLang();
  const tr = t(lang);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  useEffect(() => {
    applySeoHead(HOME_SEO[lang === "es" ? "es" : "en"]);
  }, [lang]);

  const [hbGroup, setHbGroup] = useState<HomeBadgeGroup | null>(null); // HOME-INSTANT-BADGE-1023
  useEffect(() => { // HOME-INSTANT-BADGE-1023
    try {
      const r = getHomeBadgeGroup();
      if (!r) return;
      setHbGroup(r.group);
      logHomeBadgeExposure(r.group, r.vid, lang);
    } catch { /* ignore */ }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { carriers: apiCarriers, seo } = await fetchCarriers();
        if (cancelled) return;

        // Schema from the same response. Title/description come from HOME_SEO (MUSE-1), not from the API.
        applySeoHead({
          schema: seo.seo_schema,
        });

        if (apiCarriers.length > 0) {
          const mapped = dedup(
            apiCarriers
              .map(mapApiCarrier)
              .filter((c): c is DisplayCarrier => c !== null)
          );
          if (mapped.length > 0) setCarriers(mapped);
        }
      } catch (err) {
        console.warn("Carrier API unavailable, using static list", err);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const handleNav = (path: string) => {
    setDropdownOpen(false);
    navigate(langPath(path, lang));
  };

  return (
    <div className="min-h-screen bg-background font-sans antialiased flex flex-col">
      <nav className="sticky top-0 z-50 bg-card border-b-4 border-cellpay-green shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="relative flex justify-center h-14 sm:h-20 items-center">
            {/* CellPay logo */}
            <div className="flex items-center">
              <img src={cellpayLogo} alt="CellPay" width={160} height={44} decoding="async" fetchPriority="high" className="h-8 sm:h-11 w-auto object-contain" />
            </div>
            {isLoggedIn && (
              <div className="absolute right-0" ref={dropdownRef}>
                <button
                  onClick={() => setDropdownOpen((p) => !p)}
                  className="flex items-center gap-1.5 text-sm font-semibold text-foreground hover:text-primary transition-colors px-2 py-1 rounded-md hover:bg-muted"
                  aria-label="Account menu"
                  aria-haspopup="menu"
                  aria-expanded={dropdownOpen}
                >
                  <div className="h-7 w-7 rounded-full bg-primary/10 flex items-center justify-center">
                    <User className="h-3.5 w-3.5 text-primary" />
                  </div>
                  <span className="hidden sm:inline truncate max-w-[100px]">
                    {user?.first_name || tr.account}
                  </span>
                  <ChevronDown className={`h-3 w-3 transition-transform ${dropdownOpen ? "rotate-180" : ""}`} />
                </button>
                {dropdownOpen && (
                  <div className="absolute right-0 mt-1 w-56 bg-card border border-border rounded-xl shadow-xl py-0 z-50 overflow-hidden">
                    <div className="px-4 py-3 bg-muted/40 border-b border-border">
                      <p className="text-sm font-semibold text-foreground truncate">{user?.first_name} {user?.last_name}</p>
                      <p className="text-xs text-muted-foreground truncate">{user?.email}</p>
                    </div>
                    <div className="py-1">
                      <button
                        onClick={() => handleNav("/profile")}
                        className="w-full text-left px-4 py-2.5 text-sm text-foreground hover:bg-muted transition-colors flex items-center gap-3"
                      >
                        <UserCog className="h-4 w-4 text-muted-foreground" />
                        {tr.myProfile}
                      </button>
                      <button
                        onClick={() => handleNav("/orders")}
                        className="w-full text-left px-4 py-2.5 text-sm text-foreground hover:bg-muted transition-colors flex items-center gap-3"
                      >
                        <ShoppingBag className="h-4 w-4 text-muted-foreground" />
                        {tr.myOrders}
                      </button>
                    </div>
                    <div className="border-t border-border py-1">
                      <button
                        onClick={() => { logout(); setDropdownOpen(false); }}
                        className="w-full text-left px-4 py-2.5 text-sm text-destructive hover:bg-muted transition-colors flex items-center gap-3"
                      >
                        <LogOut className="h-4 w-4" />
                        {lang === "es" ? "Cerrar Sesión" : "Logout"}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
        <div className="bg-[hsl(174,45%,12%)] text-white">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <ul className="flex items-center justify-center gap-1 sm:gap-2 overflow-x-auto whitespace-nowrap py-2 sm:py-3 text-sm sm:text-base font-medium scrollbar-none">
              {[
                { label: "Domestic Payments", href: "/", external: false },
                { label: "Bill Payments", href: "https://billpay.cellpay.us/billpayment", external: true },
                { label: "International Topups", href: "https://international.cellpay.us/international/", external: true },
                { label: "Accessories", href: "https://shop.cellpay.us/", external: true, newTab: true },
              ].map((item) => (
                <li key={item.label}>
                  <a
                    href={item.href}
                    {...(item.external ? { rel: "noopener noreferrer", ...((item as any).newTab ? { target: "_blank" } : {}) } : {})}
                    className="inline-block px-3 sm:px-4 py-1.5 rounded-md hover:bg-white/10 transition-colors"
                  >
                    {item.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </nav>


      <main id="main" className="flex-1 flex flex-col">{/* A11Y-WCAG-1201 A2: one landmark from hero to PaymentBar (region); the old main below is now a same-class div */}
      {/* Hero — unified green to match logo (feedback #2, #8) */}
      <section className="bg-cellpay-green text-primary-foreground" style={{ backgroundColor: HOME_FILL.bg, color: HOME_FILL.fg }}>{/* A11Y-WCAG-1201-D4 */}
        <div className="max-w-7xl mx-auto px-5 py-5 sm:py-6 sm:px-6 lg:px-8 text-center">
          <h1 className="text-2xl md:text-3xl font-extrabold leading-tight">
            {tr.homeH1}
          </h1>
          <p className="text-sm sm:text-base mt-1.5">{/* A11Y-WCAG-1201-D4: opacity-95 removed (text over the brand fill) */}
            {tr.homeSubtitle}
          </p>
        </div>
      </section>

      {/* Trust bar — feedback #4, #10, #11 */}
      <section className="bg-card border-b border-border">
        <div className="max-w-7xl mx-auto px-4 py-3 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs sm:text-sm text-muted-foreground">
            <div className="flex items-center gap-1.5">
              <ShieldCheck className="h-4 w-4 text-cellpay-green" />
              <span className="font-semibold">{tr.secureCheckout}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <Receipt className="h-4 w-4 text-cellpay-green" />
              <span className="font-semibold">{tr.feeShownShort}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <Headphones className="h-4 w-4 text-cellpay-green" />
              <span className="font-semibold">{tr.supportLine}</span>
            </div>
            <div className={`flex items-center gap-1.5 ${hbGroup === "badge" ? "" : "invisible"}`} aria-hidden={hbGroup === "badge" ? undefined : true}>{/* // HOME-INSTANT-BADGE-1023 */}
              <Zap className="h-4 w-4 text-cellpay-green" />
              <span className="font-semibold">{tr.instantRefillShort}</span>
            </div>
            {/* Inline 'We accept' strip removed from top per feedback Page 6 (Non-blocker #1).
                Payment logos are still shown via <PaymentBar /> at the bottom. */}
          </div>
        </div>
      </section>

      <div className="flex-1 flex items-center justify-center px-4 py-8 sm:py-12">
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 sm:gap-6 max-w-3xl w-full">
          {carriers.map((carrier, idx) => (
            <Link
              key={carrier.path}
              to={langPath(carrier.path, lang)}
              aria-label={`${tr.refillNow} ${carrier.name}`}
              className="group bg-card rounded-xl border border-border shadow-sm hover:shadow-md transition-all duration-300 overflow-hidden active:scale-[0.97]"
            >
              <div className="flex items-center justify-center h-24 sm:h-32 bg-background p-4 sm:p-6">
                {carrier.logo ? (
                  <img
                    src={carrier.logo}
                    alt={`${carrier.name} prepaid refill logo`}
                    width="160"
                    height="64"
                    loading={idx < 6 ? "eager" : "lazy"}
                    fetchPriority={idx < 6 ? "high" : "auto"}
                    decoding="async"
                    className="max-h-10 sm:max-h-16 max-w-[80%] w-auto object-contain group-hover:scale-105 transition-transform duration-300"
                  />
                ) : (
                  <span className="text-sm sm:text-xl font-extrabold text-foreground group-hover:scale-105 transition-transform duration-300 text-center">
                    {carrier.name}
                  </span>
                )}
              </div>
              <div className={`${carrier.bg} py-2 sm:py-3 text-center px-2`} style={tileFillStyle(carrier.bg)}>{/* A11Y-WCAG-1201-D4 */}
                <span className="text-primary-foreground font-bold text-xs sm:text-sm leading-tight block" style={{ color: tileFillStyle(carrier.bg).color }}>{/* A11Y-WCAG-1201-D4 */}
                  {carrier.name}
                </span>
              </div>
            </Link>
          ))}
        </div>
      </div>

      {/* Popular carrier quick links — keyword-rich internal anchors for SEO authority flow */}

      <section className="bg-background border-t border-border">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 py-6 text-center">
          <p className="text-sm sm:text-base text-foreground leading-relaxed">
            <span className="font-bold">Popular refills: </span>
            <Link to={langPath("/metropcs.html", lang)} className="text-cellpay-green font-semibold hover:underline" style={{ color: HOME_LINK }}>{/* A11Y-WCAG-1201-D4 */}
              Metro PCS pay bill online
            </Link>
            <span className="text-muted-foreground"> · </span>
            <Link to={langPath("/topup-crc.html", lang)} className="text-cellpay-green font-semibold hover:underline" style={{ color: HOME_LINK }}>{/* A11Y-WCAG-1201-D4 */}
              Cricket Wireless quick pay
            </Link>
            <span className="text-muted-foreground"> · </span>
            <Link to={langPath("/boost.html", lang)} className="text-cellpay-green font-semibold hover:underline" style={{ color: HOME_LINK }}>{/* A11Y-WCAG-1201-D4 */}
              Boost Mobile pay bill online
            </Link>
          </p>
        </div>
      </section>

      {/* How it works — feedback Page 7 #3 */}
      <section className="bg-muted/40 border-t border-border">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
          <h2 className="text-center text-xl sm:text-2xl font-extrabold text-foreground mb-2">
            {tr.howItWorksTitle}
          </h2>
          <p className="text-center text-sm text-muted-foreground mb-8">
            {tr.howItWorksSubtitle}
          </p>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 sm:gap-6">
            {[
              { n: "1", title: tr.stepChooseCarrier, icon: ListChecks },
              { n: "2", title: tr.stepEnterNumber, icon: Smartphone },
              { n: "3", title: tr.stepSelectPlan, icon: MousePointerClick },
              { n: "4", title: tr.stepPay, icon: CreditCard },
            ].map((s) => (
              <div key={s.n} className="bg-card rounded-xl border border-border p-4 sm:p-5 text-center shadow-sm">
                <div className="mx-auto mb-3 inline-flex items-center justify-center h-10 w-10 sm:h-12 sm:w-12 rounded-full bg-cellpay-green/10 text-cellpay-green font-extrabold text-sm sm:text-base" style={{ color: HOME_STEP }}>{/* A11Y-WCAG-1201-D4 */}
                  {tr.step} {s.n}
                </div>
                <s.icon className="mx-auto h-6 w-6 sm:h-7 sm:w-7 text-cellpay-green mb-2" />
                <p className="text-sm sm:text-base font-bold text-foreground">{s.title}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ — feedback Page 7 #3 */}
      <section className="bg-card border-t border-border">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10 sm:py-14">
          <h2 className="text-center text-xl sm:text-2xl font-extrabold text-foreground mb-6">
            {tr.homeFaqTitle}
          </h2>
          <Accordion type="single" collapsible className="w-full">
            {tr.homeFaq.map((f, i) => (
              <AccordionItem key={i} value={`home-faq-${i}`}>
                <AccordionTrigger className="text-left font-bold text-foreground">
                  {f.q}
                </AccordionTrigger>
                <AccordionContent className="text-muted-foreground">
                  {f.a}
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </div>
      </section>

      <HelpQuickActions />


      <PaymentBar lang={lang} />
      </main>{/* A11Y-WCAG-1201 A2 */}
      <Footer />
      <LegalBar lang={lang} />
    </div>
  );
};

export default Home;
