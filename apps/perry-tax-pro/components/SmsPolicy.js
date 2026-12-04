import Link from "next/link";

// Fixed text-message sections under the CMS privacy and terms pages (#sms). They live in code,
// not in the CMS, so the wording US carriers check for A2P 10DLC can't be edited away.
const box = { maxWidth: 820, margin: "36px auto 0", paddingTop: 24, borderTop: "1px solid var(--line, #e3e8ef)" };

export function SmsPrivacySection() {
  return (
    <section id="sms" style={box} className="stack-sm">
      <h2>Text messages (SMS)</h2>
      <p>We collect your mobile number only when you give it to us, for example when you book an appointment, book with a business that uses InnovaCare, create an account or claim a business listing. We text you only if you tick the box agreeing to receive texts, or when you ask us for a one-time verification code.</p>
      <p>We use your number to send the messages you agreed to: appointment and booking confirmations, changes and reminders, updates about your tax return and documents, and verification codes. Our text-message provider (Twilio) processes your number only to deliver these messages.</p>
      <p><b>We do not sell, rent or share your mobile number or your text-message opt-in with third parties or affiliates for their marketing or promotional purposes.</b> Opt-in data and consent to receive texts are never shared with any third party, except the provider that delivers the messages.</p>
      <p>Reply <b>STOP</b> to any message to stop receiving texts, or <b>HELP</b> for help. See the <Link href="/terms#sms">SMS Terms</Link>.</p>
    </section>
  );
}

export function SmsTermsSection() {
  return (
    <section id="sms" style={box} className="stack-sm">
      <h2>SMS Terms</h2>
      <p><b>Program.</b> InnovaCare (InnovaCare Tax and businesses that take bookings through InnovaCare) sends text messages to people who agreed to receive them.</p>
      <p><b>What we send.</b> Confirmations, changes and reminders for appointments and bookings; updates about your tax return and requested documents; alerts to business owners about their bookings; and one-time verification codes you ask for. We don&apos;t send marketing texts.</p>
      <p><b>How you agree.</b> By ticking the text-message box next to your phone number on our forms. Agreeing is never a condition of buying anything.</p>
      <p><b>Frequency and cost.</b> Message frequency varies with your appointments, bookings and return. Message and data rates may apply.</p>
      <p><b>Stop or get help.</b> Reply <b>STOP</b> to cancel at any time; you will get one message confirming that you are unsubscribed. Reply <b>HELP</b> for help, or <Link href="/contact">contact us</Link>.</p>
      <p><b>Delivery.</b> Mobile carriers are not liable for delayed or undelivered messages.</p>
      <p><b>Privacy.</b> See the text-message section of our <Link href="/privacy#sms">Privacy Policy</Link>. We do not share your mobile number or opt-in with third parties for marketing.</p>
    </section>
  );
}