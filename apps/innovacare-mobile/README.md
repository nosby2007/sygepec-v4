# InnovaBook Business app (Android and iOS)

A Capacitor shell around the mobile screens of the Perry Tax Pro site (`/m`). The screens,
data and sign-in all live on the site, so a website deploy updates the app at once; a new
store release is only needed for native changes (icon, permissions, plugins).

- Business owners: Appointments, Clients, Checkout, Marketing, Profile (+ Settings, Help,
  Growth levels). Opens at `/m/business/appointments`.
- Tax clients and customers use the separate InnovaBook client app (`../innovacare-client`,
  `/m/client`); a client who signs in here is sent there.
- Native: share sheet (`@capacitor/share`), haptics, status bar, splash, camera for photos.
  The site calls them through `window.Capacitor` (see `components/mobile/native.js`).
- No connection: `www/offline.html` with a retry button.

| Setting | Value |
|---|---|
| App ID | `com.innovabook.business` |
| Name | InnovaBook Business |
| Start URL | `https://perry-tax-pro-sygepec-v4.web.app/m` (`capacitor.config.json`) |
| Capacitor | 8.5.3 |

## First build on Windows

1. Open **Android Studio** once and finish the setup wizard (it installs the Android SDK).
2. In this folder:

   ```
   npm install
   npx cap sync android
   npx cap open android
   ```

3. In Android Studio, plug in an Android phone (Developer options › USB debugging) or start
   an emulator, then press **Run**.

A debug APK can also be built from the command line: `npm run build:debug` (output in
`android/app/build/outputs/apk/debug/`).

On this PC the SDK is in `%USERPROFILE%\AppData\Local\sdk` (set in the untracked
`android/local.properties`). Gradle fails with "Unable to establish loopback connection"
because the Windows user folder has spaces; give Java a short temp folder first:

```
set JAVA_HOME=C:\Program Files\Android\Android Studio\jbr
set JAVA_TOOL_OPTIONS=-Djdk.net.unixdomain.tmpdir=C:\Temp\jtmp
```

## Google Play release

1. Create an upload key once (keep the file and passwords safe, never commit them):
   `keytool -genkey -v -keystore innovacare-upload.jks -alias upload -keyalg RSA -keysize 2048 -validity 10000`
2. In Android Studio: **Build › Generate Signed App Bundle**, choose the key, release.
3. In the Play Console: create the app, fill in the store listing, privacy policy
   (`/privacy`), data safety form, then upload the `.aab` to internal testing first.
4. Raise `versionCode` in `android/app/build.gradle` for every upload you make by hand.

### Google Play with Codemagic

`codemagic.yaml` has `android-business-play` and `android-client-play`. Each one signs the
`.aab` with the upload key and sends it as a draft to the Play **internal** track. The
version code is set automatically (one above what Play already has).

One-time setup:
1. Codemagic › Team settings › Code signing identities › Android keystores: upload the
   `.jks`, with the reference name `innovabook_upload`, plus its passwords and alias.
2. Google Cloud (project of your choice) › IAM › Service accounts: create one, then add a
   JSON key. In the Play Console › Users and permissions, invite its e-mail with the
   release permissions for both apps.
3. Codemagic › Team settings › Global variables: group `google_play`, variable
   `GCLOUD_SERVICE_ACCOUNT_CREDENTIALS` = the full JSON key, marked Secret.
4. Google wants the first `.aab` of each app uploaded by hand: run the workflow once,
   download the `.aab` from the build's artifacts and upload it in the Play Console.
   Every later upload goes through Codemagic.

`android-business-check` / `android-client-check` need no account: they build a debug
`.apk` you can install on an Android phone.

## iOS with Codemagic (cloud Mac, no Mac needed)

The iOS project is in `ios/` (Capacitor 8, Swift Package Manager, no CocoaPods). It was
created on Windows with `npx cap add ios`; Codemagic builds it on its Macs from
`codemagic.yaml` at the repo root. The same file builds both apps (Business and client).

