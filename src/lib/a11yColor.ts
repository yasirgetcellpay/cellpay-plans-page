// A11Y-WCAG-1201-D3 B3: WCAG AA (1.4.3) colors derived from a carrier brand color. Pure functions, no dependencies. // A11Y-WCAG-1201-D4: also landers, home, carrier pages, footer bars
// Brand colors arrive as "#rrggbb", "#rgb", "rgb(...)" or "hsl(h,s%,l%)". Unknown formats and colors that already pass are returned unchanged.
type RGB = [number, number, number];
const WHITE: RGB = [255, 255, 255];
const INK: RGB = [17, 17, 17];
const AA = 4.5; // normal text
const TARGET = 4.6; // small margin over AA for darkened shades
function hslToRgb(h: number, s: number, l: number): RGB {
  s /= 100; l /= 100;
  const k = (n: number) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return [Math.round(255 * f(0)), Math.round(255 * f(8)), Math.round(255 * f(4))];
}
function rgbToHsl([r, g, b]: RGB): [number, number, number] {
  const R = r / 255, G = g / 255, B = b / 255;
  const max = Math.max(R, G, B), min = Math.min(R, G, B), l = (max + min) / 2, d = max - min;
  if (!d) return [0, 0, l * 100];
  const s = d / (1 - Math.abs(2 * l - 1));
  const h = max === R ? ((G - B) / d + (G < B ? 6 : 0)) : max === G ? (B - R) / d + 2 : (R - G) / d + 4;
  return [h * 60, s * 100, l * 100];
}
export function parseColor(c: string): RGB | null {
  const s = (c || "").trim().toLowerCase();
  let m = s.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/);
  if (m) { const h = m[1].length === 3 ? m[1].split("").map((x) => x + x).join("") : m[1]; return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)) as RGB; }
  m = s.match(/^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)/);
  if (m) return [m[1], m[2], m[3]].map((x) => Math.min(255, Math.max(0, Math.round(+x)))) as RGB;
  m = s.match(/^hsla?\(\s*([\d.]+)(?:deg)?[\s,]+([\d.]+)%[\s,]+([\d.]+)%/);
  if (m) return hslToRgb(+m[1], +m[2], +m[3]);
  return null;
}
const lin = (v: number) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
const lum = ([r, g, b]: RGB) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
export const contrastRatio = (a: RGB, b: RGB) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const hex = (c: RGB) => "#" + c.map((x) => x.toString(16).padStart(2, "0")).join("");
/** Same hue and saturation, lower lightness, until `against` (default white) reaches 4.6:1 against it. A11Y-WCAG-1201-D4 */
function darken(c: RGB, against: RGB = WHITE): string { // A11Y-WCAG-1201-D4: optional `against`; default keeps D3 results
  const [h, s, l] = rgbToHsl(c);
  for (let L = Math.floor(l); L >= 0; L -= 1) { const x = hslToRgb(h, s, L); if (contrastRatio(x, against) >= TARGET) return hex(x); } // A11Y-WCAG-1201-D4
  return "#111111";
}
/** Brand-colored text on a white/light background (`bg`, default white). Unchanged when it already passes 4.5:1. A11Y-WCAG-1201-D4 */
export function a11yText(c: string, bg: string = "#ffffff"): string { // A11Y-WCAG-1201-D4: optional bg; omitted = unchanged D3 result
  const p = parseColor(c);
  const b = parseColor(bg) ?? WHITE; // A11Y-WCAG-1201-D4
  if (!p || contrastRatio(p, b) >= AA) return c; // A11Y-WCAG-1201-D4
  return darken(p, b); // A11Y-WCAG-1201-D4
}
/** A11Y-WCAG-1201-D4: brand-colored text on a dark background (`bg`, default #121212). Unchanged when it already passes 4.5:1;
 *  otherwise the same hue and saturation with higher lightness until it reaches 4.6:1. A11Y-WCAG-1201-D4 */
export function a11yOnDark(c: string, bg: string = "#121212"): string { // A11Y-WCAG-1201-D4
  const p = parseColor(c); // A11Y-WCAG-1201-D4
  const b = parseColor(bg) ?? [18, 18, 18] as RGB; // A11Y-WCAG-1201-D4
  if (!p || contrastRatio(p, b) >= AA) return c; // A11Y-WCAG-1201-D4
  const [h, s, l] = rgbToHsl(p); // A11Y-WCAG-1201-D4
  for (let L = Math.ceil(l); L <= 100; L += 1) { const x = hslToRgb(h, s, L); if (contrastRatio(x, b) >= TARGET) return hex(x); } // A11Y-WCAG-1201-D4
  return "#ffffff"; // A11Y-WCAG-1201-D4
} // A11Y-WCAG-1201-D4
/** A brand fill behind white text. Unchanged when white passes 4.5:1. Light fills (#111 at >= 7.9:1, e.g. Straight Talk lime, H2O, Net10)
 *  keep the brand fill and switch the text to #111; other fills get a darker shade of the same hue and keep white text. */
export function a11yFill(c: string): { bg: string; fg?: string } {
  const p = parseColor(c);
  if (!p || contrastRatio(p, WHITE) >= AA) return { bg: c };
  if (contrastRatio(p, INK) >= 7.9) return { bg: c, fg: "#111111" };
  return { bg: darken(p) };
}
