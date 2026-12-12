"use client";
import { useEffect, useRef, useState } from "react";
import { fetchAvailability, postBooking } from "@/components/booking-client";
import Icon from "@/components/Icon";
import SmsConsent from "@/components/SmsConsent";
import { amounts, daysInMonth, monthCells, monthOf, partsOfDay, sampleAvailability, shiftMonth } from "@/lib/booking-flow";
import { money, siteUrl } from "@/lib/business-display";
import { formatInZone } from "@/lib/timezone";
import { duration, Photo } from "./parts";

const STEPS = [
  { id: "service", name: "Service", title: "What would you like?" },
  { id: "time", name: "Day and time", title: "When suits you?" },
  { id: "details", name: "Your details", title: "Who is coming?" },
  { id: "review", name: "Review", title: "Everything right?" },
];
const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const MONTHS_AHEAD = 6;

// Booking in four steps, with the price and the choices always in view. Same availability
// and booking API as the booking page. In the Studio preview (preview) the times are samples
// and nothing is sent.
export default function BookingFlow({ view, startService = "", startStaff = "", preview = false }) {
  const [step, setStep] = useState(startService ? 1 : 0);
  const [serviceId, setServiceId] = useState(startService);
  const [staffId, setStaffId] = useState(startStaff);
  const [slot, setSlot] = useState(null);
  const [calendar, setCalendar] = useState(null);
  const [f, setF] = useState({ name: "", email: "", phone: "", notes: "", company: "", smsConsent: false });
  const [startedAt] = useState(() => Date.now());
  const [payNow, setPayNow] = useState(true);
  const [state, setState] = useState({});
  const [reload, setReload] = useState(0);
  const heading = useRef(null);
  const moved = useRef(false);

  const service = view.services.find((s) => s.id === serviceId);
  const team = view.team.filter((p) => !p.serviceIds.length || p.serviceIds.includes(serviceId));
  const person = team.find((p) => p.id === staffId);
  const deposit = calendar?.depositCents || 0;
  const optional = deposit > 0 && !calendar.depositRequired;
  const paying = deposit > 0 && (!optional || payNow);
  const due = service ? amounts(service.priceCents, deposit, paying) : null;
  const price = (cents) => money(cents, view.currency);
  const clock = (iso) => formatInZone(iso, calendar.timeZone, { hour: "numeric", minute: "2-digit", hourCycle: view.hour12 ? "h12" : "h23" });
  const endOf = (s) => new Date(Date.parse(s.start) + service.durationMinutes * 60_000).toISOString();
  const when = slot && `${formatInZone(slot.start, calendar.timeZone, { weekday: "long", month: "long", day: "numeric" })}, ${clock(slot.start)} to ${clock(endOf(slot))}`;

  // Each step starts at its title, for screen readers and for the scroll position.
  useEffect(() => {
    if (moved.current) heading.current?.focus();
  }, [step, state.done]);

  const go = (to) => { moved.current = true; setState({}); setStep(to); };
  const ready = [Boolean(service), Boolean(service && slot), Boolean(service && slot && f.name.trim() && f.email.trim())];
  const reachable = (i) => ready.slice(0, i).every(Boolean);

  const chooseService = (id) => {
    if (id !== serviceId) {
      // Someone who does not offer the new service cannot stay selected.
      const current = view.team.find((p) => p.id === staffId);
      if (current?.serviceIds.length && !current.serviceIds.includes(id)) setStaffId("");
      setServiceId(id);
      setSlot(null);
      setCalendar(null);
    }
    go(1);
  };
  const choosePerson = (id) => { setStaffId(id); setSlot(null); setCalendar(null); };

  const submit = async (e) => {
    e.preventDefault();
    if (step < 3) return ready[step] ? go(step + 1) : setState({ error: step === 1 ? "Pick a time to continue." : "Please fill in your name and email." });
    if (preview || state.busy) return undefined;
    setState({ busy: true });
    const { ok, status, body } = await postBooking(view.slug, { ...f, serviceId, staffId: staffId || null, start: slot.start, startedAt, payDeposit: paying });
    if (ok && body.depositUrl) return void window.location.assign(body.depositUrl);
    moved.current = true;
    if (ok) return setState({ done: body });
    // Someone else just took the time: back to the calendar, with fresh times.
    if (status === 409) { setSlot(null); setReload((n) => n + 1); setStep(1); }
    return setState({ error: body.error || "The booking could not be saved. Please try again." });
  };

  if (state.done) return <Done done={state.done} view={view} service={service} headingRef={heading} />;

  const summary = service && (
    <>
      <div className="bw-flow-pick">
        <b>{service.name}</b>
        <span>{duration(service.durationMinutes)}{person ? ` with ${person.name}` : ""}</span>
      </div>
      <dl>
        <div><dt>When</dt><dd>{when || "Not chosen yet"}</dd></div>
        {view.address && <div><dt>Where</dt><dd>{view.address}</dd></div>}
      </dl>
      <dl className="bw-flow-total">
        {due.now > 0 && <div><dt>Deposit, paid now</dt><dd>{price(due.now)}</dd></div>}
        {due.now > 0 && <div><dt>Left for the visit</dt><dd>{price(due.later)}</dd></div>}
        <div className="bw-flow-sum"><dt>Total</dt><dd>{price(due.total)}</dd></div>
      </dl>
    </>
  );

  return (
    <div className="bw-flow">
      <div className="bw-flow-rail">
        <p className="bw-flow-name">{view.name}</p>
        <ol>
          {STEPS.map((s, i) => (
            <li key={s.id} data-state={i === step ? "now" : i < step ? "done" : "next"} aria-current={i === step ? "step" : undefined}>
              <button type="button" disabled={i === step || !reachable(i)} onClick={() => go(i)}>
                <span className="bw-flow-num">{i < step ? <Icon name="check" size={15} /> : i + 1}</span>
                <span className="bw-flow-label">{s.name}</span>
              </button>
            </li>
          ))}
        </ol>
        {view.phone && <p className="bw-flow-help">Rather talk to us?<a href={view.phoneHref}>{view.phone}</a></p>}
      </div>

      <form className="bw-flow-main" onSubmit={submit}>
        <div className="bw-flow-scroll" key={step}>
          <p className="bw-flow-count">Step {step + 1} of {STEPS.length}</p>
          <h2 ref={heading} tabIndex={-1}>{STEPS[step].title}</h2>
          {preview && <p className="bw-flow-sample">Preview with sample times. Nothing is booked.</p>}

          {step === 0 && (
            <ul className="bw-flow-services">
              {view.services.map((s) => (
                <li key={s.id}>
                  <button type="button" aria-pressed={s.id === serviceId} onClick={() => chooseService(s.id)}>
                    {s.image && <Photo src={s.image} sizes="68px" alt="" />}
                    <span className="bw-flow-service">
                      <b>{s.name}</b>
                      {s.description && <span className="bw-clamp">{s.description}</span>}
                      <small><Icon name="clock" size={14} /> {duration(s.durationMinutes)}</small>
                    </span>
                    <strong>{s.price}</strong>
                  </button>
                </li>
              ))}
            </ul>
          )}

          {step === 1 && (
            <>
              {team.length > 0 && (
                <fieldset className="bw-flow-people">
                  <legend>With</legend>
                  <button type="button" aria-pressed={!staffId} onClick={() => choosePerson("")}>Anyone</button>
                  {team.map((p) => <button key={p.id} type="button" aria-pressed={p.id === staffId} onClick={() => choosePerson(p.id)}>{p.name}</button>)}
                </fieldset>
              )}
              <Calendar
                key={`${serviceId}-${staffId}-${reload}`} slug={view.slug} serviceId={serviceId} staffId={staffId} preview={preview}
                value={slot} clock={calendar && clock} endOf={endOf} onLoaded={setCalendar}
                onChange={(next) => { setSlot(next); setState({}); }}
              />
            </>
          )}

          {step === 2 && (
            <div className="bw-flow-fields">
              <label><span>Full name</span><input required maxLength={100} autoComplete="name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></label>
              <label><span>Email</span><input type="email" required maxLength={254} autoComplete="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></label>
              <label><span>Phone <i>optional</i></span><input type="tel" maxLength={30} autoComplete="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></label>
              <label><span>Note for {view.name} <i>optional</i></span><textarea rows={3} maxLength={500} value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} /></label>
              {/* Bot trap. No "company"-like id or label: browser autofill filled it for real people. */}
              <div className="hp-field" aria-hidden="true"><label htmlFor="bf-hpx">Leave this empty</label><input id="bf-hpx" name="hpx" tabIndex={-1} autoComplete="off" data-lpignore="true" data-1p-ignore value={f.company} onChange={(e) => setF({ ...f, company: e.target.value })} /></div>
              {f.phone.trim() && <SmsConsent id="bf-sms" checked={f.smsConsent} onChange={(v) => setF({ ...f, smsConsent: v })} sender={view.name} what="texts about this booking (confirmation, changes and reminders)" />}
              <p className="bw-note">Your details go to {view.name} to manage this booking. They are not used for marketing.</p>
            </div>
          )}

          {step === 3 && (
            <>
              <dl className="bw-flow-review">
                <Line label="Service" onEdit={() => go(0)}><b>{service.name}</b><span>{service.price}, {duration(service.durationMinutes)}</span></Line>
                <Line label="Time" onEdit={() => go(1)}><b>{when} {calendar.zoneLabel}</b><span>With {person ? person.name : "anyone available"}</span></Line>
                <Line label="Contact" onEdit={() => go(2)}><b>{f.name}</b><span>{[f.email, f.phone].filter(Boolean).join(", ")}</span>{f.notes && <span className="bw-pre">{f.notes}</span>}</Line>
              </dl>
              {optional && (
                <fieldset className="bw-flow-pay">
                  <legend>Payment</legend>
                  <button type="button" aria-pressed={payNow} onClick={() => setPayNow(true)}><b>Pay {price(deposit)} now</b><span>Your time is guaranteed</span></button>
                  <button type="button" aria-pressed={!payNow} onClick={() => setPayNow(false)}><b>Pay at the visit</b><span>Nothing to pay today</span></button>
                </fieldset>
              )}
              <p className="bw-note">
                {paying
                  ? `${optional ? "" : `${view.name} asks for a deposit to hold your time. `}You pay ${price(deposit)} next, on a secure page. It counts toward the price.`
                  : view.autoConfirm ? "Your booking is confirmed right away." : `${view.name} will confirm your request.`}
              </p>
            </>
          )}
        </div>

        {state.error && <p className="bw-flow-error" role="alert"><Icon name="alert" size={16} /> {state.error}</p>}
        <div className="bw-flow-foot">
          {service && <p className="bw-flow-mini"><span>{service.name}{slot ? `, ${formatInZone(slot.start, calendar.timeZone, { month: "short", day: "numeric" })}, ${clock(slot.start)}` : ""}</span><b>{price(due.total)}</b></p>}
          <div>
            {step > 0 && <button type="button" className="bw-btn bw-btn-ghost" onClick={() => go(step - 1)}><Icon name="back" size={16} /> Back</button>}
            {(step > 0 || service) && (
              <button id="bf-next" className="bw-btn bw-btn-primary" disabled={state.busy || (step === 1 && !slot) || (step === 3 && preview)}>
                {step < 3 ? <>Continue <Icon name="arrow" size={16} /></> : state.busy ? "Booking…" : paying ? `Book and pay ${price(deposit)}` : view.autoConfirm ? "Confirm booking" : "Send request"}
              </button>
            )}
          </div>
        </div>
      </form>

      <aside className="bw-flow-summary" aria-label="Your booking">
        <h3>Your booking</h3>
        {summary || <p className="bw-note">Choose a service to see its price here.</p>}
      </aside>
    </div>
  );
}

