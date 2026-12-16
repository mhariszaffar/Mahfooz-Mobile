import React, { useEffect, useState } from "react";
import { Screen, Card, Title, Body, Heading, Field, Button, Banner, Mono } from "../components/ui";
import { getApiBase, setApiBase, clearApiBase, detectionReport, detectApiBase, DEFAULT_API_BASE } from "../config";
import { api } from "../api/client";

// A phone is not the machine running the server, so the base URL has to be
// editable. This is the single most common reason a demo fails.
export default function ServerScreen({ navigation }) {
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [state, setState] = useState(null);
  const [report, setReport] = useState(null);

  useEffect(() => {
    getApiBase().then(setUrl);
    try { setReport(detectionReport()); } catch { setReport(null); }
  }, []);

  async function useDetected() {
    const d = detectApiBase();
    if (!d) {
      setState({ ok: false, text: "Nothing to detect. Enter the address by hand." });
      return;
    }
    setUrl(d);
    setState(null);
  }

  async function reset() {
    const v = await clearApiBase();
    setUrl(v);
    setState(null);
  }

  async function saveAndTest() {
    setBusy(true);
    setState(null);
    await setApiBase(url);
    try {
      await api.demoAccounts();
      setState({ ok: true, text: "Connected. The server answered." });
    } catch (e) {
      setState({ ok: false, text: e.message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen>
      <Title>Server address</Title>
      <Card>
        <Field
          label="Base URL"
          value={url}
          onChangeText={setUrl}
          placeholder={DEFAULT_API_BASE}
          keyboardType="url"
          hint="No trailing slash."
        />
        <Button title="Save and test" onPress={saveAndTest} busy={busy} />
        <Button title="Use detected address" onPress={useDetected} variant="ghost" />
        <Button title="Forget saved address" onPress={reset} variant="ghost" />
        {state ? (
          <Banner tone={state.ok ? "ok" : "danger"} title={state.ok ? "Reachable" : "Not reachable"}>
            {state.text}
          </Banner>
        ) : null}
      </Card>

      <Card>
        <Heading>What the app detected</Heading>
        <Body muted style={{ fontSize: 12 }}>
          If "Detected" below is empty or wrong, the saved address above is what the app will use.
        </Body>
        <Body muted style={{ fontSize: 13, marginTop: 8 }}>Detected</Body>
        <Mono style={{ fontSize: 13 }}>{(report && report.detected) || "(nothing detected)"}</Mono>
        <Body muted style={{ fontSize: 13 }}>Expo hostUri</Body>
        <Mono style={{ fontSize: 12 }}>{(report && report.hostUri) || "(none)"}</Mono>
        <Body muted style={{ fontSize: 13 }}>Expo debuggerHost</Body>
        <Mono style={{ fontSize: 12 }}>{(report && report.debuggerHost) || "(none)"}</Mono>
        <Body muted style={{ fontSize: 13 }}>Metro scriptURL</Body>
        <Mono style={{ fontSize: 12 }}>{(report && report.scriptURL) || "(none)"}</Mono>
      </Card>

      <Card>
        <Heading>Which address to use</Heading>
        <Body muted style={{ fontSize: 13 }}>Android emulator</Body>
        <Mono style={{ fontSize: 13 }}>http://10.0.2.2:3000</Mono>
        <Body muted style={{ fontSize: 13 }}>iOS simulator</Body>
        <Mono style={{ fontSize: 13 }}>http://localhost:3000</Mono>
        <Body muted style={{ fontSize: 13 }}>Physical phone (same Wi-Fi)</Body>
        <Mono style={{ fontSize: 13 }}>http://YOUR-PC-IP:3000</Mono>
        <Body muted style={{ fontSize: 12 }}>
          On Windows, run ipconfig and use the IPv4 address of your Wi-Fi adapter.
        </Body>
      </Card>

      <Banner tone="warn" title="Plain HTTP is for the lab only">
        The app talks to the demo server over HTTP. A real deployment must be HTTPS, or the bearer
        token and password travel in clear text on the network.
      </Banner>
    </Screen>
  );
}
