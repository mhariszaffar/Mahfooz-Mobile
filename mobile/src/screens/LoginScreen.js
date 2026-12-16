import React, { useState, useEffect } from "react";
import { View } from "react-native";
import { Screen, Card, Title, Body, Field, Button, Banner, Divider, Row, Pill } from "../components/ui";
import { api, ApiError } from "../api/client";
import { setToken, saveAccount } from "../store/session";
import { NEVER_ASKS } from "../config";
import { getAttestation, describeAttestation } from "../security/attestation";
import { S } from "../theme";

export default function LoginScreen({ navigation, onSignedIn }) {
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [att, setAtt] = useState(null);
  const [demo, setDemo] = useState([]);

  useEffect(() => {
    getAttestation().then(setAtt).catch(() => {});
    api.demoAccounts().then((r) => setDemo(r.citizens || [])).catch(() => setDemo([]));
  }, []);

  async function doLogin() {
    setError(null);
    if (!identifier.trim() || !password) {
      setError("Enter your CNIC or phone number, and your password.");
      return;
    }
    setBusy(true);
    try {
      const r = await api.login(identifier.trim(), password);
      await setToken(r.token);
      await saveAccount(r.account);
      setPassword(""); // never keep the password in memory longer than needed
      onSignedIn(r.account);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Sign in failed.");
    } finally {
      setBusy(false);
    }
  }

  async function doDemo(id) {
    setBusy(true);
    setError(null);
    try {
      const r = await api.demoLogin(id);
      await setToken(r.token);
      await saveAccount(r.account);
      onSignedIn(r.account);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Demo sign in failed.");
    } finally {
      setBusy(false);
    }
  }

  const a = describeAttestation(att);

  return (
    <Screen>
      <View style={{ height: S.lg }} />
      <Title>Mahfooz Mobile</Title>
      <Body muted>
        Register your devices before anything happens, and keep what you need to report a theft.
      </Body>

      <Card>
        <Field
          label="CNIC or phone number"
          value={identifier}
          onChangeText={setIdentifier}
          placeholder="00000-0000000-0"
          keyboardType="default"
          hint="The CNIC or number you registered with."
        />
        <Field
          label="Password"
          value={password}
          onChangeText={setPassword}
          secure
          placeholder="Your account password"
        />
        {error ? <Banner tone="danger" title="Could not sign in">{error}</Banner> : null}
        <Button title="Sign in" onPress={doLogin} busy={busy} />
        <Button
          title="Report a stolen phone instead"
          variant="ghost"
          onPress={() => navigation.navigate("Report")}
        />
      </Card>

      <Banner tone="warn" title="Mahfooz never asks for your PIN">{NEVER_ASKS}</Banner>

      {att ? (
        <Card>
          <Row>
            <Body style={{ flex: 1, fontWeight: "600" }}>This device</Body>
            <Pill text={a.label} tone={a.good ? "ok" : "warn"} />
          </Row>
          <Body muted style={{ fontSize: 12 }}>{a.detail}</Body>
        </Card>
      ) : null}

      {demo.length ? (
        <Card>
          <Body style={{ fontWeight: "700" }}>Demo accounts</Body>
          <Body muted style={{ fontSize: 12 }}>
            For marking and demonstration only. Signs in without a password.
          </Body>
          <Divider />
          {demo.slice(0, 4).map((d) => (
            <Button key={d.id} title={d.name} variant="ghost" onPress={() => doDemo(d.id)} busy={busy} />
          ))}
        </Card>
      ) : null}

      <Button title="Server address" variant="ghost" onPress={() => navigation.navigate("Server")} />
    </Screen>
  );
}
