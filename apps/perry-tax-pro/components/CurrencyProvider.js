"use client";
import { createContext, useContext } from "react";
import { formatMoney } from "@/lib/regions";

// The business's currency and country for its own screens (USD/US by default), set once
// by the portal layout from the profile (lib/regions.js currencyOf, countryOf). Outside a
// provider everything stays in US dollars.
const CurrencyContext = createContext({ currency: "USD", country: "US" });

export function CurrencyProvider({ currency, country, children }) {
  return <CurrencyContext.Provider value={{ currency: currency || "USD", country: country || "US" }}>{children}</CurrencyContext.Provider>;
}

export const useCurrency = () => useContext(CurrencyContext).currency;
export const useCountry = () => useContext(CurrencyContext).country;

// const money = useMoney(); money(4500) -> "$45.00", "€45.00", "AED 45.00"…
export function useMoney(options) {
  const { currency } = useContext(CurrencyContext);
  return (cents) => formatMoney(cents, currency, options);
}
