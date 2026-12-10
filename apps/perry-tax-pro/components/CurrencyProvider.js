"use client";
import { createContext, useContext } from "react";
import { formatMoney } from "@/lib/regions";

// The business's currency for its own screens (USD, or AED for a UAE business), set once
// by the portal layout from the profile (lib/regions.js currencyOf). Outside a provider
// everything stays in US dollars.
const CurrencyContext = createContext("USD");

export function CurrencyProvider({ currency, children }) {
  return <CurrencyContext.Provider value={currency || "USD"}>{children}</CurrencyContext.Provider>;
}

export const useCurrency = () => useContext(CurrencyContext);

// const money = useMoney(); money(4500) -> "$45.00" or "AED 45.00".
export function useMoney(options) {
  const currency = useContext(CurrencyContext);
  return (cents) => formatMoney(cents, currency, options);
}
