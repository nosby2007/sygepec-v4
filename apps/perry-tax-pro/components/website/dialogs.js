"use client";
import { useEffect, useRef, useState } from "react";
import Icon from "@/components/Icon";
import PublicBookingForm from "@/components/PublicBookingForm";
import { useSite } from "./BusinessWebsite";
import Dialog from "./Dialog";
import { Book, duration, Initials, MainAction, NavLinks, Photo } from "./parts";

export function ServiceDialog({ id }) {
  const { view, close, openPerson } = useSite();
  const s = view.services.find((x) => x.id === id);
  if (!s) return null;
  const team = view.team.filter((p) => !p.serviceIds.length || p.serviceIds.includes(s.id));
  return (
    <Dialog label={s.name} onClose={close}>
      {s.image && <Photo src={s.image} alt="" eager className="bw-dialog-media" />}
      <h2>{s.name}</h2>
      <p className="bw-dialog-meta"><b>{s.price}</b><span><Icon name="clock" size={15} /> {duration(s.durationMinutes)}</span></p>
      {s.description && <p className="bw-pre">{s.description}</p>}
      {team.length > 0 && (
        <div className="bw-chips">
          <span className="bw-note">With</span>
          {team.map((p) => <button key={p.id} type="button" className="bw-chip" onClick={() => openPerson(p.id)}>{p.name}</button>)}
        </div>
      )}
      <div className="bw-dialog-foot">{view.bookable ? <Book serviceId={s.id}>Book this service</Book> : <MainAction />}</div>
    </Dialog>
  );
}

export function PersonDialog({ id }) {
  const { view, close, openService } = useSite();
  const p = view.team.find((x) => x.id === id);
  if (!p) return null;
  const services = view.services.filter((s) => !p.serviceIds.length || p.serviceIds.includes(s.id));
  return (
    <Dialog label={p.name} onClose={close}>
      <div className="bw-dialog-person"><Initials name={p.name} /><div><h2>{p.name}</h2>{p.title && <p>{p.title}</p>}</div></div>
      {p.bio && <p className="bw-pre">{p.bio}</p>}
      {services.length > 0 && (
        <>
          <h3>Services</h3>
          <ul className="bw-dialog-list">
            {services.map((s) => <li key={s.id}><button type="button" onClick={() => openService(s.id)}><span>{s.name}</span><span>{s.price}</span></button></li>)}
          </ul>
          <div className="bw-dialog-foot"><Book serviceId={services[0].id} staffId={p.id}>Book with {p.name.split(" ")[0]}</Book></div>
        </>
      )}
    </Dialog>
  );
}

const SWIPE = 40;

export function GalleryDialog({ index }) {
  const { view, close } = useSite();
  const { photos } = view;
  const [at, setAt] = useState(index);
  const touch = useRef(null);
  const many = photos.length > 1;
  const move = (step) => setAt((i) => (i + step + photos.length) % photos.length);
  const photo = photos[at];

  // The next and previous photos are fetched early, so moving is instant.
  useEffect(() => {
    if (!many) return;
    for (const step of [1, -1]) new Image().src = photos[(at + step + photos.length) % photos.length].url;
  }, [at, many, photos]);

  if (!photo) return null;
  return (
    <Dialog
      label="Photos" kind="gallery" full onClose={close}
      onKeyDown={(e) => {
        if (many && e.key === "ArrowRight") move(1);
        if (many && e.key === "ArrowLeft") move(-1);
      }}
    >
      <div
        className="bw-viewer"
        onTouchStart={(e) => { touch.current = e.touches.length === 1 ? [e.touches[0].clientX, e.touches[0].clientY] : null; }}
        onTouchEnd={(e) => {
          if (!touch.current || !many) return;
          const dx = e.changedTouches[0].clientX - touch.current[0];
          const dy = e.changedTouches[0].clientY - touch.current[1];
          if (Math.abs(dx) > SWIPE && Math.abs(dx) > Math.abs(dy)) move(dx < 0 ? 1 : -1);
        }}
      >
        <Photo key={photo.id} src={photo.url} alt={photo.caption || `Work by ${view.name}`} eager />
        <div className="bw-viewer-bar">
          {many && <button type="button" onClick={() => move(-1)} aria-label="Previous photo"><Icon name="back" size={20} /></button>}
          <p aria-live="polite">{photo.caption && <span>{photo.caption}</span>}<span>{at + 1} / {photos.length}</span></p>
          {many && <button type="button" onClick={() => move(1)} aria-label="Next photo"><Icon name="arrow" size={20} /></button>}
        </div>
      </div>
    </Dialog>
  );
}

export function MenuDialog() {
  const { view, close } = useSite();
  const go = (id) => close(() => document.getElementById(id)?.scrollIntoView({ block: "start" }));
  return (
    <Dialog label="Menu" kind="menu" onClose={close}>
      <nav className="bw-menu-list" aria-label="Sections"><NavLinks onGo={go} /></nav>
      {view.phone && <a className="bw-btn bw-btn-ghost" href={view.phoneHref}><Icon name="phone" size={16} /> {view.phone}</a>}
    </Dialog>
  );
}

// The same booking form, availability and booking API as the booking page. In the Studio's
// preview nothing is loaded or booked.
export function BookingDialog({ serviceId, staffId }) {
  const { view, close, preview } = useSite();
  const staff = view.team.find((p) => p.id === staffId);
  const first = view.services.find((s) => s.id === serviceId) || view.services.find((s) => !staff?.serviceIds.length || staff.serviceIds.includes(s.id)) || view.services[0];
  return (
    <Dialog label={`Book with ${view.name}`} kind="booking" full guard onClose={close}>
      <h2>Book with {view.name}</h2>
      <p>{view.autoConfirm ? "Bookings are confirmed right away." : "Your request goes to the business, who will confirm it."}</p>
      {preview ? (
        <div className="bw-preview-note">
          <b>{first.name} · {first.price} · {duration(first.durationMinutes)}</b>
          <p>Visitors pick a service, a person and a time here, from your real calendar. The preview does not book anything.</p>
        </div>
      ) : (
        <div className="bw-booking">
          <PublicBookingForm
            slug={view.slug}
            business={{ name: view.name, autoConfirm: view.autoConfirm, phone: view.phone, currency: view.currency }}
            services={view.services}
            staff={view.team}
            preselect={first.id}
            preselectStaff={staff?.id}
          />
          <p className="bw-note"><a href={`${view.bookHref}?service=${encodeURIComponent(first.id)}`}>Open the booking page instead</a></p>
        </div>
      )}
    </Dialog>
  );
}