function Line({ label, onEdit, children }) {
  return <div><dt>{label}</dt><dd>{children}</dd><button type="button" className="bw-btn-text" onClick={onEdit} aria-label={`Change ${label.toLowerCase()}`}>Change</button></div>;
}

// One month at a time, read from the business's calendar when it is shown.
function Calendar({ slug, serviceId, staffId, preview, value, clock, endOf, onLoaded, onChange }) {
  const [today] = useState(() => new Date().toLocaleDateString("en-CA")); // YYYY-MM-DD, where the visitor is
  const [localZone] = useState(() => Intl.DateTimeFormat().resolvedOptions().timeZone);
  const first = monthOf(today);
  const last = shiftMonth(first, MONTHS_AHEAD);
  const [month, setMonth] = useState(value ? monthOf(value.date) : first);
  const [data, setData] = useState({});
  const [picked, setPicked] = useState(value?.date || null);
  const times = useRef(null);
  const loaded = data[month];

  useEffect(() => {
    if (loaded) return undefined;
    let cancelled = false;
    const read = preview ? Promise.resolve(sampleAvailability(month, today)) : fetchAvailability(slug, { service: serviceId, staff: staffId, from: `${month}-01`, days: daysInMonth(month) });
    read
      .then((body) => {
        if (cancelled) return;
        // The API starts at today, so it can run into the next month.
        const days = body.days.filter((d) => monthOf(d.date) === month && d.slots.length);
        onLoaded(body);
        setData((all) => ({ ...all, [month]: { ...body, days: Object.fromEntries(days.map((d) => [d.date, d.slots])) } }));
        // At the end of a month, open on the next one rather than on an empty page.
        if (!days.length && month === first) setMonth(shiftMonth(month, 1));
      })
      .catch((error) => { if (!cancelled) setData((all) => ({ ...all, [month]: { error: error.message, days: {} } })); });
    return () => { cancelled = true; };
  }, [loaded, month, first, today, slug, serviceId, staffId, preview, onLoaded]);

  const label = (date, options) => formatInZone(`${date}T12:00:00Z`, "UTC", options);
  const slots = (picked && monthOf(picked) === month && loaded?.days[picked]) || null;
  const zone = loaded?.timeZone;
  const elsewhere = !preview && zone && localZone && localZone !== zone;

  return (
    <div className="bw-cal">
      <div className="bw-cal-head">
        <b aria-live="polite">{label(`${month}-01`, { month: "long", year: "numeric" })}</b>
        <button type="button" disabled={month <= first} onClick={() => setMonth(shiftMonth(month, -1))} aria-label="Previous month"><Icon name="back" size={18} /></button>
        <button type="button" disabled={month >= last} onClick={() => setMonth(shiftMonth(month, 1))} aria-label="Next month"><Icon name="arrow" size={18} /></button>
      </div>
      <div className="bw-cal-grid" aria-busy={!loaded}>
        {WEEKDAYS.map((d) => <span key={d} className="bw-cal-week" aria-hidden="true">{d}</span>)}
        {monthCells(month).map((date, i) => {
          if (!date) return <span key={`lead-${i}`} />;
          const open = loaded?.days[date]?.length || 0;
          return (
            <button
              key={date} type="button" disabled={!open} aria-pressed={date === picked} data-today={date === today || undefined}
              aria-label={`${label(date, { weekday: "long", month: "long", day: "numeric" })}, ${open ? `${open} open times` : "no open times"}`}
              onClick={() => {
                setPicked(date);
                onChange(null);
                requestAnimationFrame(() => times.current?.scrollIntoView({ block: "nearest", behavior: "smooth" }));
              }}
            >{Number(date.slice(8))}</button>
          );
        })}
      </div>
      <div ref={times} className="bw-cal-times" aria-live="polite">
        {!loaded && <p className="bw-note">Looking for open times…</p>}
        {loaded?.error && <p className="bw-flow-error"><Icon name="alert" size={16} /> {loaded.error}</p>}
        {loaded && !loaded.error && !Object.keys(loaded.days).length && <p className="bw-note">No open times this month. Try the next one.</p>}
        {loaded && !slots && Object.keys(loaded.days).length > 0 && <p className="bw-note">Days with a mark have open times.</p>}
        {slots && clock && (
          <>
            <p className="bw-cal-day"><b>{label(picked, { weekday: "long", month: "long", day: "numeric" })}</b>{loaded.zoneLabel && <span>Times in {loaded.zoneLabel}</span>}</p>
            {partsOfDay(slots).map((part) => (
              <fieldset key={part.label}>
                <legend>{part.label}</legend>
                {part.slots.map((s) => (
                  <button key={s.start} type="button" aria-pressed={value?.start === s.start} onClick={() => onChange({ ...s, date: picked })}>
                    <b>{clock(s.start)}</b><span>until {clock(endOf(s))}</span>
                  </button>
                ))}
              </fieldset>
            ))}
            {elsewhere && value && <p className="bw-note">That is {formatInZone(value.start, localZone, { weekday: "short", hour: "numeric", minute: "2-digit", timeZoneName: "short" })} where you are.</p>}
          </>
        )}
      </div>
    </div>
  );
}