| Workflow | Needs | Result |
|---|---|---|
| `ios-business-check` / `ios-client-check` | nothing from Apple | unsigned compile check + Simulator `App.app` (**Quick launch** on the build opens it in App Preview, in the browser); start it by hand with ▶ |
| `ios-business-testflight` / `ios-client-testflight` | Apple Developer account + API key | signed `.ipa` sent to TestFlight; started by hand |

### 1. Connect Codemagic (once)

1. Sign up at codemagic.io with GitHub and add the `sygepec-v4` repository.
2. Pick **codemagic.yaml** as the configuration. The four workflows appear.
3. Start `ios-business-check` (then `ios-client-check`). About 10 min; the free plan includes
   macOS minutes every month.

### 2. When the Apple Developer account exists (99 $/year)

1. developer.apple.com: enroll (organization, needs a D-U-N-S number, or individual).
2. App Store Connect > Users and Access > Integrations > App Store Connect API: create a key
   with the **App Manager** role. Download the `.p8` file (only once), note the Issuer ID and
   Key ID.
3. Codemagic > Team settings > Integrations > Developer Portal: add the key under the name
   **InnovaCare App Store Connect** (the name `codemagic.yaml` uses).
4. App Store Connect > Apps > **+**: create one app per bundle ID,
   `com.innovabook.business` (InnovaBook Business) and `com.innovabook.app`
   (InnovaBook). Codemagic registers the bundle IDs and signing certificates itself.
5. Start `ios-business-testflight`. The build shows up in TestFlight about 15 min later;
   add testers there.

### Push notifications on iOS

Both iOS apps are wired like Android: Firebase Cloud Messaging, so the server
(`apps/perry-tax-pro/lib/push.js`) sends the same message to every phone. In the projects:
Firebase Messaging (Swift package), `GoogleService-Info.plist` (Firebase iOS apps
`1:171326187440:ios:6b6c…` business and `1:171326187440:ios:6b97…` client),
`App.entitlements` (`aps-environment`) and `AppDelegate.swift`, which turns Apple's device
token into the FCM token the app registers.

What only the account owner can do, once the Apple Developer account exists:

1. developer.apple.com > Certificates, IDs & Profiles > **Keys** > **+**: name it
   "InnovaBook push", tick **Apple Push Notifications service (APNs)**, Continue, Register.
   Download the `.p8` (only once) and note the **Key ID** and your **Team ID** (top right).
   Keep the file to yourself: it never goes in the repo or a chat.
2. console.firebase.google.com > sygepec-v4 > Project settings > **Cloud Messaging** >
   Apple app configuration: for **each** iOS app (InnovaBook and InnovaBook Business), upload
   the same `.p8` under "APNs Authentication Key" with its Key ID and Team ID.
3. Identifiers: open `com.innovabook.business` and `com.innovabook.app` (Codemagic creates
   them on the first TestFlight build, or create them with **+**) and tick
   **Push Notifications**. Then rebuild with the TestFlight workflow so the signing profile
   includes push.
4. Test: install from TestFlight, sign in, allow notifications, then make a booking on the
   business's page; the owner's iPhone should ring.

### 3. App Store review

- Privacy policy: `https://innovacaresoftware.com/privacy`; support URL:
  `https://innovacaresoftware.com/contact`.
- Give reviewers a demo login (a business account with a few bookings).
- Apple rejects apps that only wrap a website (guideline 4.2). This one uses the native share
  sheet, haptics, camera/photos, offline screen, status bar, Face ID lock and push
  notifications.
- Screenshots: 6.9" and 6.5" iPhone (the Simulator build can produce them).

### Icon and splash

`ios/App/App/Assets.xcassets`: 1024 px icon without transparency and 2732 px splash, drawn
from the same design as the Android icon. Permission texts (camera, photos) are in
`ios/App/App/Info.plist`.
