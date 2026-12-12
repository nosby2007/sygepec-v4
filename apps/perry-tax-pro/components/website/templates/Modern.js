"use client";
import { useSite } from "../BusinessWebsite";
import { Book, ContactDetails, Details, duration, Footer, Header, HeroActions, Hours, Initials, MobileBar, NoServices, PersonCard, Phone, Photo, PhotoButton, Review, ReviewNote, Section, TodayHours, useMore } from "../parts";

// Modern: bright, photo-led. Split hero, a card for every service, a mosaic of work.
function Hero() {
  const { view } = useSite();
  const photo = view.cover || view.photos[0]?.url;
  return (
    <section className="bw-hero" id="bw-top">
      <div className="bw-wrap">
        <div className="bw-hero-text">
          {view.place && <p className="bw-place">{view.place}</p>}
          <h1>{view.name}</h1>
          {view.tagline && <p className="bw-tagline">{view.tagline}</p>}
          <HeroActions />
          <div className="bw-facts"><TodayHours /><Phone /></div>
        </div>
        <div className="bw-hero-media">{photo ? <Photo src={photo} sizes="(max-width: 860px) 100vw, 580px" eager /> : <Initials name={view.name} />}</div>
      </div>
    </section>
  );
}

function Services({ section }) {
  const { view } = useSite();
  const more = useMore(view.services, 9);
  return (
    <Section section={section}>
      {view.services.length === 0 && <NoServices />}
      <ul className="bw-cards">
        {view.services.map((s, i) => (
          <li key={s.id} className="bw-card" hidden={more.hidden(i)}>
            {s.image && <Photo src={s.image} sizes="(max-width: 700px) 100vw, 390px" />}
            <div className="bw-card-body">
              <h3>{s.name}</h3>
              {s.description && <p className="bw-clamp">{s.description}</p>}
              <p className="bw-price"><b>{s.price}</b><span>{duration(s.durationMinutes)}</span></p>
              <div className="bw-card-act"><Book serviceId={s.id} label={`Book ${s.name}`}>Book</Book><Details service={s} /></div>
            </div>
          </li>
        ))}
      </ul>
      {more.button("services")}
    </Section>
  );
}

function Gallery({ section }) {
  const { view } = useSite();
  const more = useMore(view.photos, 9);
  return (
    <Section section={section}>
      <ul className="bw-mosaic">{view.photos.map((p, i) => <li key={p.id} hidden={more.hidden(i)}><PhotoButton photo={p} index={i} sizes={i ? undefined : "(max-width: 700px) 100vw, 580px"} /></li>)}</ul>
      {more.button("photos")}
    </Section>
  );
}

const About = ({ section }) => <Section section={section}><p className="bw-about bw-pre">{useSite().view.description}</p></Section>;

const Team = ({ section }) => <Section section={section}><ul className="bw-people">{useSite().view.team.map((p) => <li key={p.id}><PersonCard person={p} /></li>)}</ul></Section>;

const Reviews = ({ section }) => <Section section={section}><div className="bw-reviews">{useSite().view.reviews.map((r) => <Review key={r.id} review={r} />)}</div><ReviewNote /></Section>;

const Contact = ({ section }) => <Section section={section}><div className="bw-contact-grid"><ContactDetails /><Hours /></div></Section>;

const PARTS = { services: Services, gallery: Gallery, about: About, team: Team, reviews: Reviews, contact: Contact };

export default function Modern() {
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