import { Cormorant_Garamond, Fraunces, Playfair_Display, Space_Grotesk } from "next/font/google";

// The fonts an owner can choose (lib/website-config.js FONTS), next to Outfit and Inter that
// the root layout already loads. next/font hosts them with the app at build time, which the
// Content Security Policy requires. Not preloaded: a browser only downloads the one a page
// really uses.
const playfair = Playfair_Display({ subsets: ["latin", "latin-ext"], variable: "--font-playfair", preload: false, display: "swap" });
const cormorant = Cormorant_Garamond({ subsets: ["latin", "latin-ext"], variable: "--font-cormorant", preload: false, display: "swap", weight: ["500", "600", "700"] });
const grotesk = Space_Grotesk({ subsets: ["latin", "latin-ext"], variable: "--font-grotesk", preload: false, display: "swap" });
const fraunces = Fraunces({ subsets: ["latin", "latin-ext"], variable: "--font-fraunces", preload: false, display: "swap" });

export const websiteFonts = [playfair, cormorant, grotesk, fraunces].map((f) => f.variable).join(" ");
