const mem = new Map();
export const WHEN_UNLOCKED_THIS_DEVICE_ONLY = "wu-tdo";
export async function setItemAsync(k, v) { mem.set(k, String(v)); }
export async function getItemAsync(k) { return mem.has(k) ? mem.get(k) : null; }
export async function deleteItemAsync(k) { mem.delete(k); }
