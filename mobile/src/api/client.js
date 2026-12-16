// Thin HTTP client over the existing Mahfooz REST API.
//
// Design rule carried over from the web, no-JS and USSD paths: the app adds no
// security logic of its own. It calls the same endpoints, so the PIN check,
// password check, escalating lockout, 4-signal risk engine and tamper-evident
// audit trail are identical. Only the rendering changes. A new UI must never
// become a weaker door.
import { getApiBase } from "../config";
import { getToken } from "../store/session";

const TIMEOUT_MS = 15000;

export class ApiError extends Error {
  constructor(message, { status = 0, retryAfterSec = 0, locked = false } = {}) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.retryAfterSec = retryAfterSec;
    this.locked = locked;
  }
}

async function request(path, { method = "GET", body, auth = false } = {}) {
  const base = await getApiBase();
  const headers = { Accept: "application/json" };
  if (body !== undefined) headers["Content-Type"] = "application/json";

  if (auth) {
    const token = await getToken();
    if (!token) throw new ApiError("You are signed out. Please sign in again.", { status: 401 });
    headers.Authorization = "Bearer " + token;
  }

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);

  let res;
  try {
    res = await fetch(base + path, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: ctrl.signal,
    });
  } catch (e) {
    clearTimeout(timer);
    // Never echo the request body into an error: it may hold a PIN.
    const reason = e && e.name === "AbortError" ? "timed out" : "could not be reached";
    throw new ApiError(
      `The Mahfooz server ${reason}. Check the server address in Security \u2192 Server, ` +
        "and that your phone and the server are on the same network.",
      { status: 0 }
    );
  }
  clearTimeout(timer);

  let data = null;
  try {
    data = await res.json();
  } catch {
    throw new ApiError("The server sent a response the app could not read.", { status: res.status });
  }

  // The API signals a rate-limit lockout with 429 + Retry-After.
  if (res.status === 429) {
    const hdr = Number(res.headers.get("Retry-After") || 0);
    throw new ApiError(data?.error || "Too many attempts. Please wait before trying again.", {
      status: 429,
      retryAfterSec: data?.retryAfterSec || hdr || 60,
      locked: true,
    });
  }

  if (res.status === 401) throw new ApiError(data?.error || "Your session has expired.", { status: 401 });
  if (!res.ok) throw new ApiError(data?.error || `Request failed (${res.status}).`, { status: res.status });

  return data;
}

// The API answers { ok:false, error } at HTTP 200 for business failures.
// Callers that want a thrown error use `expect`; callers that need the raw
// shape (e.g. needsDevice) use `raw`.
async function expect(path, opts) {
  const data = await request(path, opts);
  if (data && data.ok === false) throw new ApiError(data.error || "That did not work.", { status: 200 });
  return data;
}

export const api = {
  raw: request,

  // ---- auth ----
  login: (identifier, password) => expect("/api/login", { method: "POST", body: { identifier, password } }),
  logout: () => request("/api/logout", { method: "POST", auth: true }).catch(() => ({ ok: true })),
  me: () => expect("/api/me", { auth: true }),
  demoAccounts: () => expect("/api/demo/accounts"),
  demoLogin: (accountId) => expect("/api/demo/login", { method: "POST", body: { accountId } }),

  // ---- account state ----
  state: () => expect("/api/state", { auth: true }),
  kit: () => expect("/api/kit", { auth: true }),
  sessions: () => expect("/api/sessions", { auth: true }),
  revokeOtherSessions: () => expect("/api/sessions/revoke-others", { method: "POST", auth: true }),

  // ---- devices ----
  addDevice: (d) => expect("/api/devices", { method: "POST", auth: true, body: d }),
  unblockDevice: (deviceId, password, totp) =>
    expect("/api/devices/unblock", { method: "POST", auth: true, body: { deviceId, password, totp } }),

  // ---- emergency (unauthenticated by design: the phone is gone) ----
  emergencyDevices: (identifier) =>
    expect("/api/emergency/devices", { method: "POST", body: { identifier } }),
  emergencyReport: (payload) => request("/api/emergency/report", { method: "POST", body: payload }),

  // ---- cases & lookup ----
  caseByRef: (ref) => expect("/api/case/" + encodeURIComponent(ref)),
  imeiCheck: (imei) => expect("/api/imei/check?imei=" + encodeURIComponent(imei)),

  // ---- MFA ----
  totpStatus: () => expect("/api/totp/status", { auth: true }),
  totpBegin: () => expect("/api/totp/begin", { method: "POST", auth: true }),
  totpConfirm: (totp) => expect("/api/totp/confirm", { method: "POST", auth: true, body: { totp } }),

  // ---- trusted contacts ----
  trustedContacts: () => expect("/api/trusted-contacts", { auth: true }),
};
