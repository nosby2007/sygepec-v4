import Link from "next/link";
import Icon from "@/components/Icon";
import { themeVars } from "@/lib/website-theme";
import { Initials, Photo } from "./parts";
import "./website.css";

// The pages around a booking (book, change, payment) carry the business's own name, colors
// and logo, like its website: the visitor never meets another brand before paying.
// plain: the content keeps the site's standard look (app/(site)/site.css, inside .pub)
// instead of the business's template.
export default function BusinessFrame({ view, config, plain = false, children }) {
  const theme = { className: `bw bw-${config.template} bw-frame`, "data-nav": "compact", "data-button": config.theme.button, style: themeVars(config) };
  const header = (
    <header className="bw-header">
      <div className="bw-wrap bw-header-in">
        <Link href={`/business/${view.slug}`} className="bw-brand">
          {view.logo ? <Photo src={view.logo} sizes="42px" eager className="bw-logo" /> : <Initials name={view.name} className="bw-logo" />}
          <span>{view.name}</span>
        </Link>
        {view.phone && <a className="bw-frame-call" href={view.phoneHref} aria-label={`Call ${view.name}`}><Icon name="phone" size={16} /> <span>{view.phone}</span></a>}
      </div>
    </header>
  );
  const footer = (
    <footer className="bw-footer">
      <div className="bw-wrap">
        <span>{view.name}{view.place && <> · {view.place}</>}</span>
        <span className="bw-frame-legal"><Link href="/privacy" prefetch={false}>Privacy</Link><Link href="/business" prefetch={false}>Powered by InnovaBook</Link></span>
      </div>
    </footer>
  );
  if (!plain) return <div {...theme}>{header}{children}{footer}</div>;
  return <><div {...theme}>{header}</div><div className="pub bw-frame-plain">{children}</div><div {...theme}>{footer}</div></>;
}