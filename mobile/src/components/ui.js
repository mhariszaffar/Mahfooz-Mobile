// Small shared UI kit. Plain React Native, no component library, to keep the
// dependency chain (and therefore the audit surface) short.
import React from "react";
import {
  View, Text, TextInput, Pressable, ScrollView, ActivityIndicator, Platform,
} from "react-native";
import { useTheme, S, R } from "../theme";

export function Screen({ children, scroll = true, style }) {
  const t = useTheme();
  const inner = (
    <View style={[{ padding: S.lg, gap: S.md, flexGrow: 1 }, style]}>{children}</View>
  );
  if (!scroll) return <View style={{ flex: 1, backgroundColor: t.bg }}>{inner}</View>;
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: t.bg }}
      contentContainerStyle={{ paddingBottom: S.xxl }}
      keyboardShouldPersistTaps="handled"
    >
      {inner}
    </ScrollView>
  );
}

export function Card({ children, style }) {
  const t = useTheme();
  return (
    <View
      style={[
        {
          backgroundColor: t.card, borderColor: t.border, borderWidth: 1,
          borderRadius: R.lg, padding: S.lg, gap: S.sm,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

export function Title({ children, style }) {
  const t = useTheme();
  return <Text style={[{ color: t.text, fontSize: 22, fontWeight: "700" }, style]}>{children}</Text>;
}

export function Heading({ children }) {
  const t = useTheme();
  return <Text style={{ color: t.text, fontSize: 16, fontWeight: "700" }}>{children}</Text>;
}

export function Body({ children, muted, style }) {
  const t = useTheme();
  return (
    <Text style={[{ color: muted ? t.muted : t.text, fontSize: 14, lineHeight: 20 }, style]}>
      {children}
    </Text>
  );
}

export function Mono({ children, style }) {
  const t = useTheme();
  return (
    <Text
      style={[
        {
          color: t.text, fontSize: 15, letterSpacing: 1,
          fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace",
        },
        style,
      ]}
    >
      {children}
    </Text>
  );
}

export function Button({ title, onPress, variant = "primary", disabled, busy }) {
  const t = useTheme();
  const map = {
    primary: { bg: t.accent, fg: t.onAccent, bd: t.accent },
    danger: { bg: t.danger, fg: "#FFFFFF", bd: t.danger },
    ghost: { bg: "transparent", fg: t.accent, bd: t.border },
  };
  const c = map[variant] || map.primary;
  const off = disabled || busy;
  return (
    <Pressable
      onPress={off ? undefined : onPress}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!off }}
      style={({ pressed }) => ({
        backgroundColor: c.bg, borderColor: c.bd, borderWidth: 1,
        borderRadius: R.md, paddingVertical: 14, paddingHorizontal: S.lg,
        alignItems: "center", opacity: off ? 0.5 : pressed ? 0.8 : 1,
      })}
    >
      {busy ? (
        <ActivityIndicator color={c.fg} />
      ) : (
        <Text style={{ color: c.fg, fontWeight: "700", fontSize: 15 }}>{title}</Text>
      )}
    </Pressable>
  );
}

// Labelled input. A <legend>-style label is attached for screen readers, and
// errors are announced rather than shown by colour alone.
export function Field({
  label, value, onChangeText, placeholder, secure, keyboardType, hint, error,
  autoCapitalize = "none", maxLength,
}) {
  const t = useTheme();
  return (
    <View style={{ gap: S.xs }}>
      <Text style={{ color: t.text, fontSize: 13, fontWeight: "600" }}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={t.muted}
        secureTextEntry={!!secure}
        keyboardType={keyboardType}
        autoCapitalize={autoCapitalize}
        autoCorrect={false}
        maxLength={maxLength}
        accessibilityLabel={label}
        accessibilityHint={hint}
        style={{
          backgroundColor: t.bg, color: t.text, borderColor: error ? t.danger : t.border,
          borderWidth: 1, borderRadius: R.md, paddingHorizontal: S.md, paddingVertical: 12, fontSize: 16,
        }}
      />
      {hint ? <Text style={{ color: t.muted, fontSize: 12 }}>{hint}</Text> : null}
      {error ? (
        <Text accessibilityLiveRegion="polite" style={{ color: t.danger, fontSize: 12 }}>
          {error}
        </Text>
      ) : null}
    </View>
  );
}

export function Banner({ tone = "info", title, children }) {
  const t = useTheme();
  const map = {
    info: { bg: t.accentBg, fg: t.accent },
    ok: { bg: t.okBg, fg: t.ok },
    warn: { bg: t.warnBg, fg: t.warn },
    danger: { bg: t.dangerBg, fg: t.danger },
  };
  const c = map[tone] || map.info;
  return (
    <View
      accessibilityLiveRegion="polite"
      style={{
        backgroundColor: c.bg, borderLeftColor: c.fg, borderLeftWidth: 4,
        borderRadius: R.sm, padding: S.md, gap: S.xs,
      }}
    >
      {title ? <Text style={{ color: c.fg, fontWeight: "700", fontSize: 14 }}>{title}</Text> : null}
      {typeof children === "string" ? (
        <Text style={{ color: t.text, fontSize: 13, lineHeight: 19 }}>{children}</Text>
      ) : (
        children
      )}
    </View>
  );
}

export function Pill({ text, tone = "info" }) {
  const t = useTheme();
  const map = {
    info: { bg: t.accentBg, fg: t.accent }, ok: { bg: t.okBg, fg: t.ok },
    warn: { bg: t.warnBg, fg: t.warn }, danger: { bg: t.dangerBg, fg: t.danger },
  };
  const c = map[tone] || map.info;
  return (
    <View style={{ backgroundColor: c.bg, borderRadius: 999, paddingHorizontal: S.md, paddingVertical: 4, alignSelf: "flex-start" }}>
      <Text style={{ color: c.fg, fontSize: 11, fontWeight: "700", letterSpacing: 0.5 }}>
        {String(text).toUpperCase()}
      </Text>
    </View>
  );
}

export function Row({ children, style }) {
  return <View style={[{ flexDirection: "row", alignItems: "center", gap: S.sm }, style]}>{children}</View>;
}

export function Divider() {
  const t = useTheme();
  return <View style={{ height: 1, backgroundColor: t.border, marginVertical: S.xs }} />;
}

export function Loading({ label = "Loading\u2026" }) {
  const t = useTheme();
  return (
    <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: S.md, backgroundColor: t.bg }}>
      <ActivityIndicator size="large" color={t.accent} />
      <Text style={{ color: t.muted }}>{label}</Text>
    </View>
  );
}

// Tappable list row used by the readiness checklist.
export function CheckRow({ done, title, detail, actionLabel, onPress, tone }) {
  const t = useTheme();
  const colour = tone === "danger" ? t.danger : done ? t.ok : t.warn;
  const mark = tone === "danger" ? "\u2715" : done ? "\u2713" : "!";
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole={onPress ? "button" : "text"}
      accessibilityLabel={`${title}. ${done ? "Done" : "Not done"}. ${detail || ""}`}
      style={({ pressed }) => ({ opacity: pressed && onPress ? 0.7 : 1, paddingVertical: S.sm, gap: 2 })}
    >
      <Row>
        <View
          style={{
            width: 22, height: 22, borderRadius: 11, backgroundColor: colour,
            alignItems: "center", justifyContent: "center",
          }}
        >
          <Text style={{ color: "#fff", fontSize: 13, fontWeight: "800" }}>{mark}</Text>
        </View>
        <Text style={{ color: t.text, fontSize: 15, fontWeight: "600", flex: 1 }}>{title}</Text>
        {onPress && actionLabel ? (
          <Text style={{ color: t.accent, fontSize: 13, fontWeight: "700" }}>{actionLabel}</Text>
        ) : null}
      </Row>
      {detail ? <Text style={{ color: t.muted, fontSize: 12, marginLeft: 30 }}>{detail}</Text> : null}
    </Pressable>
  );
}
