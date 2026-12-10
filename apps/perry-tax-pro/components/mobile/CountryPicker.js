"use client";
import { useRouter } from "next/navigation";

// The country Explore lists businesses from. The choice is remembered on this device
// (cookie ib_country, read by the server page), "ALL" shows every country.
export default function CountryPicker({ value, options, q = "" }) {
  const router = useRouter();
  const change = (e) => {
    const next = e.target.value;
    document.cookie = `ib_country=${next}; path=/; max-age=31536000; samesite=lax`;
    router.push(q ? `/m/client?q=${encodeURIComponent(q)}` : "/m/client");
    router.refresh();
  };
  return (
    <label className="m-country">
      <span>Businesses in</span>
      <select value={value} onChange={change} aria-label="Show businesses in">
        <option value="ALL">All countries</option>
        {options.map(([code, label]) => <option key={code} value={code}>{label}</option>)}
      </select>
    </label>
  );
}
