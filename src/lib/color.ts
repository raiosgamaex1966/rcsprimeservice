// Color helpers — convert a HEX color (#RRGGBB) into the design tokens we apply
// to <html> as CSS custom properties (--primary, --primary-foreground, --ring,
// --primary-soft, --accent, --accent-foreground, --gradient-brand,
// --sidebar-primary, --sidebar-ring, --sidebar-accent, --sidebar-accent-foreground).
//
// The whole token palette uses oklch in src/styles.css, so we convert the user
// HEX → oklch and derive harmonious shades around it.

const HEX_RE = /^#([0-9A-Fa-f]{6})$/;

export function isValidHex(input: string): boolean {
  return HEX_RE.test(input.trim());
}

export function normalizeHex(input: string): string | null {
  const v = input.trim();
  if (!isValidHex(v)) return null;
  return "#" + v.slice(1).toUpperCase();
}

// ---- HEX → linear sRGB → OKLab → OKLCH ---------------------------------

function srgbToLinear(c: number): number {
  const x = c / 255;
  return x <= 0.04045 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4);
}

type Oklch = { l: number; c: number; h: number };

export function hexToOklch(hex: string): Oklch | null {
  const v = normalizeHex(hex);
  if (!v) return null;
  const r = srgbToLinear(parseInt(v.slice(1, 3), 16));
  const g = srgbToLinear(parseInt(v.slice(3, 5), 16));
  const b = srgbToLinear(parseInt(v.slice(5, 7), 16));

  // linear sRGB → LMS (via OKLab matrix)
  const l_ = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m_ = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s_ = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);

  const L = 0.2104542553 * l_ + 0.793617785 * m_ - 0.0040720468 * s_;
  const A = 1.9779984951 * l_ - 2.428592205 * m_ + 0.4505937099 * s_;
  const B = 0.0259040371 * l_ + 0.7827717662 * m_ - 0.808675766 * s_;

  const C = Math.sqrt(A * A + B * B);
  let H = (Math.atan2(B, A) * 180) / Math.PI;
  if (H < 0) H += 360;

  return { l: L, c: C, h: H };
}

function oklchStr({ l, c, h }: Oklch): string {
  return `oklch(${l.toFixed(4)} ${c.toFixed(4)} ${h.toFixed(2)})`;
}

// ---- Derived shades + readable foreground -------------------------------

// Pick black or white text depending on the primary's perceptual lightness.
// OKLab L ranges 0..1; ~0.62 is a sensible threshold for legibility.
export function pickForeground(primary: Oklch): Oklch {
  return primary.l >= 0.62
    ? { l: 0.18, c: 0.02, h: primary.h } // dark text on light brand
    : { l: 0.985, c: 0, h: primary.h };  // white text on dark brand
}

function clamp(v: number, min: number, max: number) {
  return Math.max(min, Math.min(max, v));
}

export type ThemeVarSet = Record<string, string>;

/**
 * Build the full set of CSS variables to apply for a given primary HEX.
 * Returns null if the HEX is invalid. Includes a complementary "primary-glow"
 * for the brand gradient and tinted soft/accent variants.
 */
export function buildPrimaryVars(hex: string, mode: "light" | "dark"): ThemeVarSet | null {
  const primary = hexToOklch(hex);
  if (!primary) return null;

  // In dark mode lift the primary lightness a bit so it stays vivid on dark surfaces.
  const liftedPrimary: Oklch =
    mode === "dark"
      ? { l: clamp(primary.l + 0.08, 0.45, 0.82), c: primary.c, h: primary.h }
      : primary;

  const fg = pickForeground(liftedPrimary);

  // Soft / accent: very light tint of the brand for muted surfaces.
  const soft: Oklch =
    mode === "dark"
      ? { l: 0.27, c: clamp(primary.c * 0.55, 0, 0.08), h: primary.h }
      : { l: 0.96, c: clamp(primary.c * 0.25, 0, 0.04), h: primary.h };

  const accentFg: Oklch =
    mode === "dark"
      ? { l: 0.85, c: clamp(primary.c * 0.7, 0, 0.12), h: primary.h }
      : { l: 0.4, c: clamp(primary.c * 0.85, 0, 0.12), h: primary.h };

  // Glow: slightly lighter + hue-shifted for the gradient.
  const glow: Oklch = {
    l: clamp(liftedPrimary.l + 0.1, 0, 0.95),
    c: liftedPrimary.c,
    h: (liftedPrimary.h + 25) % 360,
  };

  const primaryStr = oklchStr(liftedPrimary);
  const fgStr = oklchStr(fg);
  const softStr = oklchStr(soft);
  const accentFgStr = oklchStr(accentFg);
  const glowStr = oklchStr(glow);

  return {
    "--primary": primaryStr,
    "--primary-foreground": fgStr,
    "--primary-soft": softStr,
    "--accent": softStr,
    "--accent-foreground": accentFgStr,
    "--ring": primaryStr,
    "--sidebar-primary": primaryStr,
    "--sidebar-primary-foreground": fgStr,
    "--sidebar-accent": softStr,
    "--sidebar-accent-foreground": accentFgStr,
    "--sidebar-ring": primaryStr,
    "--gradient-brand": `linear-gradient(135deg, ${primaryStr}, ${glowStr})`,
  };
}

/**
 * Apply a HEX brand color to the document root. Removes overrides if hex is null.
 */
export function applyBrandColor(hex: string | null, mode: "light" | "dark"): void {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  const keys = [
    "--primary",
    "--primary-foreground",
    "--primary-soft",
    "--accent",
    "--accent-foreground",
    "--ring",
    "--sidebar-primary",
    "--sidebar-primary-foreground",
    "--sidebar-accent",
    "--sidebar-accent-foreground",
    "--sidebar-ring",
    "--gradient-brand",
  ];

  if (!hex) {
    keys.forEach((k) => root.style.removeProperty(k));
    return;
  }

  const vars = buildPrimaryVars(hex, mode);
  if (!vars) return;
  Object.entries(vars).forEach(([k, v]) => root.style.setProperty(k, v));
}
