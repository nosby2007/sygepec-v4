// Colors of a business website. The owner picks any two colors; this file makes sure the
// result stays readable: text on a button, and colored text on the page, always reach the
// WCAG AA ratio (4.5:1). Pure, shared by the server render and the Studio preview.
import { FONTS } from "@/lib/website-config";

// What each template paints when the owner keeps its own colors. `bg` and `surface` are the
// two backgrounds colored text can sit on.
export const PALETTES = {
  luxury: { scheme: "dark", bg: "#14110f", surface: "#1e1a17", text: "#f5efe6", muted: "#b9ada0", line: "#3a322b", primary: "#d1ab6f", accent: "#8f6b4a" },
  modern: { scheme: "light", bg: "#ffffff", surface: "#f4f6fa", text: "#131722", muted: "#586174", line: "#e1e6ee", primary: "#3b4fd9", accent: "#12a594" },
  corporate: { scheme: "light", bg: "#ffffff", surface: "#eef2f6", text: "#17222e", muted: "#51606f", line: "#d3dce5", primary: "#14436b", accent: "#c47a1c" },
  creative: { scheme: "light", bg: "#fff8ea", surface: "#ffffff", text: "#1d1420", muted: "#63566a", line: "#eadcc6", primary: "#d6336c", accent: "#ffc531" },
};

const channels = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const toHex = (rgb) => `#${rgb.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("")}`;

export function luminance(hex) {
  const [r, g, b] = channels(hex).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

export const mix = (hex, target, amount) => {
  const to = channels(target);
  return toHex(channels(hex).map((v, i) => v + (to[i] - v) * amount));
};

// Black or white text, whichever reads best on this color (always at least 4.5:1).
export const inkOn = (hex) => (contrast(hex, "#ffffff") >= contrast(hex, "#000000") ? "#ffffff" : "#000000");

// The same hue, darkened (light pages) or lightened (dark pages) until it is readable as
// text on every background given.
export function readable(hex, backgrounds, ratio = 4.5) {
  const target = luminance(backgrounds[0]) > 0.4 ? "#000000" : "#ffffff";
  for (let amount = 0; amount < 1; amount += 0.04) {
    const color = mix(hex, target, amount);
    if (backgrounds.every((bg) => contrast(color, bg) >= ratio)) return color;
  }
  return target;
}

const RADIUS = { rounded: "12px", pill: "999px", square: "2px" };

// The CSS variables every template reads (components/website/website.css).
export function themeVars(config) {
  const p = PALETTES[config.template];
  const primary = config.theme.primary || p.primary;
  const accent = config.theme.accent || p.accent;
  const font = FONTS[config.theme.font];
  const backgrounds = [p.bg, p.surface];
  return {
    "--bw-bg": p.bg,
    "--bw-surface": p.surface,
    "--bw-text": p.text,
    "--bw-muted": p.muted,
    "--bw-line": p.line,
    "--bw-primary": primary,
    "--bw-on-primary": inkOn(primary),
    "--bw-primary-text": readable(primary, backgrounds),
    "--bw-accent": accent,
    "--bw-on-accent": inkOn(accent),
    "--bw-accent-text": readable(accent, backgrounds),
    "--bw-heading": `${font.heading}, Georgia, system-ui, sans-serif`,
    "--bw-body": `${font.body}, system-ui, sans-serif`,
    "--bw-btn-radius": RADIUS[config.theme.button],
    colorScheme: p.scheme,
  };
}

// For the Studio: true when a chosen color had to be adjusted to stay readable as text.
export function adjustedForText(hex, template) {
  const p = PALETTES[template];
  return Boolean(hex) && readable(hex, [p.bg, p.surface]) !== hex;
}
