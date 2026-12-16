import React, { useEffect, useState, useCallback } from "react";
import { View } from "react-native";
import { Screen, Card, Title, Body, Button, Banner } from "../components/ui";
import { unlock, describeBiometrics } from "../security/biometrics";
import { S } from "../theme";

// The app-lock gate. It protects the device list, case history and theft card
// from someone who picks up an already-unlocked phone.
export default function LockScreen({ onUnlocked, onSignOut }) {
  const [failed, setFailed] = useState(false);
  const [kind, setKind] = useState("Device lock");
  const [busy, setBusy] = useState(false);

  const attempt = useCallback(async () => {
    setBusy(true);
    const r = await unlock("Unlock Mahfooz");
    setBusy(false);
    if (r.ok) onUnlocked();
    else setFailed(true);
  }, [onUnlocked]);

  useEffect(() => {
    describeBiometrics().then(setKind);
    attempt();
  }, [attempt]);

  return (
    <Screen scroll={false}>
      <View style={{ flex: 1, justifyContent: "center", gap: S.lg }}>
        <Title>Mahfooz is locked</Title>
        <Card>
          <Body>Unlock with {kind.toLowerCase()} to see your devices and cases.</Body>
          {failed ? (
            <Banner tone="warn" title="Not unlocked">
              Authentication was cancelled or did not match. You can try again, or sign out.
            </Banner>
          ) : null}
          <Button title={"Unlock with " + kind.toLowerCase()} onPress={attempt} busy={busy} />
          <Button title="Sign out" variant="ghost" onPress={onSignOut} />
        </Card>
      </View>
    </Screen>
  );
}
