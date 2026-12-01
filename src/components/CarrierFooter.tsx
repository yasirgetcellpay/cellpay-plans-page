import { useState, type MouseEvent } from "react";
import { useNavigate } from "react-router-dom";
import { AuthDialog } from "@/components/AuthDialog";
import { useAuth } from "@/contexts/AuthContext";
import { t, useLang, type Language } from "@/lib/i18n";
import { a11yFill, a11yOnDark } from "@/lib/a11yColor"; // A11Y-WCAG-1201-D4

interface CarrierFooterProps {
  brandColor: string;
  carrierName: string;
  textOnBrand?: string;
  lang?: Language;
}

export const CarrierFooter = ({ brandColor, carrierName, textOnBrand = "text-primary-foreground", lang = "en" }: CarrierFooterProps) => {
  const [authOpen, setAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState<"login" | "register">("login");
  const { isLoggedIn } = useAuth();
  const navigate = useNavigate();
  const tr = t(lang);
  // PRIVACY-1007: on Spanish pages the footer links the Spanish privacy policy.
  const urlLang = useLang();
  const privacyPath = lang === "es" || urlLang === "es" ? "/es/privacy-policy" : "/privacy-policy";
  // A11Y-WCAG-1201 A6: footer items that navigate are real links (same look; plain click still uses the router).
  const nav = (p: string) => ({ href: p, onClick: (e: MouseEvent<HTMLAnchorElement>) => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return; e.preventDefault(); navigate(p); } });
  const isEsFooter = lang === "es" || urlLang === "es"; // A11Y-WCAG-1201 B4
  const headColor = a11yOnDark(brandColor, "#121212"); // A11Y-WCAG-1201-D4: column headings on bg-cellpay-dark
  const barFill = a11yFill(brandColor); // A11Y-WCAG-1201-D4: retail bar fill (+ #111 text on light fills)

  return (
    <>
      <footer className="bg-cellpay-dark text-gray-100 py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-10 mb-10">
            <div>
              <h2 className="font-bold mb-5 uppercase tracking-widest text-sm" style={{ color: headColor }}>{tr.company}</h2>{/* A11Y-WCAG-1201 A3 */}{/* A11Y-WCAG-1201-D4 */}
              <ul className="space-y-3 text-sm">
                <li><a {...nav("/about-us")} className="inline-block hover:text-primary-foreground">{tr.aboutUs}</a></li>
                <li><a {...nav("/contact-us")} className="inline-block hover:text-primary-foreground">{tr.contactUs}</a></li>
                <li><a {...nav("/faq")} className="inline-block hover:text-primary-foreground">{tr.faq}</a></li>
                <li><a {...nav("/how-to-use")} className="inline-block hover:text-primary-foreground">{tr.howToUse}</a></li>
              </ul>
            </div>
            <div>
              <h2 className="font-bold mb-5 uppercase tracking-widest text-sm" style={{ color: headColor }}>{tr.myAccount}</h2>{/* A11Y-WCAG-1201 A3 */}{/* A11Y-WCAG-1201-D4 */}
              <ul className="space-y-3 text-sm">
                {isLoggedIn ? (
                  <>
                    <li><a {...nav("/profile")} className="inline-block hover:text-primary-foreground">{tr.myProfile}</a></li>
                    <li><a {...nav("/orders")} className="inline-block hover:text-primary-foreground">{tr.myOrders}</a></li>
                  </>
                ) : (
                  <>
                    <li><button onClick={() => { setAuthMode("login"); setAuthOpen(true); }} className="hover:text-primary-foreground">{tr.logIn}</button></li>
                    <li><button onClick={() => { setAuthMode("register"); setAuthOpen(true); }} className="hover:text-primary-foreground">{tr.signUp}</button></li>
                  </>
                )}
              </ul>
            </div>
            <div>
              <h2 className="font-bold mb-5 uppercase tracking-widest text-sm" style={{ color: headColor }}>{tr.legal}</h2>{/* A11Y-WCAG-1201 A3 */}{/* A11Y-WCAG-1201-D4 */}
              <ul className="space-y-3 text-sm">
                <li><a {...nav(privacyPath)} className="inline-block hover:text-primary-foreground">{tr.privacyPolicy}</a></li>
                <li><a {...nav(isEsFooter ? "/es/accesibilidad" : "/accessibility")} className="inline-block hover:text-primary-foreground">{isEsFooter ? "Accesibilidad" : "Accessibility"}</a></li>{/* A11Y-WCAG-1201 B4 */}
                <li><a {...nav("/terms-and-conditions")} className="inline-block hover:text-primary-foreground">{tr.termsAndConditions}</a></li>
                <li><a {...nav("/returns-policy")} className="inline-block hover:text-primary-foreground">{tr.returnsPolicy}</a></li>
              </ul>
            </div>
          </div>
          <div className="border-t border-muted pt-6 text-center">
            <p className="text-xs">{tr.copyright}</p>
            {/* AEO-PAGES-1007: site pages pass carrierName="CellPay"; skip the carrier trademark line there ("not affiliated with ... CellPay" bug) */}
            {carrierName && carrierName !== "CellPay" && (
              <p className="text-[10px] leading-relaxed max-w-4xl mx-auto opacity-80 mt-3">
                {tr.trademarkDisclaimer(carrierName)}
              </p>
            )}
          </div>
        </div>
      </footer>
      <div className={`${textOnBrand} py-3 text-[10px] md:text-xs`} style={textOnBrand === "text-primary-foreground" ? { backgroundColor: barFill.bg, color: barFill.fg } : { backgroundColor: brandColor }}>{/* A11Y-WCAG-1201-D4 */}
        <div className="max-w-7xl mx-auto px-4 text-center leading-relaxed">
          {tr.retailDisclaimer}{" "}
          <a href="/terms-and-conditions" className="underline font-bold ml-1">{tr.viewFullTerms}</a>
        </div>
      </div>
      <AuthDialog open={authOpen} onOpenChange={setAuthOpen} initialMode={authMode} />
    </>
  );
};
