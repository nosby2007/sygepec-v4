# Apple In-App Purchase for InnovaBook Business (inactive)

Plans can be bought with Apple In-App Purchase in the iOS business app. The code is in
place but switched **off**: until `IOS_IAP=on` and the App Store Server API key are set,
the iOS app keeps the "See plans on our website" link (Safari) and nothing else changes.

## How it works

- `components/mobile/ApplePlans.js`: plan cards with App Store prices, Subscribe / Switch,
  Restore purchases, and the subscription terms Apple requires (Guideline 3.1.2).
  Uses the native `NativePurchases` plugin (`@capgo/native-purchases`, added to
  `apps/innovacare-mobile`). An older app build without it shows "Update the app".
- `POST /api/iap/apple { transactionId }`: the server reads the subscription back from
  the App Store Server API and writes `taxBilling/{uid}` with `source: "apple"`.
  The purchase must carry this workspace's `appAccountToken`.
- `POST /api/iap/apple/notifications`: App Store Server Notifications V2. Only IDs are read
  from the payload; the subscription is fetched from Apple again.
- `taxAppleSubs/{originalTransactionId}` maps an Apple subscription to its workspace.
- A workspace pays either on the website (Stripe) or through Apple, never both: each side
  refuses while the other is active. An Apple plan is changed or cancelled in the Apple
  Account (the app links there).
- An Apple plan stops counting 3 days after its period end if Apple never confirmed the
  renewal (missed notification); a notification or a restore fixes it.

## To switch it on

In App Store Connect (the owner does this):

1. Business › Agreements: sign the **Paid Apps Agreement**, fill in the tax form (W-9) and
   the bank account.
2. Enrol in the **App Store Small Business Program** (15 % commission instead of 30 %).
3. InnovaBook Business › Monetization › Subscriptions: create one subscription group
   (for example "InnovaBook Business") with three monthly auto-renewable subscriptions,
   in this order from highest to lowest level:
   - `com.innovabook.business.premium.monthly`
   - `com.innovabook.business.advanced.monthly`
   - `com.innovabook.business.basic.monthly`

   Give each a price, a display name, a description and a review screenshot.
4. Users and Access › Integrations › **In-App Purchase**: generate a key. Note the Key ID
   and the Issuer ID; download the .p8 once. Never send the .p8 to anyone.
5. InnovaBook Business › App Information › **App Store Server Notifications**: set both the
   production and sandbox URLs to
   `https://innovacaresoftware.com/api/iap/apple/notifications` (Version 2).
6. Users and Access › Sandbox: add a sandbox tester for testing.

On the server (Cloud Run service `perry-tax-pro`):

7. Put the .p8 content in Secret Manager and expose it as `APPLE_IAP_PRIVATE_KEY`; set
   `APPLE_IAP_KEY_ID` and `APPLE_IAP_ISSUER_ID`.
8. Build a new iOS app in Codemagic (InnovaBook Business, TestFlight) so the app contains
   the purchase plugin. Test with the sandbox tester from TestFlight.
9. Set `IOS_IAP=on`, redeploy Cloud Run **and** Hosting, then submit the app with the
   subscriptions attached to the version.

To switch it off again: remove `IOS_IAP` (or set it to anything but `on`) and redeploy.
