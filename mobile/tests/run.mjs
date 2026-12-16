// API-contract test for the mobile app.
//
// It runs the app's REAL src/api/client.js, src/config.js and
// src/store/session.js against a live Mahfooz server. Only the three native
// modules (SecureStore, AsyncStorage, react-native Platform) are replaced with
// in-memory stubs from ./stubs — every line of request building, bearer-token
// handling, 429 lockout handling and error mapping is the shipped code.
//
//   cd mobile && node tests/run.mjs                 (expects http://localhost:3000)
//   BASE=http://10.0.2.2:3000 node tests/run.mjs
//
// Read-only and negative tests only: it never blocks a device or opens a case.
import { readFileSync, writeFileSync, mkdirSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const src = join(here, "..", "src");
const out = join(here, "_build");

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });

const REWRITES = [
  [/from "@react-native-async-storage\/async-storage"/g, 'from "../stubs/async-storage.js"'],
  [/from "expo-secure-store"/g, 'from "../stubs/secure-store.js"'],
  [/from "expo-constants"/g, 'from "../stubs/expo-constants.js"'],
  [/from "react-native"/g, 'from "../stubs/react-native.js"'],
  [/from "\.\.\/config"/g, 'from "./config.js"'],
  [/from "\.\.\/store\/session"/g, 'from "./session.js"'],
];

for (const [from, to] of [
  [join(src, "api", "client.js"), "client.js"],
  [join(src, "config.js"), "config.js"],
  [join(src, "store", "session.js"), "session.js"],
]) {
  let code = readFileSync(from, "utf8");
  for (const [re, rep] of REWRITES) code = code.replace(re, rep);
  writeFileSync(join(out, to), code);
}

writeFileSync(join(out, "package.json"), JSON.stringify({ type: "module" }));
await import(pathToFileURL(join(here, "contract.test.mjs")).href);
