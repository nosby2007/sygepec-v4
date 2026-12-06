"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Icon from "@/components/Icon";
import { api, tap } from "@/components/mobile/native";

// Starts the business tax return: sends the year's books to an InnovaCare preparer, who
// opens the return and contacts the owner (POST /api/business/year-end).
export default function StartReturn({ year }) {
  const router = useRouter();
  const [state, setState] = useState({});
  const start = async () => {
    tap();
    setState({ busy: true });
    try {
      await api("/api/business/year-end", { body: { year } });
      router.refresh();
    } catch (error) {
      setState({ error: error.message });
    }
  };
  return (
    <div className="m-card">
      <div className="m-card-row">
        <span className="m-orb blue"><Icon name="send" size={26} /></span>
        <div style={{ flex: 1 }}>
          <h3>File your {year} business taxes</h3>
          <p>We send your {year} books to an InnovaCare preparer. They check them, pick the right form (Schedule C, 1065, 1120-S…) and prepare the return. Business returns start at $250.</p>
        </div>
      </div>
      {state.error && <div className="m-alert m-gap">{state.error}</div>}
      <button className="m-btn teal m-gap" onClick={start} disabled={state.busy}>{state.busy ? "Sending…" : `Start my ${year} tax return`}</button>
    </div>
  );
}
