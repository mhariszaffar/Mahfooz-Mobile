import React, { useState, useCallback } from "react";
import { RefreshControl, ScrollView, View } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import {
  Card, Title, Heading, Body, Button, Banner, Row, Pill, Divider, CheckRow, Loading,
} from "../components/ui";
import { api, ApiError } from "../api/client";
import { getScreenLockState, canUseBiometrics, LOCK } from "../security/biometrics";
import { getAttestation, describeAttestation } from "../security/attestation";
import { getPrefs, setPref, loadTheftCard, saveTheftCard } from "../store/session";
import { NEVER_ASKS } from "../config";
import { useTheme, S } from "../theme";

// The readiness checklist: the app's main job.
//
// The paper's finding was that victims discover their gaps at the worst
// possible moment. Everything here is checked and fixed BEFORE a theft.
export default function DashboardScreen({ navigation, account }) {
  const t = useTheme();
  const [state, setState] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const [lock, bio, att, prefs, card] = await Promise.all([
        getScreenLockState(), canUseBiometrics(), getAttestation(), getPrefs(), loadTheftCard(),
      ]);

      // Server-side facts. Each is optional: a failure on one must not blank
      // the whole screen, so they resolve independently.
      const [st, totp, contacts] = await Promise.all([
        api.state().catch(() => null),
        api.totpStatus().catch(() => null),
        api.trustedContacts().catch(() => null),
      ]);

      const devices = (st && st.state && st.state.devices) || (st && st.devices) || [];
      setState({
        lock, bio, att, prefs, card,
        devices,
        totpEnrolled: !!(totp && totp.enrolled),
        contacts: (contacts && (contacts.contacts || contacts.trustedContacts)) || [],
        serverReachable: !!st,
      });
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Could not load your readiness.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  if (loading) return <Loading label="Checking your readiness\u2026" />;

  const s = state || {};
  const a = describeAttestation(s.att);
  const noScreenLock = s.lock === LOCK.NONE;
  const blocked = (s.devices || []).filter((d) => d.status === "blocked" || d.status === "temp_blocked");

  const items = [
    {
      done: !noScreenLock,
      tone: noScreenLock ? "danger" : undefined,
      title: "Screen lock set on this phone",
      detail: noScreenLock
        ? "No screen lock. Your phone's encryption protects almost nothing if it is stolen. Set a PIN or biometric in system Settings."
        : s.lock === LOCK.BIOMETRIC
        ? "Biometric lock active \u2014 device encryption is meaningful."
        : "Passcode lock active.",
    },
    {
      done: !!(s.prefs && s.prefs.appLock),
      title: "Mahfooz app lock enabled",
      detail: s.bio
        ? "Requires your fingerprint or face to open the app."
        : "No biometric enrolled on this phone, so app lock is unavailable.",
      actionLabel: s.bio ? (s.prefs && s.prefs.appLock ? "Turn off" : "Turn on") : null,
      onPress: s.bio
        ? async () => { await setPref("appLock", !(s.prefs && s.prefs.appLock)); load(); }
        : null,
    },
    {
      done: (s.devices || []).length > 0,
      title: "At least one device registered",
      detail: (s.devices || []).length
        ? `${s.devices.length} device(s) registered. Only registered devices can be reported.`
        : "Coverage is opt-in: an unregistered phone cannot be reported at all.",
      actionLabel: "Devices",
      onPress: () => navigation.navigate("Devices"),
    },
    {
      done: !!s.totpEnrolled,
      title: "Two-factor authentication enrolled",
      detail: s.totpEnrolled
        ? "An authenticator code is required to unblock a device."
        : "Without it your account is password-only. Enrol in an authenticator app \u2014 not only in this app, which may be the phone that gets stolen.",
      actionLabel: s.totpEnrolled ? null : "Set up",
      onPress: s.totpEnrolled ? null : () => navigation.navigate("Security"),
    },
    {
      done: (s.contacts || []).length > 0,
      title: "Trusted contact added",
      detail: (s.contacts || []).length
        ? "Someone can raise a report for you if you cannot."
        : "A trusted contact can report for you. Their report never auto-blocks \u2014 it opens a reviewed case.",
      actionLabel: "Security",
      onPress: () => navigation.navigate("Security"),
    },
    {
      done: !!s.card,
      title: "Offline theft card saved",
      detail: s.card
        ? "Your IMEIs are readable on this phone without a network \u2014 and printable."
        : "Your IMEI lives inside the phone you may lose. Save the card now.",
      actionLabel: "Open",
      onPress: () => navigation.navigate("TheftCard"),
    },
    {
      done: !!(s.prefs && s.prefs.pinRehearsedAt),
      title: "Emergency PIN rehearsed",
      detail: s.prefs && s.prefs.pinRehearsedAt
        ? "Last recalled on " + new Date(s.prefs.pinRehearsedAt).toLocaleDateString() + "."
        : "The PIN is never stored on this phone, by design. Recall it from memory now, while it is easy.",
      actionLabel: "I recalled it",
      onPress: async () => { await setPref("pinRehearsedAt", Date.now()); load(); },
    },
  ];

  const doneCount = items.filter((i) => i.done).length;
  const tone = doneCount === items.length ? "ok" : noScreenLock ? "danger" : "warn";

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: t.bg }}
      contentContainerStyle={{ padding: S.lg, gap: S.md, paddingBottom: S.xxl }}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={t.accent} />
      }
    >
      <View>
        <Title>{account ? "Hello, " + String(account.name).split(" ")[0] : "Readiness"}</Title>
        <Body muted>Get ready before anything happens.</Body>
      </View>

      {error ? <Banner tone="warn" title="Partly offline">{error}</Banner> : null}

      {blocked.length ? (
        <Banner tone="danger" title={blocked.length + " device(s) currently blocked"}>
          A blocked device cannot be edited or deleted. Open Devices to see the case.
        </Banner>
      ) : null}

      <Card>
        <Row>
          <Heading>Readiness</Heading>
          <View style={{ flex: 1 }} />
          <Pill text={doneCount + " of " + items.length} tone={tone} />
        </Row>
        <View style={{ height: 8, backgroundColor: t.border, borderRadius: 4, overflow: "hidden" }}>
          <View
            style={{
              width: `${Math.round((doneCount / items.length) * 100)}%`,
              backgroundColor: tone === "ok" ? t.ok : tone === "danger" ? t.danger : t.warn,
              height: "100%",
            }}
          />
        </View>
        <Divider />
        {items.map((i, n) => (
          <View key={n}>
            <CheckRow {...i} />
            {n < items.length - 1 ? <Divider /> : null}
          </View>
        ))}
      </Card>

      <Card>
        <Row>
          <Heading>This device</Heading>
          <View style={{ flex: 1 }} />
          <Pill text={a.label} tone={a.good ? "ok" : "warn"} />
        </Row>
        <Body muted style={{ fontSize: 12 }}>{a.detail}</Body>
        <Body muted style={{ fontSize: 12 }}>
          The device key is independent of the IMEI, so it still identifies this handset even if an
          IMEI is rewritten.
        </Body>
      </Card>

      <Banner tone="warn" title="Mahfooz never asks for your PIN">{NEVER_ASKS}</Banner>

      <Button title="Report a stolen phone" variant="danger" onPress={() => navigation.navigate("Report")} />
      <Button title="Save / view offline theft card" variant="ghost" onPress={() => navigation.navigate("TheftCard")} />
    </ScrollView>
  );
}
