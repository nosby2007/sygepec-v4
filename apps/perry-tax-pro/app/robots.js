const SITE = process.env.NEXT_PUBLIC_SITE_URL || "https://innovacaresoftware.com";

const PRIVATE = ["/admin/", "/portal/", "/api/", "/m/", "/login", "/register", "/business/register", "/business/*/booking/", "/pay/", "/feedback/", "/unsubscribe/"];

// Search and AI assistant crawlers are welcome on the public pages, so the practice can be
// found and cited by Google, Bing (which also feeds ChatGPT search and Copilot), ChatGPT,
// Claude, Perplexity, Gemini and Apple. A crawler named in its own group ignores the "*"
// group, so each one gets the same private paths.
const AI_AND_SEARCH = [
  "Googlebot", "Google-Extended", "Bingbot", "GPTBot", "OAI-SearchBot", "ChatGPT-User",
  "ClaudeBot", "Claude-SearchBot", "Claude-User", "PerplexityBot", "Perplexity-User",
  "Applebot", "Applebot-Extended", "DuckDuckBot", "Googlebot-Image", "Amazonbot", "meta-externalagent", "CCBot",
];

// Link-preview fetchers (shared links on Facebook, WhatsApp, X, LinkedIn, Slack...). They
// are also covered by "*", but are named so a future rule for "*" never hides previews.
const PREVIEWS = ["facebookexternalhit", "Facebot", "Twitterbot", "LinkedInBot", "WhatsApp", "Slackbot", "TelegramBot", "Discordbot", "Pinterestbot"];

export default function robots() {
  return {
    rules: [
      { userAgent: "*", allow: "/", disallow: PRIVATE },
      { userAgent: AI_AND_SEARCH, allow: ["/", "/llms.txt"], disallow: PRIVATE },
      { userAgent: PREVIEWS, allow: "/", disallow: PRIVATE },
    ],
    sitemap: new URL("/sitemap.xml", SITE).toString(),
    host: SITE,
  };
}
