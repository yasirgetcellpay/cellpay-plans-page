// A11Y-WCAG-1201 A5: iframes injected by payment SDKs get an accessible title; the blank helper frame is hidden from
// assistive tech and the Tab order. Attributes only: no layout, no behavior change. Runs only while checkout is mounted.
import { useEffect } from "react";
const fix = (f: HTMLIFrameElement) => {
  if (f.getAttribute("title")) return;
  const src = f.getAttribute("src") || "";
  if (/pay\.google\.com/i.test(src)) f.setAttribute("title", "Google Pay");
  else if (!src || src === "about:blank") { f.setAttribute("aria-hidden", "true"); f.setAttribute("tabindex", "-1"); }
};
export function useA11yFrameTitles() {
  useEffect(() => {
    if (typeof document === "undefined" || typeof MutationObserver === "undefined") return;
    const scan = () => document.querySelectorAll("iframe").forEach((f) => fix(f as HTMLIFrameElement));
    scan();
    const mo = new MutationObserver((recs) => {
      for (const r of recs) for (const n of Array.from(r.addedNodes)) {
        if (n instanceof HTMLIFrameElement) fix(n);
        else if (n instanceof Element && n.querySelector("iframe")) n.querySelectorAll("iframe").forEach((f) => fix(f as HTMLIFrameElement));
      }
    });
    mo.observe(document.body, { childList: true, subtree: true });
    return () => mo.disconnect();
  }, []);
}
