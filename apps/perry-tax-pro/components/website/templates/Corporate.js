"use client";
import { useSite } from "../BusinessWebsite";
import { Address, Book, ContactDetails, Details, duration, Footer, Header, HeroActions, Hours, MobileBar, NoServices, PersonCard, Phone, Photo, PhotoButton, Review, ReviewNote, Section, TodayHours, useMore } from "../parts";

// Corporate: information first. Contact bar on top, an information panel in the hero, services
// in a table, a captioned grid of work, a staff directory.
function Hero() {
  const { view } = useSite();
  return (
    <section className="bw-hero" id="bw-top">
      <div className="bw-wrap">
        <div className="bw-hero-text">
          <h1>{view.name}</h1>
          {view.tagline && <p className="bw-tagline">{view.tagline}</p>}
          <HeroActions book="Book an appointment" services="Services and prices" />
        </div>
        {(view.hours || view.phone || view.address) && (
          <aside className="bw-panel" aria-label="At a glance">
            <h2>At a glance</h2>
            <TodayHours /><Phone /><Address />
          </aside>
        )}
      </div>
      {view.cover && <div className="bw-wrap bw-hero-cover"><Photo src={view.cover} eager /></div>}
    </section>
  );
}

function Services({ section }) {
  const { view } = useSite();
  const more = useMore(view.services, 12);
  return (
    <Section section={section}>
      {view.services.length === 0 ? <NoServices /> : (
        <table className="bw-table">
          <thead><tr><th scope="col">Service</th><th scope="col">Duration</th><th scope="col">Price</th><th scope="col"><span className="bw-sr">Actions</span></th></tr></thead>
          <tbody>
            {view.services.map((s, i) => (
              <tr key={s.id} hidden={more.hidden(i)}>
                <th scope="row">{s.name}{s.description && <span className="bw-clamp">{s.description}</span>}</th>
                <td>{duration(s.durationMinutes)}</td>
                <td><b>{s.price}</b></td>
                <td><div className="bw-table-act"><Details service={s} /><Book serviceId={s.id} label={`Book ${s.name}`}>Book</Book></div></td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {more.button("services")}
    </Section>
  );
}

function Gallery({ section }) {
  const { view } = useSite();
  const more = useMore(view.photos, 8);
  return (
    <Section section={section}>
      <ul className="bw-grid4">{view.photos.map((p, i) => <li key={p.id} hidden={more.hidden(i)}><PhotoButton photo={p} index={i} />{p.caption && <span className="bw-caption">{p.caption}</span>}</li>)}</ul>
      {more.button("photos")}
    </Section>
  );
}

const About = ({ section }) => <Section section={section} className="bw-split"><p className="bw-about bw-pre">{useSite().view.description}</p></Section>;

const Team = ({ section }) => <Section section={section}><ul className="bw-people">{useSite().view.team.map((p) => <li key={p.id}><PersonCard person={p} /></li>)}</ul></Section>;

const Reviews = ({ section }) => <Section section={section}><div className="bw-reviews">{useSite().view.reviews.map((r) => <Review key={r.id} review={r} />)}</div><ReviewNote /></Section>;

const Contact = ({ section }) => <Section section={section}><div className="bw-contact-grid"><Hours /><ContactDetails title="Contact" /></div></Section>;

const PARTS = { services: Services, gallery: Gallery, about: About, team: Team, reviews: Reviews, contact: Contact };

export default function Corporate() {
  const { view, sections } = useSite();
  return (
    <>
      {(view.phone || view.address) && <div className="bw-topbar"><div className="bw-wrap"><Phone /><Address /></div></div>}
      <Header />
      <main id="bw-main">
        <Hero />
        {sections.map((s) => { const Part = PARTS[s.id]; return <Part key={s.id} section={s} />; })}
      </main>
      <Footer />
      <MobileBar />
    </>
  );
}