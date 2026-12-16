// Exercises the app's REAL api/client.js against the live Mahfooz server.
// Read-only and negative tests only: nothing here blocks a device or creates a case.
import { api, ApiError } from "./_build/client.js";
import { setApiBase } from "./_build/config.js";
import { setToken, getToken, saveAccount, loadAccount, saveTheftCard, loadTheftCard, signOut } from "./_build/session.js";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

// DEFAULT_API_BASE is computed when the module loads, so each case is probed
// in a fresh child process with the environment the stub reads.
const _here = dirname(fileURLToPath(import.meta.url));
function probeBase(env) {
  const cfg = join(_here, "_build", "config.js").replace(/\\/g, "/");
  const code = `import("file:///${cfg}").then(m=>console.log(m.DEFAULT_API_BASE))`;
  const out = execFileSync(process.execPath, ["--input-type=module", "-e", code], {
    env: { ...process.env, ...env }, encoding: "utf8",
  });
  return { base: out.trim() };
}

const BASE = process.env.BASE || "http://localhost:3000";
let pass = 0, fail = 0;
const line = (s) => console.log(s);

async function t(name, fn) {
  try {
    const detail = await fn();
    pass++; line(`  PASS  ${name}${detail ? "  ->  " + detail : ""}`);
  } catch (e) {
    fail++; line(`  FAIL  ${name}  ->  ${e && e.message}`);
  }
}
// A test that EXPECTS an ApiError (the error path must work too).
async function tErr(name, fn) {
  try {
    await fn();
    fail++; line(`  FAIL  ${name}  ->  expected a rejection, got success`);
  } catch (e) {
    if (e instanceof ApiError) { pass++; line(`  PASS  ${name}  ->  rejected: "${e.message.slice(0, 64)}"`); }
    else { fail++; line(`  FAIL  ${name}  ->  wrong error type: ${e && e.message}`); }
  }
}

// Some endpoints are deliberately rate-limited (the public IMEI lookup is
// capped at 30/minute). If another suite has just exhausted that window, a 429
// is the limiter working, not a failure - so honour Retry-After and try again,
// which is what a real client does.
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function withRetry(fn, tries = 3) {
  let last;
  for (let i = 0; i < tries; i++) {
    try { return await fn(); }
    catch (e) {
      last = e;
      if (!(e instanceof ApiError) || !e.locked) throw e;
      await sleep((e.retryAfterSec || 1) * 1000 + 500);
    }
  }
  throw last;
}

const PHONE = "0300-1234567";          // Ali Farooq (seed)
const IMEI_ACTIVE = "490154203237518";
const IMEI_BLOCKED = "356938035643809";
const CASE_REF = process.env.CASE_REF || "MM-2026-46693";

line("\nMahfooz app client  ->  live server " + BASE + "\n" + "=".repeat(62));
await setApiBase(BASE);

line("\n[1] Unauthenticated endpoints");
await t("demoAccounts()", async () => {
  const r = await api.demoAccounts();
  if (!r.citizens?.length) throw new Error("no citizens returned");
  return r.citizens.length + " citizens, " + r.staff.length + " staff";
});
await t("imeiCheck() active device", async () => {
  const r = await withRetry(() => api.imeiCheck(IMEI_ACTIVE));
  if (r.blocked !== false) throw new Error("expected blocked=false");
  return "blocked=false";
});
await t("imeiCheck() blocked device", async () => {
  const r = await withRetry(() => api.imeiCheck(IMEI_BLOCKED));
  if (r.blocked !== true) throw new Error("expected blocked=true");
  return "blocked=true";
});
await t("caseByRef()", async () => {
  const r = await api.caseByRef(CASE_REF);
  return `${r.caseObj.ref} risk=${r.caseObj.riskLevel} block=${r.caseObj.blockState} guidance=${(r.guidance || []).length}`;
});
await t("emergencyDevices()", async () => {
  const r = await api.emergencyDevices(PHONE);
  const sel = (r.devices || []).filter((d) => d.selectable).length;
  if (!r.account?.name) throw new Error("no account in response");
  return `${r.account.name} | ${r.devices.length} devices (${sel} reportable) | simMatch=${r.simMatch}`;
});

line("\n[2] Session + SecureStore round-trip");
await t("demoLogin() stores bearer token", async () => {
  const r = await api.demoLogin(1);
  await setToken(r.token);
  await saveAccount(r.account);
  const back = await getToken();
  if (!back || back !== r.token) throw new Error("token did not round-trip through SecureStore");
  return "token persisted, account=" + r.account.name;
});
await t("loadAccount() returns masked fields only", async () => {
  const a = await loadAccount();
  if (!a) throw new Error("no cached account");
  // Masking uses the bullet character, not an asterisk.
  const masked = /[\u2022*]/.test(String(a.cnic || ""));
  if (a.cnic && !masked) throw new Error("CNIC is NOT masked: " + a.cnic);
  if (String(a.cnic || "").includes("1234567")) throw new Error("plaintext CNIC leaked into cache");
  return `cnic=${a.cnic} phone=${a.phone}`;
});

