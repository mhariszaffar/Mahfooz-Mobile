// Platform attestation — Play Integrity (Android) / App Attest (iOS).
//
// ----------------------------------------------------------------------------
// READ THIS BEFORE CITING ATTESTATION AS A CONTROL
// ----------------------------------------------------------------------------
// This module is an INTEGRATION POINT, not a working attestation. Real
// attestation cannot be done by the client alone, by design: the client asks
// the platform for a signed verdict, and a SERVER must verify that verdict
// against Google's or Apple's keys. Anything a client reports about itself is
// unverified by definition.
//
// To make it real, three things are needed, none of which a university project
// gets for free:
//   1. Android: a Google Cloud project with the Play Integrity API enabled, the
//      app signed and distributed through Play (or an integrity-linked build),
//      and server-side decryption/verification of the integrity token.
//   2. iOS: App Attest enabled for the bundle id, and server-side verification
//      of the attestation object and assertions against Apple's root.
//   3. A backend endpoint (e.g. POST /api/attest/verify) that performs that
//      verification and records the result in the audit trail.
//
// Until those exist, mode is "unverified-device-key": we send the keystore
// device key from deviceKey.js, which proves install continuity on one handset
// but is NOT a platform attestation. The app says so in the UI and the report
// must say so too.
// ----------------------------------------------------------------------------
import { Platform } from "react-native";
import * as Device from "expo-device";
import { getDeviceKey, getDeviceKeyFingerprint } from "./deviceKey";

export const MODE = {
  PLAY_INTEGRITY: "play-integrity",
  APP_ATTEST: "app-attest",
  DEVICE_KEY: "unverified-device-key",
  UNAVAILABLE: "unavailable",
};

// Flip to true only once a verifying backend endpoint actually exists.
const PLATFORM_ATTESTATION_WIRED = false;

export async function getAttestation() {
  const deviceKey = await getDeviceKey();
  const fingerprint = await getDeviceKeyFingerprint();

  const base = {
    platform: Platform.OS,
    // expo-device reports whether this is real hardware or an emulator. An
    // emulator is a weak but genuine fraud signal: mass registrations are not
    // usually done on real phones.
    isPhysicalDevice: Device.isDevice === true,
    model: Device.modelName || "unknown",
    osVersion: Device.osVersion || "unknown",
    deviceKey,
    fingerprint,
  };

  if (!PLATFORM_ATTESTATION_WIRED) {
    return {
      ...base,
      mode: deviceKey ? MODE.DEVICE_KEY : MODE.UNAVAILABLE,
      verified: false,
      note:
        "Install continuity only. Not a platform attestation \u2014 no server-side " +
        "verification of a Play Integrity or App Attest verdict is wired up yet.",
    };
  }

  // --- Integration point -------------------------------------------------
  // Android: request an integrity token, then POST it for server verification.
  // iOS:     generate an App Attest key + assertion, then POST for verification.
  // Both require a native module and a verifying endpoint; see the header.
  return { ...base, mode: Platform.OS === "android" ? MODE.PLAY_INTEGRITY : MODE.APP_ATTEST, verified: false };
}

// Human-readable summary for the readiness screen. Deliberately refuses to
// overstate what has been proven.
export function describeAttestation(a) {
  if (!a) return { label: "Unknown", detail: "Could not read device state.", good: false };
  if (a.mode === MODE.UNAVAILABLE)
    return { label: "Unavailable", detail: "No secure keystore on this device.", good: false };
  if (!a.isPhysicalDevice)
    return {
      label: "Emulator detected",
      detail: "This is not a physical handset. Registrations from emulators are flagged.",
      good: false,
    };
  if (a.mode === MODE.DEVICE_KEY)
    return {
      label: "Device key (unverified)",
      detail: "Key " + a.fingerprint + " is held in the platform keystore. Not a platform attestation.",
      good: true,
    };
  return { label: "Platform attested", detail: "Verified by " + a.mode + ".", good: true };
}
