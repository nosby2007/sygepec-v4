# Phase 9: automatic booking notifications for business customers

## What it does

Messages are sent **in the business's name** (email sender "Business via InnovaCare",
replies to the business's public email; texts start with the business name). They
never contain prices or notes.

| When | Who | Channel | Plan |
| --- | --- | --- | --- |
| A customer books online | Customer: "Booked" or "Request received", with their private link to change or cancel | Email + text | Any plan with a public page |
| A customer books online | Owner: new booking / request to confirm, with contact and notes | Email + text to the profile's public email and phone | Same |
| Owner confirms, moves or cancels | Customer | Email + text | Same |
| Owner adds a booking (phone / walk-in) with contact details | Customer: "Booked" | Email + text | Same |
| Customer cancels or moves with their link | Owner and customer | Email + text | Same |
| 12–36 h before (daily job, existing) | Customer reminder, now branded | Email + text | Advanced (`AUTO_REMINDERS`) |
| **1–3 h before** (hourly job) | Customer "See you soon", with the address | Email + text | Advanced (`AUTO_REMINDERS`) |
| 2 h – 2 days after the visit is marked **Done** | Customer: private feedback link (reuses a link the owner already made) | Email | Advanced (`AUTO_FOLLOWUPS`) |
| 6–13 weeks after the last completed visit, nothing booked since | Customer who **agreed to marketing** and did not unsubscribe: "Time for your next appointment" | Email only, with unsubscribe link and one-click headers | Advanced (`AUTO_FOLLOWUPS`) |

Every message is sent at most once (`soonReminderSentAt`, `feedbackRequestedAt` on the
booking, `rebookNudgeAt` on the customer). A failed provider call never fails or undoes
a booking. The rebooking email is marketing: online booking is not consent, so only
customers with recorded consent get it.

## Deployment order (important)

1. **Rules first.** Merge the updated `firebase/firestore.rules.snippet` into the active
   rules and deploy them. They allow the new fields `soonReminderSentAt` and
   `feedbackRequestedAt` on `bizBookings` and `rebookNudgeAt` on
   `taxBusinessCustomers` (read-only for the owner). If the code runs before the rules,
   the owner can no longer confirm or close a booking that already got one of these
   messages.
2. Deploy the Cloud Run revision, then the Hosting target (see README).
3. Add the hourly job:

```bash
gcloud scheduler jobs create http perry-tax-hourly --project sygepec-v4 --location us-central1 \
  --schedule "5 * * * *" --time-zone "America/New_York" --http-method POST \
  --uri "https://<cloud-run-url>/api/cron/daily?only=bookingsSoon" \
  --oidc-service-account-email perry-tax-pro-runtime@sygepec-v4.iam.gserviceaccount.com \
  --oidc-token-audience "$CRON_AUDIENCE"
```

The daily job runs the new tasks too (`bookingsSoon`, `bookingFeedback`,
`rebookNudges`). Check first with `?dryRun=1`.

## Providers

- Email: `RESEND_API_KEY` and `MAIL_FROM` (see Phase 5).
- Text: Twilio (see Phase 6). US numbers need A2P 10DLC registration; choose a
  campaign that covers appointment notifications.

## Tests

`lib/business-notify.test.mjs` (8 tests): message content and branding, no prices,
the 1–3 h window, the feedback window, and the rebooking rules (consent, opt-out,
upcoming booking, one nudge per visit).
