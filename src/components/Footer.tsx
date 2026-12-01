import { useState, type MouseEvent } from "react";
import { useNavigate } from "react-router-dom";
import { AuthDialog } from "@/components/AuthDialog";
import { useAuth } from "@/contexts/AuthContext";
import { useLang, t, langPath } from "@/lib/i18n";

interface FooterProps {
  onLoginClick?: () => void;
  onSignupClick?: () => void;
}

export const Footer = ({ onLoginClick, onSignupClick }: FooterProps) => {
  const [authOpen, setAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState<"login" | "register">("login");
  const { isLoggedIn } = useAuth();
  const navigate = useNavigate();
  const lang = useLang();
  const tr = t(lang);
  const go = (p: string) => navigate(langPath(p, lang));
  // A11Y-WCAG-1201 A6: footer items that navigate are real links (same look; plain click still uses the router).
  const nav = (p: string, abs = false) => ({ href: abs ? p : langPath(p, lang), onClick: (e: MouseEvent<HTMLAnchorElement>) => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return; e.preventDefault(); if (abs) navigate(p); else go(p); } });
  const a11yPath = lang === "es" ? "/es/accesibilidad" : "/accessibility"; // A11Y-WCAG-1201 B4

  const handleLogin = () => {
    if (onLoginClick) { onLoginClick(); return; }
    setAuthMode("login");
    setAuthOpen(true);
  };

  const handleSignup = () => {
    if (onSignupClick) { onSignupClick(); return; }
    setAuthMode("register");
    setAuthOpen(true);
  };

  return (
    <>
      <footer className="bg-cellpay-dark text-gray-100 py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-12 mb-12">
            <div>
              <h2 className="text-primary-foreground font-bold mb-6 uppercase tracking-widest text-sm">{tr.company}</h2>{/* A11Y-WCAG-1201 A3 */}
              <ul className="space-y-4 text-sm">
                <li><a {...nav("/about-us")} className="inline-block hover:text-primary-foreground">{tr.aboutUs}</a></li>
                <li><a {...nav("/contact-us")} className="inline-block hover:text-primary-foreground">{tr.contactUs}</a></li>
                <li><a {...nav("/faq")} className="inline-block hover:text-primary-foreground">{tr.faq}</a></li>
                <li><a {...nav("/how-to-use")} className="inline-block hover:text-primary-foreground">{tr.howToUse}</a></li>
              </ul>
            </div>
            <div>
              <h2 className="text-primary-foreground font-bold mb-6 uppercase tracking-widest text-sm">{tr.myAccount}</h2>{/* A11Y-WCAG-1201 A3 */}
              <ul className="space-y-4 text-sm">
                {isLoggedIn ? (
                  <>
                    <li><a {...nav("/profile")} className="inline-block hover:text-primary-foreground">{tr.myProfile}</a></li>
                    <li><a {...nav("/orders")} className="inline-block hover:text-primary-foreground">{tr.myOrders}</a></li>
                  </>
                ) : (
                  <>
                    <li><button onClick={handleLogin} className="hover:text-primary-foreground">{tr.logIn}</button></li>
                    <li><button onClick={handleSignup} className="hover:text-primary-foreground">{tr.signUp}</button></li>
                  </>
                )}
              </ul>
            </div>
            <div>
              <h2 className="text-primary-foreground font-bold mb-6 uppercase tracking-widest text-sm">{tr.legal}</h2>{/* A11Y-WCAG-1201 A3 */}
              <ul className="space-y-4 text-sm">
                <li><a {...nav("/privacy-policy")} className="inline-block hover:text-primary-foreground">{tr.privacyPolicy}</a></li>
                <li><a {...nav(a11yPath, true)} className="inline-block hover:text-primary-foreground">{lang === "es" ? "Accesibilidad" : "Accessibility"}</a></li>{/* A11Y-WCAG-1201 B4 */}
                <li><a {...nav("/terms-and-conditions")} className="inline-block hover:text-primary-foreground">{tr.termsAndConditions}</a></li>
                <li><a {...nav("/returns-policy")} className="inline-block hover:text-primary-foreground">{tr.returnsPolicy}</a></li>
              </ul>
            </div>
          </div>
          <div className="border-t border-muted pt-8 text-center">
            <p className="text-xs mb-4">
              {tr.copyright} |{" "}
              <a {...nav("/privacy-policy")} className="inline-block hover:text-primary-foreground">{tr.privacyPolicy}</a> |{" "}
              <a {...nav("/terms-and-conditions")} className="inline-block hover:text-primary-foreground">{tr.termsAndConditions}</a> |{" "}
              <a {...nav("/contact-us")} className="inline-block hover:text-primary-foreground">{tr.contactUs}</a>
            </p>
            <p className="text-[10px] leading-relaxed max-w-4xl mx-auto opacity-80">
              {lang === "es"
                ? "CellPay es un procesador de pagos independiente para servicios inalámbricos prepagados. Todos los nombres de operadores, logotipos y marcas comerciales (incluyendo AT&T, Verizon, T-Mobile, Cricket, Simple Mobile, Boost, Metro, Straight Talk, H2O, Lyca, Net10, Page Plus, TracFone, Ultra Mobile y Total Wireless) son propiedad de sus respectivos dueños y se mencionan únicamente para identificar los servicios para los cuales CellPay procesa pagos. CellPay no está afiliado, respaldado ni patrocinado por ningún operador."
                : "CellPay is an independent payment processor for prepaid wireless services. All carrier names, logos, and trademarks (including AT&T, Verizon, T-Mobile, Cricket, Simple Mobile, Boost, Metro, Straight Talk, H2O, Lyca, Net10, Page Plus, TracFone, Ultra Mobile, and Total Wireless) are the property of their respective owners and are referenced solely to identify the services for which CellPay processes payments. CellPay is not affiliated with, endorsed by, or sponsored by any carrier."}
            </p>
          </div>
        </div>
      </footer>
      {!onLoginClick && <AuthDialog open={authOpen} onOpenChange={setAuthOpen} initialMode={authMode} />}
    </>
  );
};
