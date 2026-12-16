import React, { useState } from "react";
import { Screen, Card, Title, Body, Field, Button, Banner, Mono } from "../components/ui";
import { api, ApiError } from "../api/client";
import { imeiError, luhnOk, groupImei, IMEI_HELP } from "../security/imei";

export default function AddDeviceScreen({ navigation }) {
  const [imei, setImei] = useState("");
  const [nickname, setNickname] = useState("");
  const [brand, setBrand] = useState("");
  const [model, setModel] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const clean = imei.replace(/\D/g, "");
  const localError = imeiError(imei);
  const ready = luhnOk(clean);

  async function submit() {
    setError(null);
    setBusy(true);
    try {
      await api.addDevice({ imei: clean, nickname: nickname.trim() || "My Device", brand: brand.trim(), model: model.trim() });
      navigation.goBack();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Could not register this device.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen>
      <Title>Register a device</Title>
      <Body muted>
        The IMEI must be a PTA type-approved number. The app cannot read it for you \u2014 Android has
        blocked that for apps since Android 10, and iOS has never allowed it \u2014 so type it in.
      </Body>

      <Card>
        <Field
          label="IMEI (15 digits)"
          value={imei}
          onChangeText={setImei}
          placeholder="3567 8901 2345 678"
          keyboardType="number-pad"
          maxLength={19}
          hint={IMEI_HELP}
          error={localError}
        />
        {clean.length === 15 && !localError ? <Mono>{groupImei(clean)}</Mono> : null}
        <Field label="Nickname" value={nickname} onChangeText={setNickname} placeholder="My phone" autoCapitalize="sentences" />
        <Field label="Brand" value={brand} onChangeText={setBrand} placeholder="Samsung" autoCapitalize="words" />
        <Field label="Model" value={model} onChangeText={setModel} placeholder="Galaxy A54" autoCapitalize="words" />
        {error ? <Banner tone="danger" title="Not registered">{error}</Banner> : null}
        <Button title="Register device" onPress={submit} busy={busy} disabled={!ready} />
      </Card>

      <Banner tone="info" title="Why the IMEI is only a claim">
        An IMEI lives in rewritable modem firmware and can be reflashed in a repair shop. Mahfooz
        therefore also records a keystore-backed device key, which an IMEI rewrite does not change.
      </Banner>
    </Screen>
  );
}
