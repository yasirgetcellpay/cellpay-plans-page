// A11Y-WCAG-1201 B4: Accessibility Statement, exact approved text (a11y/2026-11-30/ACCESSIBILITY-STATEMENTS.md, Parvez Nov 30 2026 8:41 PM CT).
// Shared by src/pages/Accessibility.tsx and the static shell in vite.config.ts. Contact = support email only (no phone).
export type A11yInline = string | { href: string; text: string };
export type A11yBlock = { lead?: string; p: A11yInline[]; list?: A11yInline[][] };
export type A11yPage = { lang: "en" | "es"; path: string; title: string; description: string; h1: string; blocks: A11yBlock[]; reviewed: string };
export const A11Y_PAGES: Record<"en" | "es", A11yPage> = {
  en: {
    lang: "en",
    path: "/accessibility",
    title: "Accessibility Statement — CellPay",
    description: "CellPay wants everyone, including people with disabilities, to be able to pay their phone bill and add airtime on our website.",
    h1: "Accessibility Statement",
    blocks: [
      { p: ["CellPay wants everyone, including people with disabilities, to be able to pay their phone bill and add airtime on our website."] },
      { lead: "Our goal.", p: [" We are working to meet the Web Content Accessibility Guidelines (WCAG) 2.1 Level AA. We test our pages with automated tools and by hand, using a keyboard only and with screen readers, and we fix problems as we find them. Some parts of the site may not be fully accessible yet, and we are working on them."] },
      { lead: "Pages and services from other companies.", p: [" Some payment options (for example Google Pay, PayPal, Cash App and Klarna) open screens run by those companies. We can't control those screens, but we will help you finish your payment another way if one of them doesn't work for you."] },
      { lead: "Need help or found a problem?", p: [" Tell us and we'll help you complete your payment:"], list: [
        ["Email: ", { href: "mailto:support@getcellpay.com?subject=Accessibility", text: "support@getcellpay.com" }, " (put \"Accessibility\" in the subject)"],
        ["Hours: Monday – Friday 9:00 AM – 6:00 PM ET; Saturday – Sunday 10:00 AM – 4:00 PM ET"],
      ] },
      { p: ["Please tell us the page, what you were trying to do, and the device, browser and any assistive technology you use. You do not need to share any card details. We aim to reply within 2 business days."] },
      { lead: "How we handle feedback.", p: [" Each report is logged, reviewed by our team, and fixed or given a workaround. We let you know what we did."] },
    ],
    reviewed: "This statement was last reviewed on November 30, 2026.",
  },
  es: {
    lang: "es",
    path: "/es/accesibilidad",
    title: "Declaración de accesibilidad — CellPay",
    description: "CellPay quiere que todas las personas, incluidas las personas con discapacidad, puedan pagar su factura y agregar saldo en nuestro sitio web.",
    h1: "Declaración de accesibilidad",
    blocks: [
      { p: ["CellPay quiere que todas las personas, incluidas las personas con discapacidad, puedan pagar su factura y agregar saldo en nuestro sitio web."] },
      { lead: "Nuestra meta.", p: [" Trabajamos para cumplir con las Pautas de Accesibilidad para el Contenido Web (WCAG) 2.1, nivel AA. Revisamos nuestras páginas con herramientas automáticas y manualmente, solo con teclado y con lectores de pantalla, y corregimos los problemas que encontramos. Es posible que algunas partes del sitio aún no sean totalmente accesibles; estamos trabajando en ellas."] },
      { lead: "Servicios de otras empresas.", p: [" Algunas opciones de pago (por ejemplo Google Pay, PayPal, Cash App y Klarna) abren pantallas de esas empresas. No las controlamos, pero le ayudaremos a completar su pago de otra forma si alguna no le funciona."] },
      { lead: "¿Necesita ayuda o encontró un problema?", p: [" Escríbanos y le ayudaremos a completar su pago:"], list: [
        ["Correo: ", { href: "mailto:support@getcellpay.com?subject=Accesibilidad", text: "support@getcellpay.com" }, " (escriba \"Accesibilidad\" en el asunto)"],
        ["Horario: lunes a viernes de 9:00 a. m. a 6:00 p. m. ET; sábado y domingo de 10:00 a. m. a 4:00 p. m. ET"],
      ] },
      { p: ["Indíquenos la página, qué intentaba hacer y su dispositivo, navegador y tecnología de asistencia. Respondemos en un plazo de 2 días hábiles."] },
      { lead: "Cómo atendemos sus comentarios.", p: [" Registramos y revisamos cada reporte, y lo corregimos o le damos otra forma de completar su pago. Le avisamos lo que hicimos."] },
    ],
    reviewed: "Última revisión: 30 de noviembre de 2026.",
  },
};
export const a11yPageForPath = (pathname: string): A11yPage => (/^\/es(\/|$)/.test(pathname) ? A11Y_PAGES.es : A11Y_PAGES.en);
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const inlineHtml = (x: A11yInline): string => (typeof x === "string" ? esc(x) : `<a href="${esc(x.href)}" class="underline font-semibold">${esc(x.text)}</a>`);
// Same markup and classes as src/pages/Accessibility.tsx, so the text paints before the app code runs and sits in the same place after.
export const a11yMainHtml = (pg: A11yPage): string =>
  `<main id="main" class="flex-1 max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12">` +
  `<h1 class="text-3xl font-extrabold text-foreground mb-6">${esc(pg.h1)}</h1>` +
  `<div class="space-y-5 text-foreground leading-relaxed text-sm">` +
  pg.blocks.map((b) =>
    `<p>${b.lead ? `<strong class="font-bold">${esc(b.lead)}</strong>` : ""}${b.p.map(inlineHtml).join("")}</p>` +
    (b.list ? `<ul class="list-disc pl-6 space-y-1">${b.list.map((li) => `<li>${li.map(inlineHtml).join("")}</li>`).join("")}</ul>` : "")).join("") +
  `<p class="italic">${esc(pg.reviewed)}</p>` +
  `</div></main>`;
