import Image from "next/image";

// The photo behind the service search (decorative). The veil over it is in platform.css.
export default function HeroPhoto() {
  return <div className="find-bg" aria-hidden="true"><Image src="/photos/shop.jpg" alt="" fill priority sizes="100vw" /></div>;
}