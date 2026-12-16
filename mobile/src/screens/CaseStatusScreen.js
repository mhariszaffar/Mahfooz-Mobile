import React, { useEffect, useState, useCallback } from "react";
import { View } from "react-native";
import { Screen, Card, Title, Body, Heading, Field, Button, Banner, Row, Pill, Divider, Mono } from "../components/ui";
import { api, ApiError } from "../api/client";
import { groupImei } from "../security/imei";
import { S } from "../theme";

const RISK = { low: "ok", medium: "warn", high: "danger" };

export default function CaseStatusScreen({ route }) {
  const initial = (route && route.params && route.params.ref) || "";
  const [ref, setRef] = useState(initial);
  const [data, setData] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const look = useCallback(async (value) => {
    const r = String(value || "").trim();
    if (!r) { setError("Enter a case reference."); return; }
    setBusy(true);
    setError(null);
    try {
      setData(await api.caseByRef(r));
    } catch (e) {
      setData(null);
      setError(e instanceof ApiError ? e.message : "Could not load that case.");
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => { if (initial) look(initial); }, [initial, look]);

  const c = data && data.caseObj;
  const blocked = c && c.blockState && c.blockState !== "none";

  return (
    <Screen>
      <Title>Case status</Title>
      <Card>
        <Field label="Case reference" value={ref} onChangeText={setRef} placeholder="MM-2026-000123" autoCapitalize="characters" />
        {error ? <Banner tone="danger" title="Not found">{error}</Banner> : null}
        <Button title="Look up" onPress={() => look(ref)} busy={busy} />
      </Card>

      {c ? (
        <>
          <Card>
            <Row>
              <Heading>{blocked ? "Device blocked" : "Held for review"}</Heading>
              <View style={{ flex: 1 }} />
              <Pill text={(c.riskLevel || "?") + " risk"} tone={RISK[c.riskLevel] || "info"} />
            </Row>
            <Mono>{c.ref}</Mono>
            <Body muted style={{ fontSize: 12 }}>
              Opened {c.createdAt ? new Date(c.createdAt).toLocaleString() : ""}
            </Body>
            <Divider />
            <Body muted style={{ fontSize: 12 }}>
              Ownership signals {c.riskMatches}/{c.riskTotal} \u00b7 review: {c.reviewStatus || "n/a"} \u00b7 via {c.reportedVia || "app"}
            </Body>
            {c.viaTrustedContact ? <Pill text="trusted contact" tone="warn" /> : null}
            {c.viaAuthorisedUser ? <Pill text="shared device" tone="warn" /> : null}
          </Card>

          {data.device ? (
            <Card>
              <Heading>Device</Heading>
              <Body>{data.device.nickname} \u2014 {data.device.model}</Body>
              <Mono>{groupImei(data.device.imei)}</Mono>
              <Body muted style={{ fontSize: 12 }}>Status: {data.device.status}</Body>
            </Card>
          ) : null}

          {(c.timeline || []).length ? (
            <Card>
              <Heading>Timeline</Heading>
              {c.timeline.map((s, i) => (
                <View key={i} style={{ marginTop: S.xs }}>
                  <Body style={{ fontSize: 13 }}>{s.step}</Body>
                  <Body muted style={{ fontSize: 11 }}>
                    {s.at ? new Date(s.at).toLocaleString() : ""}
                  </Body>
                </View>
              ))}
            </Card>
          ) : null}

          {(data.guidance || []).map((g, i) => (
            <Card key={i}>
              <Heading>{g.title}</Heading>
              <Body muted>{g.body}</Body>
            </Card>
          ))}
        </>
      ) : null}
    </Screen>
  );
}
