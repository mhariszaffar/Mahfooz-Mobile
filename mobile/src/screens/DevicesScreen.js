import React, { useState, useCallback } from "react";
import { ScrollView, View, RefreshControl } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { Card, Title, Body, Heading, Button, Banner, Row, Pill, Divider, Loading, Mono } from "../components/ui";
import { api, ApiError } from "../api/client";
import { groupImei } from "../security/imei";
import { useTheme, S } from "../theme";

const TONE = { active: "ok", blocked: "danger", temp_blocked: "warn", retired: "info" };
const LABEL = { active: "Active", blocked: "Blocked", temp_blocked: "Pending", retired: "Retired" };

export default function DevicesScreen({ navigation }) {
  const t = useTheme();
  const [devices, setDevices] = useState(null);
  const [cases, setCases] = useState([]);
  const [error, setError] = useState(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    setError(null);
    try {
      const r = await api.state();
      setDevices((r.state && r.state.devices) || []);
      setCases((r.state && r.state.cases) || []);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Could not load devices.");
      setDevices([]);
    } finally {
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  if (devices === null) return <Loading label="Loading devices\u2026" />;

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: t.bg }}
      contentContainerStyle={{ padding: S.lg, gap: S.md, paddingBottom: S.xxl }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={t.accent} />}
    >
      <Title>Your devices</Title>
      <Body muted>Only a device registered here can be reported stolen.</Body>

      {error ? <Banner tone="warn" title="Offline">{error}</Banner> : null}

      {devices.length === 0 ? (
        <Card>
          <Heading>No devices yet</Heading>
          <Body muted>
            Coverage is opt-in. Register this phone now \u2014 an unregistered handset cannot be
            reported at all.
          </Body>
        </Card>
      ) : null}

      {devices.map((d) => {
        const c = cases.find((x) => String(x.deviceId) === String(d.id));
        return (
          <Card key={d.id}>
            <Row>
              <Heading>{d.nickname || "Device"}</Heading>
              <View style={{ flex: 1 }} />
              <Pill text={LABEL[d.status] || d.status} tone={TONE[d.status] || "info"} />
            </Row>
            <Body muted>{d.model || d.brand || "Unknown model"}</Body>
            <Divider />
            <Body muted style={{ fontSize: 12 }}>IMEI</Body>
            <Mono>{groupImei(d.imei)}</Mono>
            {d.status === "blocked" || d.status === "temp_blocked" ? (
              <Banner tone="danger" title="Blocked">
                This record is frozen and cannot be edited or deleted. Unblocking requires your
                password and an authenticator code.
              </Banner>
            ) : null}
            {c ? (
              <Button
                title={"Open case " + c.ref}
                variant="ghost"
                onPress={() => navigation.navigate("CaseStatus", { ref: c.ref })}
              />
            ) : null}
          </Card>
        );
      })}

      <Button title="Register a device" onPress={() => navigation.navigate("AddDevice")} />
    </ScrollView>
  );
}
