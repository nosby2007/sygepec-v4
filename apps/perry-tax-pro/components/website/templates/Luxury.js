"use client";
import { useSite } from "../BusinessWebsite";
import { Book, ContactDetails, Details, duration, Footer, Header, HeroActions, Hours, Logo, MobileBar, NoServices, PersonCard, Photo, PhotoButton, Review, ReviewNote, Section, useMore } from "../parts";

// Luxury: dark and quiet. Full-width cover with centered type, services set like a printed
// menu, tall portraits, one review at a time.
function Hero() {
  const { view } = useSite();
  const photo = view.cover || view.photos[0]?.url;
  return (
    <section className={`bw-hero${photo ? "" : " bw-hero-plain"}`} id="bw-top">
      {photo && <Photo src={photo} eager className="bw-hero-bg" />}
      <div className="bw-wrap">
        <Logo />
        <h1>{view.name}</h1>
        <i className="bw-rule" aria-hidden="true" />
        {view.tagline && <p className="bw-tagline">{view.tagline}</p>}
        <HeroActions book="Reserve" services="View the menu" />
        {view.place && <p className="bw-place">{view.place}</p>}
      </div>
    </section>
  );
}

function Services({ section }) {
  const { view } = useSite();
  const more = useMore(view.services, 14);
  return (
    <Section section={section}>
      {view.services.length === 0 && <NoServices />}
      <ul className="bw-pricelist">
        {view.services.map((s, i) => (
          <li key={s.id} hidden={more.hidden(i)}>
            <div className="bw-pricelist-line"><h3>{s.name}</h3><i aria-hidden="true" /><b>{s.price}</b></div>
            <p>{duration(s.durationMinutes)}{s.description && <span className="bw-clamp"> {s.description}</span>}</p>
            <div className="bw-pricelist-act"><Details service={s} />{view.bookable && <Book serviceId={s.id} kind="text" label={`Reserve ${s.name}`}>Reserve</Book>}</div>
          </li>
        ))}
      </ul>
      {more.button("services")}
    </Section>
  );
}

function Gallery({ section }) {
  const { view } = useSite();
  const more = useMore(view.photos, 6);
  return (
    <Section section={section}>
      <ul className="bw-portraits">{view.photos.map((p, i) => <li key={p.id} hidden={more.hidden(i)}><PhotoButton photo={p} index={i} /></li>)}</ul>
      {more.button("photos")}
    </Section>
  );
}

const About = ({ section }) => <Section section={section} className="bw-split"><p className="bw-about bw-pre">{useSite().view.description}</p></Section>;

const Team = ({ section }) => <Section section={section}><ul className="bw-people">{useSite().view.team.map((p) => <li key={p.id}><PersonCard person={p} avatar={false} /></li>)}</ul></Section>;

const Reviews = ({ section }) => (
  <Section section={section}>
    <div className="bw-strip" tabIndex={0} role="group" aria-label="Reviews, scroll sideways">{useSite().view.reviews.map((r) => <Review key={r.id} review={r} />)}</div>
    <ReviewNote />
  </Section>
);

const Contact = ({ section }) => <Section section={section}><div className="bw-contact-grid"><ContactDetails title="Find us" /><Hours title="Hours" /></div></Section>;

const PARTS = { services: Services, gallery: Gallery, about: About, team: Team, reviews: Reviews, contact: Contact };

export default function Luxury() {
  return (
    <>
      <Header brand={false} />
      <main id="bw-main">
        <Hero />
        {useSite().sections.map((s) => { const Part = PARTS[s.id]; return <Part key={s.id} section={s} />; })}
      </main>
      <Footer />
      <MobileBar />
    </>
  );
}