// Two demo businesses for looking at the Website Studio locally: a US salon with photos, a team
// and reviews, and a French one without any photo. Emulator only, after test/seed-emulators.mjs
// (docs/INNOVACARE-WEBSITE-STUDIO-V1.md, "Running it locally"). Invented names and reviews.
import { readFile } from "node:fs/promises";

await import("./seed-emulators.mjs");
const fb = await import("@/lib/firebase");
const biz = await import("@/lib/business-booking");

const TEST_PASSWORD = "local-emulator-pass-123";
const T = "perry-tax-pro";
const at = (n) => new Date(Date.now() - n * 60_000).toISOString();
const signIn = async (email, name) => {
  const auth = await fb.signUpWithPassword(email, TEST_PASSWORD, name).catch(() => fb.signInWithPassword(email, TEST_PASSWORD));
  return { uid: auth.localId, id: auth.localId, idToken: auth.idToken, name, email, role: "CLIENT", accountType: "BUSINESS" };
};

async function service(s, id, name, priceCents, durationMinutes, description, imagePath = null) {
  await fb.setDocument(`taxBusinessServices/${id}`, { tenantId: T, ownerUid: s.uid, name, priceCents, durationMinutes, description, active: true, public: true, imagePath, createdAt: at(0), updatedAt: at(0) }, "owner");
}
async function review(s, id, rating, displayName, serviceName, comment) {
  await fb.setDocument(`bizFeedback/${id}`, { tenantId: T, businessId: s.uid, bookingId: id, rating, comment, displayName, serviceName, publishConsent: true, featured: true, createdAt: at(rating), seenAt: at(0) }, "owner");
}

// The salon from seed-emulators.mjs, completed.
const salon = await signIn("owner@example.test", "Dana Owner");
const photo = async (file, name) => {
  const path = `biz/${salon.uid}/public/${name}.jpg`;
  await fb.uploadObject(path, await readFile(new URL(`../public/photos/${file}.jpg`, import.meta.url)), "image/jpeg", "owner");
  return path;
};
const [cover, portrait, desk] = [await photo("shop", "cover"), await photo("owner", "portrait"), await photo("consult", "desk")];
await biz.setProfileImage(salon, "coverPath", cover);
await fb.patchFields(`bizProfiles/${salon.uid}`, { description: "We opened Maple Street Studio to take our time. One client per chair, no double booking, and a proper conversation before anyone picks up the scissors.\n\nTell us how much time you want to spend on your hair in the morning. We cut for that." }, "owner");
await service(salon, "svc-cut", "Haircut", 4500, 45, "Wash, cut and style, with a short consultation before we start.", cover);
await service(salon, "svc-colour", "Colour", 9000, 90, "Full colour with consultation. We test a strand first if you are new to the studio.", portrait);
await service(salon, "svc-gloss", "Gloss and blow-dry", 5500, 40, "Shine between two colour appointments.");
await service(salon, "svc-consult", "Wedding consultation", 3000, 30, "Bring photos of the dress and the hair you like. We plan the trial together.", desk);
for (const [i, [path, caption]] of [[cover, "The studio floor"], [portrait, "Short natural cut"], [desk, "Planning a wedding trial"], [cover, "Front desk"], [portrait, ""]].entries())
  await fb.setDocument(`bizPortfolio/demo-photo-${i}`, { tenantId: T, businessId: salon.uid, path, caption, createdAt: at(i) }, "owner");
await review(salon, "demo-review-1", 5, "Renee T.", "Haircut", "First time in years I left without fixing it myself in the car.");
await review(salon, "demo-review-2", 5, "Marcus B.", "Haircut", "On time, quiet, and exactly the cut I asked for.");
await review(salon, "demo-review-3", 4, "Ines P.", "Colour", "Took longer than planned, but the colour held for two months.");

// Outside the US: euros, French address, 24-hour times, no photo at all.
const bakery = await signIn("paris@example.test", "Camille Owner");
await fb.setDocument(`taxUsers/${bakery.uid}`, { uid: bakery.uid, name: bakery.name, email: bakery.email, phone: null, role: "CLIENT", accountType: "BUSINESS", tenantId: T, createdAt: at(0), updatedAt: at(0) }, "owner");
const open = [{ start: "08:30", end: "12:30" }, { start: "14:00", end: "19:00" }];
await biz.saveProfile(bakery, {
  name: "Atelier Levain", slug: "atelier-levain", tagline: "Cours de pain au levain, en petit groupe", description: "", phone: "+33612345678", email: "", address: "1 rue Exemple", city: "Lyon", zip: "69001",
  status: "PUBLISHED", publicBooking: true, autoConfirm: true,
  booking: { country: "FR", timeZone: "Europe/Paris", slotMinutes: 30, minNoticeHours: 2, horizonDays: 30, cancelCutoffHours: 24, maxReschedules: 2, bufferMinutes: 0, capacity: 1, weekly: Object.fromEntries([2, 3, 4, 5, 6].map((d) => [d, open])), closedDates: [] },
});
await service(bakery, "svc-levain", "Initiation au levain", 6500, 180, "Pétrissage, façonnage et cuisson. Vous repartez avec votre pain et un bocal de levain.");
await service(bakery, "svc-brioche", "Brioche du dimanche", 4800, 120, "");
console.log("Seeded: /business/maple-street-studio (photos, team, reviews) and /business/atelier-levain (France)");
