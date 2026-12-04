import "server-only";
import { after } from "next/server";
import { headers } from "next/headers";
import { looksLikeBot, recordEvent } from "@/lib/directory-promo";

// Counts one page view for the owner's stats after the page is sent. Crawlers and link
// previews are skipped; nothing about the visitor is stored.
export async function countView(key) {
  const userAgent = (await headers()).get("user-agent") || "";
  if (looksLikeBot(userAgent)) return;
  after(() => recordEvent(key, "views"));
}