// One palette, light and dark. Kept deliberately small.
import { useColorScheme } from "react-native";

const light = {
  bg: "#F4F6F9", card: "#FFFFFF", border: "#DCE1E8",
  text: "#0B1F33", muted: "#5A6B7D", accent: "#12507E",
  ok: "#1B7F4B", warn: "#9A6700", danger: "#B3261E",
  okBg: "#E6F4EC", warnBg: "#FFF6E0", dangerBg: "#FDECEA", accentBg: "#E8F1F8",
  onAccent: "#FFFFFF",
};

const dark = {
  bg: "#0B1420", card: "#13202E", border: "#24384B",
  text: "#E8EDF2", muted: "#9FB0C0", accent: "#5FA9E0",
  ok: "#4ED18B", warn: "#E8B341", danger: "#FF8A80",
  okBg: "#11291D", warnBg: "#2B2412", dangerBg: "#2B1714", accentBg: "#15293A",
  onAccent: "#07131F",
};

export function useTheme() {
  return useColorScheme() === "dark" ? dark : light;
}

export const S = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 };
export const R = { sm: 8, md: 12, lg: 16 };
