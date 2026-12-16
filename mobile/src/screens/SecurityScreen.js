import React, { useState, useCallback } from "react";
import { ScrollView, View, Switch } from "react-native";
import * as Clipboard from "expo-clipboard";
import { useFocusEffect } from "@react-navigation/native";
import {
  Card, Title, Body, Heading, Field, Button, Banner, Row, Pill, Divider, Mono, Loading,
} from "../components/ui";
import { api, ApiError } from "../api/client";
import { getScreenLockState, canUseBiometrics, LOCK, describeBiometrics } from "../security/biometrics";
import { getDeviceKeyFingerprint } from "../security/deviceKey";
import { getPrefs, setPref, signOut } from "../store/session";
import { useTheme, S } from "../theme";

export default function SecurityScreen({ navigation, onSignedOut }) {
  const t = useTheme();
  const [d, setD] = useState(null);
  const [totpCode, setTotpCode] = useState("");
  const [enrol, setEnrol] = useState(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const [err, setErr] = useState(null);

  const load = useCallback(async () => {
    const [lock, bio, bioKind, fp, prefs] = await Promise.all([
      getScreenLockState(), canUseBiometrics(), describeBiometrics(), getDeviceKeyFingerprint(), getPrefs(),
    ]);
    const [totp, sessions, contacts] = await Promise.all([
      api.totpStatus().catch(() => null),
      api.sessions().catch(() => null),
      api.trustedContacts().catch(() => null),
    ]);
    setD({
      lock, bio, bioKind, fp, prefs,
      totpEnrolled: !!(totp && totp.enrolled),
      sessions: (sessions && sessions.sessions) || [],
      contacts: (contacts && contacts.contacts) || [],
    });
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  if (!d) return <Loading label="Loading security\u2026" />;

  async function beginTotp() {
    setErr(null); setMsg(null); setBusy(true);
    try { setEnrol(await api.totpBegin()); }
    catch (e) { setErr(e instanceof ApiError ? e.message : "Could not start enrolment."); }
    finally { setBusy(false); }
  }

  async function confirmTotp() {
    setErr(null); setBusy(true);
    try {
      await api.totpConfirm(totpCode.trim());
      setEnrol(null); setTotpCode(""); setMsg("Two-factor authentication is on.");
      load();
    } catch (e) { setErr(e instanceof ApiError ? e.message : "That code did not match."); }
    finally { setBusy(false); }
  }

  async function revokeOthers() {
    setErr(null); setBusy(true);
    try { await api.revokeOtherSessions(); setMsg("Other sessions signed out."); load(); }
    catch (e) { setErr(e instanceof ApiError ? e.message : "Could not revoke sessions."); }
    finally { setBusy(false); }
  }

  const noLock = d.lock === LOCK.NONE;

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: t.bg }}
      contentContainerStyle={{ padding: S.lg, gap: S.md, paddingBottom: S.xxl }}
    >
      <Title>Security</Title>
      {msg ? <Banner tone="ok">{msg}</Banner> : null}
      {err ? <Banner tone="danger" title="Problem">{err}</Banner> : null}

      {noLock ? (
        <Banner tone="danger" title="This phone has no screen lock">
          Android and iOS already encrypt the device, but that encryption only protects a phone that
          is locked. Set a PIN, pattern or biometric in your system Settings \u2014 no app can do this
          for you.
        </Banner>
      ) : null}

      <Card>
        <Heading>App lock</Heading>
        <Row>
          <Body style={{ flex: 1 }}>
            {d.bio ? "Require " + d.bioKind.toLowerCase() + " to open Mahfooz" : "No biometric enrolled on this phone"}
          </Body>
          <Switch
            value={!!d.prefs.appLock}
            disabled={!d.bio}
            onValueChange={async (v) => { await setPref("appLock", v); load(); }}
          />
        </Row>
        <Body muted style={{ fontSize: 12 }}>
          Stops someone who picks up an already-unlocked phone from reading your device list,
          case history and theft card.
        </Body>
      </Card>

      <Card>
        <Row>
          <Heading>Two-factor authentication</Heading>
          <View style={{ flex: 1 }} />
          <Pill text={d.totpEnrolled ? "on" : "off"} tone={d.totpEnrolled ? "ok" : "warn"} />
        </Row>
        {d.totpEnrolled ? (
          <Body muted style={{ fontSize: 12 }}>
            An authenticator code is required to unblock a device or change your PIN.
          </Body>
        ) : enrol ? (
          <>
            <Banner tone="warn" title="Put this in a separate authenticator app">
              Do not rely on an authenticator that lives only on this phone. If this handset is the
              one that gets stolen, that code goes with it \u2014 which is the exact failure Mahfooz
              exists to avoid.
            </Banner>
            <Body muted style={{ fontSize: 12 }}>Setup key</Body>
            <Mono>{enrol.secret}</Mono>
            <Button
              title="Copy setup key"
              variant="ghost"
              onPress={async () => { await Clipboard.setStringAsync(enrol.secret); setMsg("Copied."); }}
            />
            <Divider />
            <Field
              label="6-digit code from your authenticator"
              value={totpCode}
              onChangeText={setTotpCode}
              keyboardType="number-pad"
              maxLength={6}
              placeholder="000000"
            />
            <Button title="Confirm and turn on" onPress={confirmTotp} busy={busy} />
          </>
        ) : (
          <>
            <Body muted style={{ fontSize: 12 }}>
              Without it your account is password-only.
            </Body>
            <Button title="Set up two-factor" onPress={beginTotp} busy={busy} />
          </>
        )}
      </Card>

      <Card>
        <Heading>This device</Heading>
        <Body muted style={{ fontSize: 12 }}>Keystore device key</Body>
        <Mono>{d.fp}</Mono>
        <Body muted style={{ fontSize: 12 }}>
          Held in the platform keystore and independent of the IMEI, so rewriting an IMEI does not
          change it. It proves install continuity on this handset \u2014 it is not a platform
          attestation, and it does not verify whose CNIC was registered.
        </Body>
      </Card>

      <Card>
        <Heading>Trusted contacts</Heading>
        {d.contacts.length === 0 ? (
          <Body muted style={{ fontSize: 12 }}>
            None yet. A trusted contact can raise a report for you. Their report never blocks
            automatically \u2014 it opens a case for manual review and notifies you.
          </Body>
        ) : (
          d.contacts.map((c) => (
            <View key={c.id} style={{ marginTop: S.xs }}>
              <Body style={{ fontWeight: "600" }}>{c.name}</Body>
              <Body muted style={{ fontSize: 12 }}>{c.relationship} \u00b7 {c.phone}</Body>
            </View>
          ))
        )}
      </Card>

      <Card>
        <Heading>Active sessions</Heading>
        {d.sessions.map((s) => (
          <View key={s.id} style={{ marginTop: S.xs }}>
            <Row>
              <Body style={{ flex: 1, fontSize: 13 }}>{s.userAgent}</Body>
              {s.current ? <Pill text="this device" tone="ok" /> : null}
            </Row>
            <Body muted style={{ fontSize: 11 }}>
              {s.ip} \u00b7 {s.createdAt ? new Date(s.createdAt).toLocaleString() : ""}
            </Body>
          </View>
        ))}
        <Divider />
        <Button title="Sign out all other devices" variant="ghost" onPress={revokeOthers} busy={busy} />
      </Card>

      <Button title="Server address" variant="ghost" onPress={() => navigation.navigate("Server")} />
      <Button
        title="Sign out"
        variant="danger"
        onPress={async () => { await api.logout(); await signOut(); onSignedOut(); }}
      />
      <Body muted style={{ fontSize: 11, textAlign: "center" }}>
        Signing out keeps your offline theft card, on purpose.
      </Body>
    </ScrollView>
  );
}
