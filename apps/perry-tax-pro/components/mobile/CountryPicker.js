"use client";

// The country Explore lists businesses from; "ALL" shows every country. ExploreList
// remembers the choice on this device.
export default function CountryPicker({ value, options, onChange }) {
  return (
    <label className="m-country">
      <span>Businesses in</span>
      <select value={value} onChange={(e) => onChange(e.target.value)} aria-label="Show businesses in">
        <option value="ALL">All countries</option>
        {options.map(([code, label]) => <option key={code} value={code}>{label}</option>)}
      </select>
    </label>
  );
}
