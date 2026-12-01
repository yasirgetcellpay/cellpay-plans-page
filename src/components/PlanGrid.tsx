// TOP4-T3-1009: "MOST POPULAR" / "Tap to continue" follow the page language (i18n strings already exist).
// POPULAR-BADGE-1017: centered white pill on top edge, carrier-colored outline (no theme ring), no white spacer.
import { t, useLang } from "@/lib/i18n";
import { a11yFill, a11yText } from "@/lib/a11yColor"; // A11Y-WCAG-1201-D4

interface Plan { price: string; highlight: string; popular?: boolean; unavailable?: string; badge?: string; /* REFILL-PREVENT-TMO-1026 */ } // REFILL-PREVENT-1024: optional label; absent = unchanged

interface PlanGridProps {
  plans: Plan[];
  brandColor: string;
  textOnBrand?: string;
  onSelect?: (plan: Plan) => void;
  popularIndex?: number;
}

export const PlanGrid = ({
  plans,
  brandColor,
  textOnBrand = "text-primary-foreground",
  onSelect,
  popularIndex,
}: PlanGridProps) => {
  const tr = t(useLang());
  const head = textOnBrand === "text-primary-foreground" ? a11yFill(brandColor) : { bg: brandColor, fg: undefined as string | undefined }; // A11Y-WCAG-1201-D4: price header fill; callers with their own text color keep the brand fill
  const headStyle = { backgroundColor: head.bg, color: head.fg }; // A11Y-WCAG-1201-D4
  const Card = ({ plan, idx, fullRow }: { plan: Plan; idx: number; fullRow?: boolean }) => {
    const isPopular = plan.popular || idx === popularIndex;
    const handleClick = () => onSelect?.(plan);
    if (plan.unavailable) return ( // REFILL-PREVENT-1024: still visible, not selectable
      <div className="relative bg-card border border-border rounded-lg sm:rounded-xl flex flex-col opacity-60 cursor-not-allowed" aria-disabled="true" data-rp-dead="1">
        <div className={`px-2 py-1.5 sm:p-6 ${textOnBrand} text-center rounded-t-[inherit]`} style={headStyle}>{/* A11Y-WCAG-1201-D4 */}
          <span className="text-base sm:text-4xl font-extrabold">{plan.price}</span>
        </div>
        <div className="p-1.5 sm:p-6 flex-grow flex flex-col">
          <div className="bg-muted p-1 sm:p-3 rounded text-center font-bold text-[10px] sm:text-base mb-1.5 sm:mb-3 text-foreground">{plan.highlight}</div>
          <p className="text-[10px] sm:text-sm text-muted-foreground text-center mt-auto font-semibold">{plan.unavailable}</p>
        </div>
      </div>
    );
    return (
      <div
        className={`relative bg-card border rounded-lg sm:rounded-xl flex flex-col transition-all ${
          onSelect ? "cursor-pointer hover:shadow-lg active:scale-[0.98]" : ""
        } ${isPopular ? "" : "border-border"}`}
        style={isPopular ? { borderColor: brandColor, boxShadow: `0 0 0 1px ${brandColor}, 0 4px 12px rgba(0,0,0,0.08)` } : undefined}
        onClick={onSelect ? handleClick : undefined}
        role={onSelect ? "button" : undefined}
        tabIndex={onSelect ? 0 : undefined}
        onKeyDown={(e) => {
          if (onSelect && (e.key === "Enter" || e.key === " ")) {
            e.preventDefault();
            handleClick();
          }
        }}
      >
        {isPopular && (
          <span
            className="pointer-events-none absolute left-1/2 top-0 z-10 -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-full border bg-white px-2 py-[2px] text-[10px] leading-[10px] sm:text-[11px] sm:leading-[11px] font-extrabold uppercase tracking-[0.06em] text-neutral-900 shadow-sm"
            style={{ borderColor: brandColor }}
          >
            {tr.mostPopular}
          </span>
        )}
        <div className={`px-2 py-1.5 sm:p-6 ${textOnBrand} text-center rounded-t-[inherit]`} style={headStyle}>{/* A11Y-WCAG-1201-D4 */}
          <span className="text-base sm:text-4xl font-extrabold">{plan.price}</span>
        </div>
        <div className="p-1.5 sm:p-6 flex-grow flex flex-col">
          <div
            className="bg-muted p-1 sm:p-3 rounded text-center font-bold text-[10px] sm:text-base mb-1.5 sm:mb-3 text-foreground"
          >
            {plan.highlight}
          </div>
          {plan.badge && <p className="text-[10px] sm:text-xs text-center font-bold mb-1" style={{ color: a11yText(brandColor) }} data-testid="plan-badge">{plan.badge}</p>}{/* REFILL-PREVENT-TMO-1026 */}{/* A11Y-WCAG-1201-D4 */}
          {/* "Tap to continue" only on touch (mobile) — feedback Page 7 #2 */}
          <p className="sm:hidden text-[10px] text-muted-foreground text-center mt-auto font-medium">
            {onSelect ? tr.tapToContinue : ""}
          </p>
        </div>
      </div>
    );
  };

  return (
    <section className="max-w-7xl mx-auto px-2 sm:px-6 lg:px-8 pb-6">
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-x-2 gap-y-3 sm:gap-4 pt-2 sm:pt-3">
        {plans.map((plan, i) => {
          const isLast = i === plans.length - 1;
          // Orphan on 2-col (mobile/tablet) only when length is odd
          const orphan2 = isLast && plans.length % 2 !== 0;
          // Orphan on 3-col (desktop) when last row would have 1 item
          const rem3 = plans.length % 3;
          const orphan3 = isLast && rem3 === 1;
          // Build span classes per breakpoint
          const cls = [
            orphan2 ? "col-span-2" : "",
            // reset to 1 col on lg unless orphan there
            orphan3 ? "lg:col-span-3" : "lg:col-span-1",
          ].filter(Boolean).join(" ");
          return (
            <div key={i} className={cls}>
              <Card plan={plan} idx={i} />
            </div>
          );
        })}
      </div>
    </section>
  );
};
