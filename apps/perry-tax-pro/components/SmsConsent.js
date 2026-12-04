// The opt-in box shown wherever a phone number is collected for texts. Never pre-checked:
// US carriers (A2P 10DLC) require an active choice, the sender's name, what is sent, and
// the STOP/HELP and rates disclosure next to the box. Recorded by lib/sms-consent.js.
export const SMS_DISCLOSURE = "Msg & data rates may apply. Message frequency varies. Reply STOP to opt out, HELP for help. Consent is not a condition of purchase.";

export default function SmsConsent({ id, checked, onChange, sender = "InnovaCare Tax", what = "texts about my appointments and my tax return", mobile = false, disabled = false }) {
  return (
    <label htmlFor={id} className={mobile ? "m-check" : "small"} style={{ display: "flex", gap: 8, alignItems: "flex-start", lineHeight: 1.4 }}>
      <input id={id} type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} disabled={disabled} style={{ marginTop: 3, flexShrink: 0 }} />
      <span>
        Yes, send me {what} from <b>{sender}</b>.{" "}
        <span style={{ opacity: 0.75 }}>{SMS_DISCLOSURE} See our <a href="/privacy#sms" target="_blank" rel="noopener noreferrer">Privacy Policy</a> and <a href="/terms#sms" target="_blank" rel="noopener noreferrer">SMS Terms</a>.</span>
      </span>
    </label>
  );
}
