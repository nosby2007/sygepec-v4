// The design of a business's public website: template, colors, font, buttons, menu style and
// sections. Pure, shared by the server (validation) and the Studio (form and live preview).
//
// Only the design lives here. Names, prices, photos, hours, team and reviews stay where the
// owner already manages them; nothing in this config repeats them. Nothing is HTML or code:
// every value is one of a fixed list, a #rrggbb color or a short plain-text title.

export const WEBSITE_SCHEMA_VERSION = 1;

export const TEMPLATES = {
  luxury: { label: "Luxury", text: "Dark, quiet and spacious, with a menu-style price list.", font: "cormorant", button: "square", nav: "centered" },
  modern: { label: "Modern", text: "Bright and clear, with photo cards for every service.", font: "outfit", button: "rounded", nav: "bar" },
  corporate: { label: "Corporate", text: "Structured and informative: contact and hours come first.", font: "inter", button: "square", nav: "bar" },
  creative: { label: "Creative", text: "Bold color, oversized type and a photo wall.", font: "grotesk", button: "pill", nav: "compact" },
};
export const TEMPLATE_IDS = Object.keys(TEMPLATES);
export const DEFAULT_TEMPLATE = "modern";

// Fonts are hosted with the app (components/website/fonts.js); the CSS variables are set there.
export const FONTS = {
  outfit: { label: "Outfit", text: "Friendly and geometric", heading: "var(--font-outfit)", body: "var(--font-inter)" },
  inter: { label: "Inter", text: "Neutral and very readable", heading: "var(--font-inter)", body: "var(--font-inter)" },
  playfair: { label: "Playfair", text: "Editorial, high contrast", heading: "var(--font-playfair)", body: "var(--font-inter)" },
  cormorant: { label: "Cormorant", text: "Refined and classic", heading: "var(--font-cormorant)", body: "var(--font-outfit)" },
  grotesk: { label: "Space Grotesk", text: "Technical with character", heading: "var(--font-grotesk)", body: "var(--font-inter)" },
  fraunces: { label: "Fraunces", text: "Warm and soft", heading: "var(--font-fraunces)", body: "var(--font-outfit)" },
};

export const BUTTONS = { rounded: "Rounded", pill: "Pill", square: "Square" };
export const NAVS = { bar: "Logo left, links right", centered: "Logo centered, links below", compact: "Compact, menu button" };

// The hero is always first and always shown, so it is not a section here.
export const SECTIONS = {
  services: { title: "Services", text: "Your public services, with prices and durations" },
  gallery: { title: "Our work", text: "Photos from your portfolio" },
  about: { title: "About us", text: "The description from your business details" },
  team: { title: "Meet the team", text: "Active team members who take bookings" },
  reviews: { title: "What clients say", text: "Reviews you featured, with the client's consent" },
  contact: { title: "Visit and contact", text: "Phone, email, address, directions and hours" },
};
export const SECTION_IDS = Object.keys(SECTIONS);
export const TITLE_MAX = 60;

const HEX = /^#[0-9a-f]{6}$/;
export const cleanHex = (value) => {
  const text = String(value ?? "").trim().toLowerCase();
  const full = /^#[0-9a-f]{3}$/.test(text) ? `#${[...text.slice(1)].map((c) => c + c).join("")}` : text;
  return HEX.test(full) ? full : null;
};

const cleanTitle = (value) => String(value ?? "").replace(/[\u0000-\u001f\u007f<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, TITLE_MAX);
const has = (map, key) => typeof key === "string" && Object.hasOwn(map, key);

export function defaultConfig(template = DEFAULT_TEMPLATE) {
  const id = has(TEMPLATES, template) ? template : DEFAULT_TEMPLATE;
  const { font, button, nav } = TEMPLATES[id];
  return {
    schemaVersion: WEBSITE_SCHEMA_VERSION,
    template: id,
    // null = the template's own color.
    theme: { primary: null, accent: null, font, button, nav },
    // "" = the standard title.
    sections: SECTION_IDS.map((key) => ({ id: key, enabled: true, title: "" })),
  };
}

// Another template: its own font, buttons and menu come with it; the owner's colors, section
// order, titles and choices stay.
export function withTemplate(config, template) {
  const { theme } = defaultConfig(template);
  return { ...config, template, theme: { ...theme, primary: config.theme.primary, accent: config.theme.accent } };
}

// Strict: what the server accepts from the Studio. Unknown keys are dropped, bad values are
// errors. Every section appears exactly once in the result.
export function parseWebsiteConfig(input) {
  const src = input && typeof input === "object" && !Array.isArray(input) ? input : {};
  const errors = [];
  if (src.schemaVersion !== undefined && src.schemaVersion !== WEBSITE_SCHEMA_VERSION) errors.push("This page was opened with another version of the Studio. Reload it.");
  if (!has(TEMPLATES, src.template)) errors.push("Choose a template.");
  const base = defaultConfig(src.template);
  const theme = src.theme && typeof src.theme === "object" ? src.theme : {};
  const color = (key, label) => {
    if (theme[key] === null || theme[key] === undefined || theme[key] === "") return null;
    const hex = cleanHex(theme[key]);
    if (!hex) errors.push(`${label} must be a color like #1e63d6.`);
    return hex;
  };
  const pick = (map, key, message) => {
    if (theme[key] === undefined) return base.theme[key];
    if (!has(map, theme[key])) errors.push(message);
    return has(map, theme[key]) ? theme[key] : base.theme[key];
  };
  const sections = [];
  for (const item of Array.isArray(src.sections) ? src.sections : base.sections) {
    const id = item?.id;
    if (!has(SECTIONS, id)) errors.push("Unknown section.");
    else if (sections.some((s) => s.id === id)) errors.push(`The ${SECTIONS[id].title} section appears twice.`);
    else sections.push({ id, enabled: item.enabled !== false, title: cleanTitle(item.title) });
  }
  for (const id of SECTION_IDS) if (!sections.some((s) => s.id === id)) sections.push({ id, enabled: true, title: "" });
  // Built before the errors are returned: color() and pick() add to them.
  const config = {
    schemaVersion: WEBSITE_SCHEMA_VERSION,
    template: base.template,
    theme: {
      primary: color("primary", "The main color"),
      accent: color("accent", "The accent color"),
      font: pick(FONTS, "font", "Choose a font from the list."),
      button: pick(BUTTONS, "button", "Choose a button style from the list."),
      nav: pick(NAVS, "nav", "Choose a menu style from the list."),
    },
    sections,
  };
  return { errors: [...new Set(errors)], config };
}

// Lenient: what a stored config becomes when it is read. A missing, damaged or newer document
// never breaks a public page: bad values fall back to the defaults. Future versions migrate
// their older documents here first.
export function normalizeConfig(stored) {
  if (!stored || typeof stored !== "object") return defaultConfig();
  const sections = (Array.isArray(stored.sections) ? stored.sections : []).filter((s, i, all) => has(SECTIONS, s?.id) && all.findIndex((x) => x?.id === s.id) === i);
  return parseWebsiteConfig({ ...stored, schemaVersion: WEBSITE_SCHEMA_VERSION, template: has(TEMPLATES, stored.template) ? stored.template : DEFAULT_TEMPLATE, sections }).config;
}

export const sameConfig = (a, b) => JSON.stringify(normalizeConfig(a)) === JSON.stringify(normalizeConfig(b));
export const sectionTitle = (section) => section.title || SECTIONS[section.id].title;
