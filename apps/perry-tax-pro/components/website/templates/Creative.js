"use client";
import { useSite } from "../BusinessWebsite";
import { Book, ContactDetails, Details, duration, Footer, Header, HeroActions, Hours, Initials, MobileBar, NoServices, PersonCard, Photo, PhotoButton, Review, ReviewNote, Section, TodayHours, useMore } from "../parts";

// Creative: one bold color field, type as large as the screen allows, services as a deck of
// colored cards to slide through, and the work in its natural proportions.
function Hero() {
  const { view } = useSite();
  const photos = [...new Set([view.cover, ...view.photos.map((p) => p.url)])].filter(Boolean).slice(0, 2);
  return (
    <section className="bw-hero" id="bw-top">
      <div className="bw-wrap">
        <h1>{view.name}</h1>
        <div className="bw-hero-row">
          <div className="bw-hero-text">
            {view.tagline && <p className="bw-tagline">{view.tagline}</p>}
            <HeroActions book="Book me in" services="What we do" />
            <TodayHours />
          </div>
          <div className={`bw-collage n${photos.length}`}>{photos.length ? photos.map((src) => <Photo key={src} src={src} sizes="(max-width: 860px) 100vw, 580px" eager />) : <Initials name={view.name} />}</div>
        </div>
      </div>
    </section>
  );
}

function Services({ section }) {
  const { view } = useSite();
  return (
    <Section section={section}>
      {view.services.length === 0 && <NoServices />}
      {view.services.length > 0 && (
        <ul className="bw-deck" tabIndex={0} aria-label="Services, scroll sideways">
          {view.services.map((s) => (
            <li key={s.id}>
              {s.image && <Photo src={s.image} sizes="(max-width: 700px) 100vw, 390px" />}
              <h3>{s.name}</h3>
              {s.description && <p className="bw-clamp">{s.description}</p>}
              <p className="bw-price"><b>{s.price}</b><span>{duration(s.durationMinutes)}</span></p>
              <div className="bw-card-act"><Book serviceId={s.id} kind="ink" label={`Book ${s.name}`}>Book</Book><Details service={s}>Details</Details></div>
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}

function Gallery({ section }) {
  const { view } = useSite();
  const more = useMore(view.photos, 10);
  return (
    <Section section={section}>
      <ul className="bw-masonry">{view.photos.map((p, i) => <li key={p.id} hidden={more.hidden(i)}><PhotoButton photo={p} index={i}>{p.caption && <span className="bw-tag">{p.caption}</span>}</PhotoButton></li>)}</ul>
      {more.button("photos")}
    </Section>
  );
}

const About = ({ section }) => <Section section={section}><p className="bw-about bw-pre">{useSite().view.description}</p></Section>;

const Team = ({ section }) => <Section section={section}><ul className="bw-people">{useSite().view.team.map((p) => <li key={p.id}><PersonCard person={p} /></li>)}</ul></Section>;

const Reviews = ({ section }) => <Section section={section}><div className="bw-bubbles">{useSite().view.reviews.map((r) => <Review key={r.id} review={r} />)}</div><ReviewNote /></Section>;

const Contact = ({ section }) => <Section section={section}><div className="bw-contact-grid"><ContactDetails title="Come say hi" /><Hours title="We're open" /></div></Section>;

const PARTS = { services: Services, gallery: Gallery, about: About, team: Team, reviews: Reviews, contact: Contact };

export default function Creative() {
  return (
    <>
      <Header />
      <main id="bw-main">
        <Hero />
        {useSite().sections.map((s) => { const Part = PARTS[s.id]; return <Part key={s.id} section={s} />; })}
      </main>
      <Footer />
      <MobileBar />
    </>
  );
}