import React, { useEffect, useState, useCallback, createContext, useContext } from "react";
import { Text, View, AppState } from "react-native";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { NavigationContainer, DefaultTheme, DarkTheme } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { useColorScheme } from "react-native";

import { api } from "./src/api/client";
import { getToken, loadAccount, saveAccount, signOut, getPrefs } from "./src/store/session";
import { canUseBiometrics } from "./src/security/biometrics";
import { useTheme } from "./src/theme";
import { Loading } from "./src/components/ui";

import LoginScreen from "./src/screens/LoginScreen";
import LockScreen from "./src/screens/LockScreen";
import DashboardScreen from "./src/screens/DashboardScreen";
import DevicesScreen from "./src/screens/DevicesScreen";
import AddDeviceScreen from "./src/screens/AddDeviceScreen";
import ReportScreen from "./src/screens/ReportScreen";
import CaseStatusScreen from "./src/screens/CaseStatusScreen";
import ImeiCheckScreen from "./src/screens/ImeiCheckScreen";
import SecurityScreen from "./src/screens/SecurityScreen";
import ServerScreen from "./src/screens/ServerScreen";
import TheftCardScreen from "./src/screens/TheftCardScreen";

const Stack = createNativeStackNavigator();
const Tabs = createBottomTabNavigator();
const AppCtx = createContext({});
export const useApp = () => useContext(AppCtx);

function TabIcon({ glyph, color }) {
  return <Text style={{ fontSize: 18, color }}>{glyph}</Text>;
}

function MainTabs() {
  const t = useTheme();
  const { account, onSignedOut } = useApp();
  return (
    <Tabs.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: t.card },
        headerTitleStyle: { color: t.text },
        tabBarStyle: { backgroundColor: t.card, borderTopColor: t.border },
        tabBarActiveTintColor: t.accent,
        tabBarInactiveTintColor: t.muted,
      }}
    >
      <Tabs.Screen
        name="Home"
        options={{ title: "Readiness", tabBarIcon: ({ color }) => <TabIcon glyph="\u2713" color={color} /> }}
      >
        {(p) => <DashboardScreen {...p} account={account} />}
      </Tabs.Screen>
      <Tabs.Screen
        name="Devices"
        component={DevicesScreen}
        options={{ tabBarIcon: ({ color }) => <TabIcon glyph="\u260E" color={color} /> }}
      />
      <Tabs.Screen
        name="Report"
        component={ReportScreen}
        options={{ title: "Report", tabBarIcon: ({ color }) => <TabIcon glyph="\u26A0" color={color} /> }}
      />
      <Tabs.Screen
        name="Check"
        component={ImeiCheckScreen}
        options={{ title: "IMEI", tabBarIcon: ({ color }) => <TabIcon glyph="\u2315" color={color} /> }}
      />
      <Tabs.Screen
        name="Security"
        options={{ tabBarIcon: ({ color }) => <TabIcon glyph="\u26BF" color={color} /> }}
      >
        {(p) => <SecurityScreen {...p} onSignedOut={onSignedOut} />}
      </Tabs.Screen>
    </Tabs.Navigator>
  );
}

export default function App() {
  const scheme = useColorScheme();
  const [booting, setBooting] = useState(true);
  const [account, setAccount] = useState(null);
  const [locked, setLocked] = useState(false);

  const bootstrap = useCallback(async () => {
    try {
      const token = await getToken();
      if (!token) { setAccount(null); return; }

      // Show the cached (masked) account immediately so the app is usable
      // offline, then confirm with the server.
      const cached = await loadAccount();
      if (cached) setAccount(cached);

      try {
        const r = await api.me();
        // /api/me answers { ok:true, account:null } when the bearer token is
        // no longer valid, so a null account means signed out.
        if (r && r.account) {
          setAccount(r.account);
          await saveAccount(r.account);
        } else if (!cached) {
          await signOut();
          setAccount(null);
        }
      } catch {
        // Offline: keep the cached account rather than locking the user out of
        // their own theft card.
      }

      const [prefs, bio] = await Promise.all([getPrefs(), canUseBiometrics()]);
      if (prefs.appLock && bio) setLocked(true);
    } finally {
      setBooting(false);
    }
  }, []);

  useEffect(() => { bootstrap(); }, [bootstrap]);

  // Re-lock when the app returns from the background.
  useEffect(() => {
    const sub = AppState.addEventListener("change", async (s) => {
      if (s !== "active") return;
      const [prefs, bio] = await Promise.all([getPrefs(), canUseBiometrics()]);
      if (prefs.appLock && bio && account) setLocked(true);
    });
    return () => sub.remove();
  }, [account]);

  const onSignedIn = useCallback((acc) => { setAccount(acc); setLocked(false); }, []);
  const onSignedOut = useCallback(async () => { await signOut(); setAccount(null); setLocked(false); }, []);

  const navTheme = scheme === "dark" ? DarkTheme : DefaultTheme;

  if (booting) {
    return (
      <SafeAreaProvider>
        <Loading label="Starting Mahfooz\u2026" />
      </SafeAreaProvider>
    );
  }

  return (
    <AppCtx.Provider value={{ account, onSignedIn, onSignedOut }}>
      <SafeAreaProvider>
        <StatusBar style={scheme === "dark" ? "light" : "dark"} />
        {account && locked ? (
          <LockScreen onUnlocked={() => setLocked(false)} onSignOut={onSignedOut} />
        ) : (
          <NavigationContainer theme={navTheme}>
            <Stack.Navigator>
              {!account ? (
                <>
                  <Stack.Screen name="Login" options={{ headerShown: false }}>
                    {(p) => <LoginScreen {...p} onSignedIn={onSignedIn} />}
                  </Stack.Screen>
                  <Stack.Screen name="Report" component={ReportScreen} options={{ title: "Report a theft" }} />
                  <Stack.Screen name="CaseStatus" component={CaseStatusScreen} options={{ title: "Case status" }} />
                  <Stack.Screen name="Server" component={ServerScreen} options={{ title: "Server" }} />
                </>
              ) : (
                <>
                  <Stack.Screen name="Tabs" component={MainTabs} options={{ headerShown: false }} />
                  <Stack.Screen name="AddDevice" component={AddDeviceScreen} options={{ title: "Register a device" }} />
                  <Stack.Screen name="TheftCard" component={TheftCardScreen} options={{ title: "Theft card" }} />
                  <Stack.Screen name="CaseStatus" component={CaseStatusScreen} options={{ title: "Case status" }} />
                  <Stack.Screen name="Server" component={ServerScreen} options={{ title: "Server" }} />
                </>
              )}
            </Stack.Navigator>
          </NavigationContainer>
        )}
      </SafeAreaProvider>
    </AppCtx.Provider>
  );
}
