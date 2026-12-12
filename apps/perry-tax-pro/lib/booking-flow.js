// Pure helpers of the step-by-step booking window (components/website/BookingFlow.js):
// the month calendar, the parts of the day and the sample times of the Studio preview.
// A month is "YYYY-MM", a date "YYYY-MM-DD", as in the availability API.

export const monthOf = (date) => date.slice(0, 7);

export function shiftMonth(month, by) {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1 + by, 1)).toISOString().slice(0, 7);
}

export function daysInMonth(month) {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

// The cells of a calendar month, weeks starting on Monday like the opening hours of the
// site: null before the 1st, then every date.
export function monthCells(month) {
  const [y, m] = month.split("-").map(Number);
  const lead = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7;
  const dates = Array.from({ length: daysInMonth(month) }, (_, i) => `${month}-${String(i + 1).padStart(2, "0")}`);
  return [...Array(lead).fill(null), ...dates];
}

const PARTS = [["Morning", 0, 12], ["Afternoon", 12, 17], ["Evening", 17, 24]];

// A day's start times by part of the day, empty parts left out. `time` is the business's own
// wall-clock time ("HH:mm").
export function partsOfDay(slots) {
  return PARTS
    .map(([label, from, to]) => ({ label, slots: slots.filter((s) => { const h = Number(s.time.slice(0, 2)); return h >= from && h < to; }) }))
    .filter((p) => p.slots.length);
}

// What is paid now and what is left for the visit.
export function amounts(priceCents, depositCents, paying) {
  const now = paying ? Math.min(depositCents, priceCents) : 0;
  return { total: priceCents, now, later: priceCents - now };
}

// The Studio preview never reads the real calendar: weekdays after today get invented times.
export function sampleAvailability(month, today) {
  const days = monthCells(month).filter((d) => d && d > today).map((date) => {
    const weekday = new Date(`${date}T00:00:00Z`).getUTCDay();
    const times = weekday === 0 || weekday === 1 ? [] : ["09:00", "10:30", "13:00", "14:30", "17:30"];
    return { date, slots: times.map((time) => ({ time, start: `${date}T${time}:00.000Z` })) };
  });
  return { timeZone: "UTC", zoneLabel: "", depositCents: 0, depositRequired: false, days };
}
