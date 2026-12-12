// The two calls of online booking, shared by the booking page (PublicBookingForm) and the
// booking window of business websites (website/BookingFlow).

// query: { service, staff?, from?, days }
export async function fetchAvailability(slug, query) {
  const q = new URLSearchParams(Object.entries(query).filter(([, v]) => v));
  const res = await fetch(`/api/public/business/${slug}/availability?${q}`, { cache: "no-store" });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error || "Availability is temporarily unavailable.");
  return body;
}

// → { ok, status, body }. body.depositUrl: the time is held while the guest pays there.
export async function postBooking(slug, booking) {
  try {
    const res = await fetch(`/api/public/business/${slug}/bookings`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(booking),
    });
    return { ok: res.ok, status: res.status, body: await res.json().catch(() => ({})) };
  } catch {
    return { ok: false, status: 0, body: { error: "You seem to be offline. Please try again." } };
  }
}
