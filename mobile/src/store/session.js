// Session + local cache.
//
// Hard rules, enforced here so no screen can break them:
//   1. The session token goes in SecureStore (iOS Keychain / Android Keystore),
//      never in AsyncStorage.
//   2. The Emergency PIN is NEVER persisted, in any store, in any form. Its
//      whole purpose is to be the one secret the thief does not have. There is
//      deliberately no function here to save it.
//   3. Nothing the user needs in order to recover may live only on this phone.
import * as SecureStore from "expo-secure-store";
import AsyncStorage from "@react-native-async-storage/async-storage";

const TOKEN_KEY = "mahfooz.session.token";   // SecureStore
const ACCOUNT_KEY = "mahfooz.account";       // AsyncStorage (already-masked fields only)
const CARD_KEY = "mahfooz.theftCard";        // AsyncStorage (offline theft card)
const PREFS_KEY = "mahfooz.prefs";           // AsyncStorage

export async function setToken(token) {
  if (!token) return clearToken();
  await SecureStore.setItemAsync(TOKEN_KEY, String(token), {
    keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
  });
}

export async function getToken() {
  try {
    return await SecureStore.getItemAsync(TOKEN_KEY);
  } catch {
    return null;
  }
}

export async function clearToken() {
  try {
    await SecureStore.deleteItemAsync(TOKEN_KEY);
  } catch {}
}

// The server already masks CNIC / phone / email before it sends them
// (accountSafe), so what we cache is masked data, not plaintext identity.
export async function saveAccount(account) {
  try {
    await AsyncStorage.setItem(ACCOUNT_KEY, JSON.stringify(account || null));
  } catch {}
}

export async function loadAccount() {
  try {
    const v = await AsyncStorage.getItem(ACCOUNT_KEY);
    return v ? JSON.parse(v) : null;
  } catch {
    return null;
  }
}

export async function signOut() {
  await clearToken();
  try {
    await AsyncStorage.multiRemove([ACCOUNT_KEY]);
  } catch {}
  // The theft card is deliberately KEPT after sign-out: its entire reason to
  // exist is to still be readable when you have lost access to everything else.
}

// ---- offline theft card ----
export async function saveTheftCard(card) {
  try {
    await AsyncStorage.setItem(CARD_KEY, JSON.stringify({ ...card, savedAt: Date.now() }));
  } catch {}
}

export async function loadTheftCard() {
  try {
    const v = await AsyncStorage.getItem(CARD_KEY);
    return v ? JSON.parse(v) : null;
  } catch {
    return null;
  }
}

// ---- small local preferences (app lock, rehearsal reminder) ----
export async function getPrefs() {
  try {
    const v = await AsyncStorage.getItem(PREFS_KEY);
    return v ? JSON.parse(v) : {};
  } catch {
    return {};
  }
}

export async function setPref(key, value) {
  const p = await getPrefs();
  p[key] = value;
  try {
    await AsyncStorage.setItem(PREFS_KEY, JSON.stringify(p));
  } catch {}
  return p;
}