line("\n[3] Authenticated endpoints (bearer header built by client.js)");
await t("me()", async () => {
  const r = await api.me();
  if (!r.account) throw new Error("bearer token was not accepted");
  return r.account.name + " / " + r.account.role;
});
await t("state()", async () => {
  const r = await api.state();
  return `${r.state.devices.length} devices, ${r.state.cases.length} cases, ${(r.state.notifications?.[r.state.accounts[0].id] || []).length} notifications`;
});
await t("totpStatus()", async () => "enrolled=" + (await api.totpStatus()).enrolled);
await t("trustedContacts()", async () => (await api.trustedContacts()).contacts.length + " contact(s)");
await t("sessions()", async () => {
  const r = await api.sessions();
  const cur = r.sessions.filter((s) => s.current).length;
  return `${r.sessions.length} active, ${cur} flagged as current`;
});
await t("kit()", async () => {
  const r = await api.kit();
  return r.filename + " (" + r.html.length + " bytes)";
});

line("\n[4] Theft card cache (offline path)");
await t("saveTheftCard/loadTheftCard", async () => {
  const st = await api.state();
  const devices = st.state.devices.map((d) => ({ nickname: d.nickname, model: d.model, imei: d.imei }));
  await saveTheftCard({ name: "Ali Farooq", devices, reportUrl: BASE + "/report" });
  const back = await loadTheftCard();
  if (!back || back.devices.length !== devices.length) throw new Error("card did not round-trip");
  return back.devices.length + " devices cached, savedAt set=" + !!back.savedAt;
});

line("\n[5] Error paths (must reject cleanly, never crash)");
await tErr("addDevice() with invalid IMEI", () => api.addDevice({ imei: "123", nickname: "bad" }));
await tErr("addDevice() with non-PTA-approved IMEI", () => api.addDevice({ imei: "012345678901237", nickname: "bad" }));
await tErr("emergencyDevices() unknown account", () => api.emergencyDevices("00000-0000000-0"));
await tErr("caseByRef() unknown reference", () => api.caseByRef("MM-0000-00000"));
await t("emergencyReport() unknown account returns ok:false (raw)", async () => {
  const out = await api.emergencyReport({ identifier: "00000-0000000-0", pin: "000000", password: "x", deviceId: 1 });
  if (out.ok !== false) throw new Error("expected ok:false");
  return `"${out.error.slice(0, 48)}"`;
});
await tErr("unreachable server surfaces a clear message", async () => {
  await setApiBase("http://127.0.0.1:59999");
  try { await api.demoAccounts(); } finally { await setApiBase(BASE); }
});

line("\n[6] Dev-host auto-detection (src/config.js)");
// The bug this guards: under the New Architecture (newArchEnabled: true) the
// legacy NativeModules registry is gone, so scriptURL is undefined. Detection
// must come from expo-constants, or a real handset silently falls back to the
// emulator address 10.0.2.2 and cannot reach the server at all.
await t("derives the API base from Expo's hostUri (New Architecture)", async () => {
  const { base } = await probeBase({ TEST_HOST_URI: "192.168.18.204:8081", TEST_SCRIPT_URL: "" });
  if (base !== "http://192.168.18.204:3000") throw new Error("got " + base);
  return base;
});
await t("derives it from debuggerHost when hostUri is absent", async () => {
  const { base } = await probeBase({ TEST_DEBUGGER_HOST: "192.168.18.204:8081", TEST_SCRIPT_URL: "" });
  if (base !== "http://192.168.18.204:3000") throw new Error("got " + base);
  return base;
});
await t("still derives it from the Metro bundle URL on older runtimes", async () => {
  const { base } = await probeBase({ TEST_SCRIPT_URL: "http://10.236.12.251:8081/index.bundle?platform=android" });
  if (base !== "http://10.236.12.251:3000") throw new Error("got " + base);
  return base;
});
await t("prefers Expo's host over a stale bundle URL", async () => {
  const { base } = await probeBase({
    TEST_HOST_URI: "192.168.18.204:8081",
    TEST_SCRIPT_URL: "http://10.236.12.251:8081/index.bundle",
  });
  if (base !== "http://192.168.18.204:3000") throw new Error("got " + base);
  return base;
});
await t("ignores a localhost host and falls back", async () => {
  const { base } = await probeBase({ TEST_HOST_URI: "localhost:8081", TEST_SCRIPT_URL: "", TEST_PLATFORM: "android" });
  if (base !== "http://10.0.2.2:3000") throw new Error("got " + base);
  return base;
});
await t("falls back to localhost on iOS with nothing to go on", async () => {
  const { base } = await probeBase({ TEST_SCRIPT_URL: "", TEST_PLATFORM: "ios" });
  if (base !== "http://localhost:3000") throw new Error("got " + base);
  return base;
});

line("\n[7] Sign-out");
await t("signOut() clears token, keeps theft card", async () => {
  await api.logout();
  await signOut();
  const tok = await getToken();
  const card = await loadTheftCard();
  if (tok) throw new Error("token still present after signOut");
  if (!card) throw new Error("theft card was wrongly deleted");
  return "token cleared, card retained (by design)";
});

line("\n" + "=".repeat(62));
line(`RESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
