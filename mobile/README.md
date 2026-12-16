# Mahfooz Mobile — Android / iOS app

A React Native (Expo) companion app for the Mahfooz Mobile system. It is a
**thin client over the existing REST API** in `../server`. No backend file was
changed to build it, so the existing test suite
(`tests/phone-theft-scenario.test.js`, 51 assertions) remains valid.

Verified on **Expo SDK 58** (React 19.3.0, React Native 0.88.2). Both the
Android and iOS bundles build clean.

---

## The design rule

> **The app owns *before* the theft. The website owns *during* the theft.**

A victim reports from a **borrowed handset**. They cannot install an app, sign
in, and produce an authenticator code that was sitting on the stolen phone. So
the app's job is to make the user *ready*, and to do the few things a browser
physically cannot. The website, the no-JavaScript form and the USSD path remain
the primary emergency routes.

## What the app adds that a browser cannot

| Feature | Why it needs an app |
|---|---|
| Keystore-backed device key | Held in the iOS Keychain / Android Keystore. Survives an IMEI rewrite, because it has nothing to do with the IMEI. |
| Biometric app lock | Protects the device list, cases and theft card from someone holding an already-unlocked phone. |
| Screen-lock detection | Reports when the handset has **no** screen lock — the control that makes the OS's own encryption meaningful. |
| Offline theft card | Your IMEI lives inside the phone you may lose. The card keeps it readable with no network, and prints. |
| Readiness checklist | Seven pre-theft steps, checked and fixed before anything happens. |

## Screens

| Screen | Endpoints used |
|---|---|
| Login (+ demo accounts) | `POST /api/login`, `POST /api/demo/login`, `GET /api/demo/accounts` |
| Readiness dashboard | `GET /api/state`, `GET /api/totp/status`, `GET /api/trusted-contacts` |
| Devices | `GET /api/state` |
| Register a device | `POST /api/devices` |
| Report a theft | `POST /api/emergency/devices`, `POST /api/emergency/report` |
| Case status | `GET /api/case/:ref` |
| IMEI check | `GET /api/imei/check` |
| Security | `GET/POST /api/totp/*`, `GET /api/sessions`, `POST /api/sessions/revoke-others` |
| Theft card | `GET /api/state` (then cached locally) |
| Server address | `GET /api/demo/accounts` as a reachability probe |

---

## Setup

```bash
cd mobile
npm install
```

### 1. Start the backend first

```bash
cd ../server
npm start          # http://localhost:3000
```

### 2. Point the app at it

A phone is **not** the machine running the server, so `localhost` is wrong on a
real handset. Set the address in-app (**Security → Server**, or the link on the
sign-in screen):

| Where you run the app | Base URL |
|---|---|
| Android emulator | `http://10.0.2.2:3000` |
| iOS simulator | `http://localhost:3000` |
| Physical phone, same Wi-Fi | `http://<your-PC-IPv4>:3000` |

On Windows, run `ipconfig` and use the Wi-Fi adapter's IPv4 address. The screen
has a **Save and test** button that tells you whether the server answered.

> This is the single most common reason the demo fails. Check it first.

### 3. Run it

```bash
npx expo start
```

Then press `a` for Android, or scan the QR code with **Expo Go**.

**iOS cannot be built on Windows.** Apple requires Xcode on macOS. Options:
- **Expo Go** on an iPhone (same Wi-Fi) — works from Windows, and is enough to
  demonstrate the app.
- **EAS Build** (`eas build -p ios`) — Expo's cloud macOS builders.
- A Mac with Xcode for a native build.

Android has no such restriction and builds from Windows.

---

## Security decisions baked into the code

1. **The app adds no security logic of its own.** It calls the same endpoints as
   the website, so the PIN check, password check, escalating lockout, 4-signal
   risk engine and tamper-evident audit trail are identical. Only the rendering
   changes. A new UI must never become a weaker door.
   *See `src/api/client.js`.*

2. **The Emergency PIN is never persisted.** Not in SecureStore, not in
   AsyncStorage, not in a log. There is deliberately no function to save it
   (`src/store/session.js`), and `ReportScreen` wipes it on submit and on
   unmount. Its whole purpose is to be the one secret the thief does not have.

3. **The session token lives in SecureStore only** (Keychain / Keystore), never
   in AsyncStorage. Cached account fields are the server's already-masked values.

4. **Nothing needed for recovery lives only on this phone.** The TOTP enrolment
   screen actively warns against using an authenticator that only exists on the
   handset that may be stolen.

5. **The theft card survives sign-out**, on purpose — it exists precisely for
   when you have lost access to everything else.

6. **Errors never echo the request body**, which may contain a PIN.

7. **Re-lock on resume.** Returning from the background re-triggers the app lock.

---

## What this app does NOT do — read before citing it

- **Platform attestation is NOT implemented.** `src/security/attestation.js` is
  an integration point, not a working attestation. Real Play Integrity /
  App Attest requires a Google Cloud project or Apple App Attest enrolment
  **and server-side verification of the verdict** — a client cannot attest
  itself. The app reports its mode honestly as `unverified-device-key` and the
  UI says "not a platform attestation". Do not claim otherwise in the report.
- **Identity is still self-reported.** The app collects a CNIC exactly as the
  website does. Collecting is not verifying. Only a NADRA check can confirm
  CNIC ownership; moving the field into an app changes nothing.
- **The IMEI cannot be read automatically.** Android has blocked this for
  third-party apps since Android 10, and iOS has never allowed it. The user
  types it; a Luhn check catches typos.
- **The app cannot encrypt the phone.** Android (FBE) and iOS (Data Protection)
  already encrypt the device in hardware, and an app sandbox cannot touch disk
  encryption. The app's contribution is detecting a missing screen lock.
- **No remote wipe, lock or tracking.** These need OS-level privileges and are
  already solved by Find Hub / Find My.
- **Push notifications are not wired.** The readiness model assumes them; the
  transport is not built.
- **HTTP, not HTTPS, in the lab.** A real deployment must use TLS or the bearer
  token and password travel in clear text.

---

## Layout

```
mobile/
  App.js                      session bootstrap, app-lock gate, navigation
  app.json                    Expo config (bundle ids, Face ID usage string)
  src/
    config.js                 runtime-editable API base URL
    theme.js                  light/dark palette
    api/client.js             bearer-token fetch wrapper, 429 lockout handling
    store/session.js          SecureStore token, masked account + card cache
    security/
      biometrics.js           app unlock + screen-lock detection
      deviceKey.js            keystore-backed device key
      attestation.js          Play Integrity / App Attest integration point
      imei.js                 Luhn validation, formatting, help text
    components/ui.js          shared UI kit (no component library)
    screens/                  11 screens
```

## Verifying it builds

```bash
node node_modules/expo/bin/cli export --platform android --output-dir /tmp/x
node node_modules/expo/bin/cli export --platform ios     --output-dir /tmp/y
```

Both complete with no errors (898 / 903 modules).

> On this machine `npx expo …` exits silently; call the CLI directly as
> `node node_modules/expo/bin/cli …`, or use the npm scripts.
