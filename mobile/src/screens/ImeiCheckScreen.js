import React, { useState } from "react";
import { Screen, Card, Title, Body, Heading, Field, Button, Banner, Mono } from "../components/ui";
import { api, ApiError } from "../api/client";
import { imeiError, luhnOk, groupImei, IMEI_HELP } from "../security/imei";

// Public lookup. Rate-limited server-side and answered in a constant shape so
// it cannot be used to enumerate which IMEIs exist.
export default function ImeiCheckScreen() {
  const [imei, setImei] = useState("");
  const [res, setRes] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const clean = imei.replace(/\D/g, "");
  const localError = imeiError(imei);

  async function check() {
    setError(null);
    setRes(null);
    setBusy(true);
    try {
      const r = await api.imeiCheck(clean);
      setRes(r);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Lookup failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen>
      <Title>Check an IMEI</Title>
      <Body muted>Use this before buying a second-hand phone.</Body>

      <Card>
        <Field
          label="IMEI (15 digits)"
          value={imei}
          onChangeText={setImei}
          keyboardType="number-pad"
          placeholder="3567 8901 2345 678"
          maxLength={19}
          hint={IMEI_HELP}
          error={localError}
        />
        <Button title="Check status" onPress={check} busy={busy} disabled={!luhnOk(clean)} />
        {error ? <Banner tone="danger" title="Could not check">{error}</Banner> : null}
      </Card>

      {res ? (
        <Card>
          <Heading>{res.blocked ? "Reported stolen" : "Not reported stolen"}</Heading>
          <Mono>{groupImei(clean)}</Mono>
          <Banner tone={res.blocked ? "danger" : "ok"}>
            {res.blocked
              ? "This IMEI is recorded as blocked in Mahfooz. Do not buy this handset."
              : "No block is recorded in Mahfooz. This is not a guarantee: coverage is opt-in, so a stolen phone that was never registered here will also show as clear."}
          </Banner>
        </Card>
      ) : null}

      <Banner tone="info" title="What a clear result does not prove">
        Mahfooz only knows about devices registered with it, and an IMEI can be rewritten in a
        repair shop. Treat this as one signal, not proof.
      </Banner>
    </Screen>
  );
}
