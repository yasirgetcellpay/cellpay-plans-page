// A11Y-WCAG-1201 B4: /accessibility + /es/accesibilidad (text in src/content/accessibilityStatement.ts; same markup as the static shell).
import { Fragment, useEffect } from "react";
import { useLocation } from "react-router-dom";
import { Navbar } from "@/components/Navbar";
import { CarrierFooter } from "@/components/CarrierFooter";
import { applySeoHead } from "@/lib/seo";
import { a11yPageForPath, type A11yInline } from "@/content/accessibilityStatement";
const Inline = ({ x }: { x: A11yInline }) => (typeof x === "string" ? <>{x}</> : <a href={x.href} className="underline font-semibold">{x.text}</a>);
const Accessibility = () => {
  const { pathname } = useLocation();
  const pg = a11yPageForPath(pathname);
  useEffect(() => { applySeoHead({ title: pg.title, description: pg.description, path: pg.path }); }, [pg]);
  return (
    <div className="min-h-screen flex flex-col bg-background" lang={pg.lang}>
      <Navbar />
      <main id="main" className="flex-1 max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <h1 className="text-3xl font-extrabold text-foreground mb-6">{pg.h1}</h1>
        <div className="space-y-5 text-foreground leading-relaxed text-sm">
          {pg.blocks.map((b, i) => (
            <Fragment key={i}>
              <p>{b.lead && <strong className="font-bold">{b.lead}</strong>}{b.p.map((x, j) => <Inline key={j} x={x} />)}</p>
              {b.list && <ul className="list-disc pl-6 space-y-1">{b.list.map((li, k) => <li key={k}>{li.map((x, j) => <Inline key={j} x={x} />)}</li>)}</ul>}
            </Fragment>
          ))}
          <p className="italic">{pg.reviewed}</p>
        </div>
      </main>
      <CarrierFooter brandColor="hsl(101,67%,44%)" carrierName="CellPay" lang={pg.lang} />
    </div>
  );
};
export default Accessibility;
