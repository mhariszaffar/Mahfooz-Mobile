// Stub for expo-constants, matching the shape config.js reads.
// TEST_HOST_URI simulates what Expo Go reports as the Metro host on a real
// handset (for example "192.168.18.204:8081"), so the LAN auto-detection of
// the API base can be asserted without a device.
export default {
  expoConfig: process.env.TEST_HOST_URI ? { hostUri: process.env.TEST_HOST_URI } : {},
  expoGoConfig: process.env.TEST_DEBUGGER_HOST
    ? { debuggerHost: process.env.TEST_DEBUGGER_HOST }
    : null,
};
