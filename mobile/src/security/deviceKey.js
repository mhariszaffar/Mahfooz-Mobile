// A per-install device key, held in the platform keystore.
//
// SecureStore is backed by the iOS Keychain and the Android Keystore, so on
// most handsets this key is protected by the device's secure hardware and
// cannot be copied out by reading the app's data directory. That is what makes
// it useful: it survives an IMEI rewrite, because it has nothing to do with
// the IMEI.
//
// Honest scope: this proves "the same app install on the same phone" to our
// own server. It is NOT a platform attestation (see attestation.js) and it
// proves nothing about *whose* CNIC was registered. Identity remains
// self-reported until a NADRA check exists.
import * as SecureStore from "expo-secure-store";
import * as Crypto from "expo-crypto";

const KEY = "mahfooz.deviceKey";

function randomHex(bytes = 32) {
  // expo-crypto is preferred; fall back to Math.random only so the app still
  // runs in a bare Expo Go session. The fallback is flagged, never silent.
  try {
    const arr = Crypto.getRandomBytes(bytes);
    return Array.from(arr).map((b) => b.toString(16).padStart(2, "0")).join("");
  } catch {
    let s = "";
    for (let i = 0; i < bytes * 2; i++) s += Math.floor(Math.random() * 16).toString(16);
    return "weak:" + s;
  }
}

export async function getDeviceKey() {
  try {
    let k = await SecureStore.getItemAsync(KEY);
    if (!k) {
      k = randomHex(32);
      await SecureStore.setItemAsync(KEY, k, {
        keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
      });
    }
    return k;
  } catch {
    return null;
  }
}

// Short, non-identifying label for the UI and the audit trail.
export async function getDeviceKeyFingerprint() {
  const k = await getDeviceKey();
  if (!k) return "unavailable";
  try {
    const d = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, k);
    return d.slice(0, 12).toUpperCase().replace(/(.{4})/g, "$1 ").trim();
  } catch {
    return k.slice(0, 12).toUpperCase();
  }
}
