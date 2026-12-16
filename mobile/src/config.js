// Where the backend lives.
//
// A phone is not the machine running the server, so "localhost" is wrong on a
// real handset. The base URL is therefore a runtime setting the user can edit
// in-app (Security -> Server), persisted locally. These are only defaults.
//
//   Android emulator ...... http://10.0.2.2:3000   (host loopback alias)
//   iOS simulator ......... http://localhost:3000
//   Physical handset ...... http://<your-LAN-IP>:3000
import AsyncStorage from "@react-native-async-storage/async-storage";
import Constants from "expo-constants";
import { NativeModules, Platform } from "react-native";

const KEY = "mahfooz.apiBase";

const API_PORT = 3000;

// In development the JS bundle is served by Metro from the dev machine, so the
// address the app was loaded from is also the address the API is on. Deriving
// it means a physical handset needs no configuration at all.
//
// expo-constants is the reliable source here. NativeModules.SourceCode is NOT:
// under the New Architecture (bridgeless, newArchEnabled: true) the legacy
// native module registry is gone, so scriptURL is undefined and detection
// silently falls through to the emulator default 10.0.2.2 -- which a real
// phone cannot reach. It is kept only as a last-resort fallback for older
// runtimes. Wrapped in try/catch and backed by a platform default, because
// this is a convenience, not a contract.
function hostFromExpo() {
  const c = Constants || {};
  const candidates = [
    c.expoConfig && c.expoConfig.hostUri,
    c.expoGoConfig && c.expoGoConfig.debuggerHost,
    c.manifest2 &&
      c.manifest2.extra &&
      c.manifest2.extra.expoGo &&
      c.manifest2.extra.expoGo.debuggerHost,
    c.manifest && c.manifest.debuggerHost,
    c.manifest && c.manifest.hostUri,
  ];
  for (const v of candidates) {
    if (typeof v === "string" && v) return v;
  }
  return null;
}

function hostFromBundleUrl() {
  try {
    const url =
      (NativeModules &&
        NativeModules.SourceCode &&
        NativeModules.SourceCode.scriptURL) ||
      "";
    return url || null;
  } catch {
    return null;
  }
}

// Accepts "192.168.1.5:8081", "http://192.168.1.5:8081/index.bundle", "exp://..."
function hostOf(raw) {
  if (!raw) return null;
  const stripped = String(raw).replace(/^[a-z+]+:\/\//i, "");
  const host = stripped.split("/")[0].split("?")[0].split(":")[0];
  if (!host || host === "localhost" || host === "127.0.0.1") return null;
  return host;
}

export function detectApiBase() {
  try {
    const host = hostOf(hostFromExpo()) || hostOf(hostFromBundleUrl());
    if (host) return "http://" + host + ":" + API_PORT;
  } catch {}
  return null;
}

// What detection actually saw, so a failing demo can be diagnosed on the
// handset instead of guessed at. Shown in Security -> Server.
export function detectionReport() {
  let scriptURL = null;
  try {
    scriptURL =
      (NativeModules && NativeModules.SourceCode && NativeModules.SourceCode.scriptURL) || null;
  } catch {}
  const c = Constants || {};
  return {
    hostUri: (c.expoConfig && c.expoConfig.hostUri) || null,
    debuggerHost: (c.expoGoConfig && c.expoGoConfig.debuggerHost) || null,
    scriptURL,
    detected: detectApiBase(),
    platform: Platform.OS,
  };
}

export async function clearApiBase() {
  cached = null;
  try {
    await AsyncStorage.removeItem(KEY);
  } catch {}
  cached = DEFAULT_API_BASE;
  return cached;
}

export const DEFAULT_API_BASE =
  detectApiBase() ||
  (Platform.OS === "android" ? "http://10.0.2.2:" + API_PORT : "http://localhost:" + API_PORT);

let cached = null;

export async function getApiBase() {
  if (cached) return cached;
  try {
    const v = await AsyncStorage.getItem(KEY);
    cached = v || DEFAULT_API_BASE;
  } catch {
    cached = DEFAULT_API_BASE;
  }
  return cached;
}

export async function setApiBase(url) {
  const clean = String(url || "").trim().replace(/\/+$/, "");
  cached = clean || DEFAULT_API_BASE;
  try {
    await AsyncStorage.setItem(KEY, cached);
  } catch {}
  return cached;
}

// The app never invents security rules of its own; it mirrors the server's.
export const APP_NAME = "Mahfooz Mobile";
export const NEVER_ASKS =
  "Mahfooz never asks for your Emergency PIN by call, SMS, email or push. " +
  "If anyone does, it is a scam.";
