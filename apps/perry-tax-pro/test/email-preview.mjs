// Writes the booking emails to out/email-preview/*.html to look at them in a browser.
// node --import ./test/node-hooks.mjs test/email-preview.mjs
import { mkdirSync, writeFileSync } from "node:fs";
import { customerMessage, feedbackMessage, ownerAlert } from "../lib/business-notify-shared.js";

const profile = { name: "Glamour African Hair Braiding", slug: "glamour-african-hair-braiding", phone: "(478) 960-0406", address: "211 Rusty Plow Ln", city: "Perry", state: "GA", zip: "31069" };
const booking = { customerName: "Awa Diallo", customerEmail: "awa@example.test", customerPhone: "+14785550100", serviceName: "Boho Knotless", startMs: Date.parse("2026-12-12T15:30:00Z"), durationMinutes: 150, timeZone: "America/New_York", status: "CONFIRMED", staffName: "Sandra" };
const dir = new URL("../out/email-preview/", import.meta.url);
mkdirSync(dir, { recursive: true });
writeFileSync(new URL("booked.html", dir), customerMessage("NEW", booking, profile, { manageUrl: "/b/Ab3dE9xK2pQr" }).html);
writeFileSync(new URL("owner-request.html", dir), ownerAlert("NEW", { ...booking, status: "REQUESTED" }, profile).html);
writeFileSync(new URL("feedback.html", dir), feedbackMessage(booking, profile, "https://innovacaresoftware.com/feedback/tok").html);
console.log("written", dir.pathname);
