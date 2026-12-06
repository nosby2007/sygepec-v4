# InnovaCare Business app (Android and iOS)

A Capacitor shell around the mobile screens of the Perry Tax Pro site (`/m`). The screens,
data and sign-in all live on the site, so a website deploy updates the app at once; a new
store release is only needed for native changes (icon, permissions, plugins).

- Business owners: Appointments, Clients, Checkout, Marketing, Profile (+ Settings, Help,
  Growth levels). Opens at `/m/business/appointments`.
- Tax clients and customers use the separate InnovaCare client app (`../innovacare-client`,
  `/m/client`); a client who signs in here is sent there.
- Native: share sheet (`@capacitor/share`), haptics, status bar, splash, camera for photos.
  The site calls them through `window.Capacitor` (see `components/mobile/native.js`).
- No connection: `www/offline.html` with a retry button.

| Setting | Value |
|---|---|
| App ID | `com.innovacaretax.business` |
| Name | InnovaCare Business |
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
4. Raise `versionCode` in `android/app/build.gradle` for every upload.

## iOS with Codemagic (cloud Mac, no Mac needed)

The iOS project is in `ios/` (Capacitor 8, Swift Package Manager, no CocoaPods). It was
created on Windows with `npx cap add ios`; Codemagic builds it on its Macs from
`codemagic.yaml` at the repo root. The same file builds both apps (Business and client).

| Workflow | Needs | Result |
|---|---|---|
| `ios-business-check` / `ios-client-check` | nothing from Apple | unsigned compile check + Simulator build (`App-simulator.zip`); runs on each push to `master` touching the app |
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
   `com.innovacaretax.business` (InnovaCare Business) and `com.innovacaretax.client`
   (InnovaCare). Codemagic registers the bundle IDs and signing certificates itself.
5. Start `ios-business-testflight`. The build shows up in TestFlight about 15 min later;
   add testers there.

### 3. App Store review

- Privacy policy: `https://innovacaresoftware.com/privacy`; support URL:
  `https://innovacaresoftware.com/contact`.
- Give reviewers a demo login (a business account with a few bookings).
- Apple rejects apps that only wrap a website (guideline 4.2). This one uses the native share
  sheet, haptics, camera/photos, offline screen and status bar; push notifications would help
  further.
- Screenshots: 6.9" and 6.5" iPhone (the Simulator build can produce them).

### Icon and splash

`ios/App/App/Assets.xcassets`: 1024 px icon without transparency and 2732 px splash, drawn
from the same design as the Android icon. Permission texts (camera, photos) are in
`ios/App/App/Info.plist`.
