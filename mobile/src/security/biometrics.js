// Local authentication and the screen-lock check.
//
// Why the screen-lock check matters more than it looks: Android and iOS both
// encrypt the device already (Android FBE, iOS Data Protection), and a
// third-party app cannot encrypt the phone itself. What makes that OS
// encryption meaningful is the lock screen. A handset with no lock screen is
// effectively unencrypted to a thief, so reporting that state is one of the
// few real contributions an app can make here.
import * as LocalAuthentication from "expo-local-authentication";

export const LOCK = {
  NONE: "none",             // no screen lock at all -> data is exposed if stolen
  PASSCODE: "passcode",     // PIN / pattern / password
  BIOMETRIC: "biometric",   // fingerprint / face, strong or weak
  UNKNOWN: "unknown",
};

export async function getScreenLockState() {
  try {
    const level = await LocalAuthentication.getEnrolledLevelAsync();
    const SL = LocalAuthentication.SecurityLevel;
    if (level === SL.NONE) return LOCK.NONE;
    if (level === SL.SECRET) return LOCK.PASSCODE;
    if (level === SL.BIOMETRIC_WEAK || level === SL.BIOMETRIC_STRONG) return LOCK.BIOMETRIC;
    if (level === SL.BIOMETRIC) return LOCK.BIOMETRIC; // older SDK naming
    return LOCK.UNKNOWN;
  } catch {
    return LOCK.UNKNOWN;
  }
}

export async function canUseBiometrics() {
  try {
    const [hw, enrolled] = await Promise.all([
      LocalAuthentication.hasHardwareAsync(),
      LocalAuthentication.isEnrolledAsync(),
    ]);
    return !!(hw && enrolled);
  } catch {
    return false;
  }
}

export async function describeBiometrics() {
  try {
    const types = await LocalAuthentication.supportedAuthenticationTypesAsync();
    const T = LocalAuthentication.AuthenticationType;
    if (types.includes(T.FACIAL_RECOGNITION)) return "Face";
    if (types.includes(T.FINGERPRINT)) return "Fingerprint";
    if (types.includes(T.IRIS)) return "Iris";
    return "Device lock";
  } catch {
    return "Device lock";
  }
}

// Unlock the app. Device passcode fallback stays enabled on purpose: a user
// whose finger is wet or face is covered must not be locked out of their own
// theft card at the moment they need it.
export async function unlock(reason = "Unlock Mahfooz") {
  try {
    const r = await LocalAuthentication.authenticateAsync({
      promptMessage: reason,
      cancelLabel: "Cancel",
      disableDeviceFallback: false,
    });
    return { ok: !!r.success, error: r.success ? null : r.error || "cancelled" };
  } catch (e) {
    return { ok: false, error: "unavailable" };
  }
}
