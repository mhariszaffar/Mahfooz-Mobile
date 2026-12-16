import React, { useState, useEffect } from "react";
import { View } from "react-native";
import { Screen, Card, Title, Body, Heading, Field, Button, Banner, Row, Pill, Divider, Mono } from "../components/ui";
import { api, ApiError } from "../api/client";
import { NEVER_ASKS } from "../config";
import { useTheme, S } from "../theme";

// Emergency reporting from a DIFFERENT device you still hold (a tablet, a
// second phone). This is the secondary path on purpose.
//
// The primary path stays the website, because a victim with nothing left
// borrows a stranger's handset and cannot install an app, sign in, or produce
// an authenticator code that was on the stolen phone. The app must never
// become the only way to report.
//
// Security notes:
//   * The Emergency PIN is held in component state only and wiped on submit and
//     on unmount. It is never written to SecureStore, AsyncStorage or a log.
//   * This screen deliberately requires NO session. The whole premise is that
//     the phone holding your credentials is gone.
//   * All checks (PIN, password, lockout, 4-signal risk engine, audit trail)
//     happen server-side in the same performEmergencyReport() the website uses.
export default function ReportScreen({ navigation }) {
  const t = useTheme();
  const [step, setStep] = useState(1);
  const [identifier, setIdentifier] = useState("");
  const [account, setAccount] = useState(null);
  const [devices, setDevices] = useState([]);
  const [deviceId, setDeviceId] = useState(null);
  const [phone, setPhone] = useState("");
  const [pin, setPin] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [lockedFor, setLockedFor] = useState(0);
  const [result, setResult] = useState(null);

  // Wipe secrets when this screen goes away.
  useEffect(() => () => { setPin(""); setPassword(""); }, []);

  useEffect(() => {
    if (lockedFor <= 0) return;
    const id = setInterval(() => setLockedFor((n) => (n > 0 ? n - 1 : 0)), 1000);
    return () => clearInterval(id);
  }, [lockedFor]);

  async function findAccount() {
    setError(null);
    if (!identifier.trim()) { setError("Enter the CNIC or phone number on the account."); return; }
    setBusy(true);
    try {
      const r = await api.emergencyDevices(identifier.trim());
      setAccount(r.account);
      setDevices((r.devices || []).filter((d) => d.selectable));
      setStep(2);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Could not look up that account.");
    } finally {
      setBusy(false);
    }
  }

  async function submit() {
    setError(null);
    if (!deviceId) { setError("Choose which device was stolen."); return; }
    if (!pin) { setError("Enter your Emergency PIN."); return; }
    if (!password) { setError("Enter your account password."); return; }
    setBusy(true);
    try {
      const out = await api.emergencyReport({
        identifier: identifier.trim(), pin, deviceId, phone: phone.trim(), password,
      });
      // Wipe both secrets the moment they leave this screen.
      setPin(""); setPassword("");
      if (out && out.ok === false) {
        setError(out.error || "The report was not accepted.");
        if (out.locked) setLockedFor(out.retryAfterSec || 60);
        return;
      }
      setResult(out);
      setStep(3);
    } catch (e) {
      setPin(""); setPassword("");
      if (e instanceof ApiError) {
        setError(e.message);
        if (e.locked) setLockedFor(e.retryAfterSec || 60);
      } else setError("The report could not be filed.");
    } finally {
      setBusy(false);
    }
  }

  // ---------- step 3: outcome ----------
  if (step === 3 && result) {
    const risk = result.risk || {};
    const tone = result.blocked ? "ok" : "warn";
    return (
      <Screen>
        <Title>{result.blocked ? "Device blocked" : "Report held for review"}</Title>

        <Card>
          <Row>
            <Heading>Reference</Heading>
            <View style={{ flex: 1 }} />
            <Pill text={String(risk.level || "?") + " risk"} tone={risk.level === "low" ? "ok" : risk.level === "medium" ? "warn" : "danger"} />
          </Row>
          <Mono>{result.caseObj && result.caseObj.ref}</Mono>
          <Body muted style={{ fontSize: 12 }}>
            Write this down. You need it to track the case and to collect the theft report.
          </Body>
          <Divider />
          <Body muted style={{ fontSize: 12 }}>
            Ownership signals matched: {risk.matches}/{risk.total}
          </Body>
        </Card>

        <Banner tone={tone} title={result.blocked ? "What blocking actually does" : "Why it was not blocked"}>
          {result.blocked
            ? "The device is recorded as blocked and its record is frozen. Be aware this is a registry state: a thief can have the IMEI rewritten in a repair shop, so do the steps below as well."
            : "Ownership signals were weak, so the report was held for a manual check rather than blocking automatically. That protects other people from a false report blocking their phone."}
        </Banner>

        {(result.guidance || []).map((g, i) => (
          <Card key={i}>
            <Heading>{g.title}</Heading>
            <Body muted>{g.body}</Body>
          </Card>
        ))}

        <Button
          title="Track this case"
          onPress={() => navigation.navigate("CaseStatus", { ref: result.caseObj && result.caseObj.ref })}
        />
        <Button title="Done" variant="ghost" onPress={() => navigation.goBack()} />
      </Screen>
    );
  }

  // ---------- steps 1-2 ----------
  return (
    <Screen>
      <Title>Report a stolen phone</Title>
      <Body muted>
        Use this from a device you still have. If you have nothing at all, open the Mahfooz website
        in any browser \u2014 it needs no app and no sign-in.
      </Body>

      <Banner tone="warn" title="Mahfooz never asks for your PIN">{NEVER_ASKS}</Banner>

      {step === 1 ? (
        <Card>
          <Heading>Step 1 of 2 \u2014 Find your account</Heading>
          <Field
            label="CNIC or registered phone number"
            value={identifier}
            onChangeText={setIdentifier}
            placeholder="00000-0000000-0"
            hint="Reporting from your own registered number strengthens the ownership check."
          />
          {error ? <Banner tone="danger" title="Not found">{error}</Banner> : null}
          <Button title="Continue" onPress={findAccount} busy={busy} />
        </Card>
      ) : null}

      {step === 2 ? (
        <>
          <Card>
            <Heading>Account</Heading>
            <Body>{account && account.name}</Body>
            <Body muted style={{ fontSize: 12 }}>
              {account && account.phone} \u00b7 {account && account.email}
            </Body>
          </Card>

          <Card>
            <Heading>Step 2 of 2 \u2014 Which device was stolen?</Heading>
            {devices.length === 0 ? (
              <Banner tone="warn" title="No reportable device">
                This account has no active device to report.
              </Banner>
            ) : null}
            {devices.map((d) => {
              const on = String(deviceId) === String(d.id);
              return (
                <View key={d.id} style={{ marginTop: S.xs }}>
                  <Button
                    title={(on ? "\u2713  " : "") + (d.nickname || "Device") + " \u2014 " + (d.model || "")}
                    variant={on ? "primary" : "ghost"}
                    onPress={() => setDeviceId(d.id)}
                  />
                  <Body muted style={{ fontSize: 11, marginTop: 2 }}>
                    {d.maskedImei}{d.shared ? "  \u00b7  shared device" : ""}
                  </Body>
                </View>
              );
            })}

            <Divider />
            <Field
              label="Your phone number"
              value={phone}
              onChangeText={setPhone}
              keyboardType="phone-pad"
              placeholder="03xx-xxxxxxx"
              hint="Matching the registered number adds an ownership signal."
            />
            <Field
              label="Emergency PIN"
              value={pin}
              onChangeText={setPin}
              secure
              keyboardType="number-pad"
              placeholder="Your memorised PIN"
              hint="Never stored on this phone. Typed here once and wiped when you leave."
            />
            <Field
              label="Account password"
              value={password}
              onChangeText={setPassword}
              secure
              placeholder="Your account password"
              hint="Both the PIN and the password are required, to stop a single leaked secret blocking a phone."
            />

            {error ? <Banner tone="danger" title="Not accepted">{error}</Banner> : null}
            {lockedFor > 0 ? (
              <Banner tone="danger" title="Temporarily locked">
                {`Too many failed attempts. Try again in ${lockedFor}s, or use PIN recovery on the website.`}
              </Banner>
            ) : null}

            <Button
              title="Report theft and block"
              variant="danger"
              onPress={submit}
              busy={busy}
              disabled={lockedFor > 0}
            />
            <Button title="Back" variant="ghost" onPress={() => { setStep(1); setError(null); }} />
          </Card>
        </>
      ) : null}
    </Screen>
  );
}