function Done({ done, view, service, headingRef }) {
  const [copied, setCopied] = useState(false);
  const link = siteUrl(done.manageUrl);
  const confirmed = done.status === "CONFIRMED";
  return (
    <div className="bw-flow-done">
      <span className="bw-flow-ok"><Icon name="check" size={30} /></span>
      <h2 ref={headingRef} tabIndex={-1}>{confirmed ? "You're booked" : "Request sent"}</h2>
      <p>{service?.name} with {view.name}<br /><b>{done.when}</b></p>
      {!confirmed && <p>{view.name} will confirm it.</p>}
      <div className="bw-flow-link">
        <b>Your booking link</b>
        <p>Use it to check, change or cancel this booking.{done.emailed ? " We also sent it to your email." : " Keep it somewhere safe."} It is personal, so please don&apos;t share it.</p>
        <code>{link.replace(/^https?:\/\//, "")}</code>
      </div>
      <div className="bw-actions">
        <a className="bw-btn bw-btn-primary" href={done.manageUrl}>Open my booking</a>
        <button type="button" className="bw-btn bw-btn-ghost" onClick={() => navigator.clipboard.writeText(link).then(() => setCopied(true), () => {})}>{copied ? "Copied" : "Copy the link"}</button>
      </div>
    </div>
  );
}
