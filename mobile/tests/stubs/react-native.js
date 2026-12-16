// Stub for the parts of react-native that config.js touches.
// TEST_SCRIPT_URL lets a test simulate the Metro bundle URL that a real
// device would report, so the LAN auto-detection can be asserted.
export const Platform = { OS: process.env.TEST_PLATFORM || "android" };
export const NativeModules = {
  SourceCode: { scriptURL: process.env.TEST_SCRIPT_URL || "" },
};
