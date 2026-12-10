// Display helpers shared by the mobile screens (server and client).
import { formatMoney } from "@/lib/regions";
export const initials = (name) => String(name || "?").split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase() || "?";

// currency: the business's (currencyOf(profile) in lib/regions.js); USD when not given.
export const dollars = (cents, currency = "USD") => formatMoney(cents, currency || "USD");

export const shortDay = (iso) => (iso ? new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" }) : "—");
