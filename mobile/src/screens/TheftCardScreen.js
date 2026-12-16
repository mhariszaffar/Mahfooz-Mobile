import React, { useEffect, useState } from "react";
import { Share, View } from "react-native";
import * as Clipboard from "expo-clipboard";
import { Screen, Card, Title, Body, Heading, Button, Banner, Divider, Mono, Row, Pill } from "../components/ui";
import { api } from "../api/client";
import { loadTheftCard, saveTheftCard, loadAccount } from "../store/session";
import { groupImei } from "../security/imei";
import { getApiBase } from "../config";
import { S } from "../theme";

// The offline theft card.
//
// The problem it solves is embarrassingly simple and entirely real: to report a
// stolen phone you need its IMEI, and the IMEI is written inside the phone that
// just disappeared. This card keeps it readable with no network and no sign-in,
// and prints to paper.
export default function TheftCardScreen() {
  const [card, setCard] = useState(null);
  const [stale, setStale] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState(null);

  useEffect(() => { (async () => setCard(await loadTheftCard()))(); }, []);

  async function refresh() {
    setBusy(true);
    setNote(null);
    try {
      const [r, acc, base] = await Promise.all([api.state(), loadAccount(), getApiBase()]);
      const devices = ((r.state && r.state.devices) || []).map((d) => ({
        nickname: d.nickname, model: d.model, imei: d.imei, status: d.status,
      }));
      const next = {
        name: (acc && acc.name) || "Account holder",
        cnic: (acc && acc.cnic) || "",
        phone: (acc && acc.phone) || "",
        reportUrl: base + "/report",
        devices,
      };
      await saveTheftCard(next);
      setCard({ ...next, savedAt: Date.now() });
      setStale(false);
      setNote("Saved to this phone. It stays readable with no network.");
    } catch (e) {
      setStale(true);
      setNote("Could not reach the server. Showing the last saved copy.");
    } finally {
      setBusy(false);
    }
  }

  function asText(c) {
    const lines = [
      "MAHFOOZ THEFT CARD",
      "===================",
      "Holder : " + c.name,
      c.cnic ? "CNIC   : " + c.cnic : null,
      c.phone ? "Phone  : " + c.phone : null,
      "",
      "DEVICES",
    ].filter(Boolean);
    (c.devices || []).forEach((d) => {
      lines.push("- " + (d.nickname || "Device") + " (" + (d.model || "") + ")");
      lines.push("  IMEI: " + groupImei(d.imei));
    });
    lines.push("", "To report a theft: " + c.reportUrl, "Needs no app and no sign-in.", "",
      "Mahfooz never asks for your Emergency PIN.");
    return lines.join("\n");
  }

  if (!card) {
    return (
      <Screen>
        <Title>Offline theft card</Title>
        <Card>
          <Heading>Not saved yet</Heading>
          <Body muted>
            Your IMEI lives inside the phone you may lose. Save the card now so you still have it
            afterwards \u2014 on this device, with no network needed.
          </Body>
          <Button title="Build and save my card" onPress={refresh} busy={busy} />
          {note ? <Banner tone="warn">{note}</Banner> : null}
        </Card>
      </Screen>
    );
  }

  return (
    <Screen>
      <Title>Offline theft card</Title>
      {note ? <Banner tone={stale ? "warn" : "ok"}>{note}</Banner> : null}

      <Card>
        <Row>
          <Heading>{card.name}</Heading>
          <View style={{ flex: 1 }} />
          <Pill text="offline" tone="ok" />
        </Row>
        {card.cnic ? <Body muted style={{ fontSize: 12 }}>CNIC {card.cnic}</Body> : null}
        {card.phone ? <Body muted style={{ fontSize: 12 }}>Phone {card.phone}</Body> : null}
        <Divider />
        {(card.devices || []).map((d, i) => (
          <View key={i} style={{ marginBottom: S.sm }}>
            <Body style={{ fontWeight: "600" }}>{d.nickname || "Device"}</Body>
            <Body muted style={{ fontSize: 12 }}>{d.model}</Body>
            <Mono>{groupImei(d.imei)}</Mono>
          </View>
        ))}
        <Divider />
        <Body muted style={{ fontSize: 12 }}>Report at</Body>
        <Mono style={{ fontSize: 13 }}>{card.reportUrl}</Mono>
        <Body muted style={{ fontSize: 11 }}>
          Saved {card.savedAt ? new Date(card.savedAt).toLocaleString() : ""}
        </Body>
      </Card>

      <Button
        title="Share or print"
        onPress={() => Share.share({ message: asText(card), title: "Mahfooz Theft Card" })}
      />
      <Button
        title="Copy to clipboard"
        variant="ghost"
        onPress={async () => { await Clipboard.setStringAsync(asText(card)); setNote("Copied."); }}
      />
      <Button title="Refresh from server" variant="ghost" onPress={refresh} busy={busy} />

      <Banner tone="info" title="Print one and keep it off the phone">
        A paper copy in your wallet survives the phone being taken, the battery dying and the
        network being down. That is the point.
      </Banner>
    </Screen>
  );
}
