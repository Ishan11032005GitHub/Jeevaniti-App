// Crash capture: an error boundary for render errors plus a global handler for the rest.
// A fatal crash is saved first (the app may die before a network call finishes) and sent on next launch.
import React from "react";
import { View, Text, Pressable, Platform } from "react-native";
import * as Store from "expo-secure-store";
import { request } from "./Consult";
import { version } from "./package.json";

const KEY = "lastCrash";
const short = (e) => ({
  message: String(e?.message || e || "Unknown error").slice(0, 500),
  stack: String(e?.stack || "").slice(0, 3500),
});

export async function report(e, fatal = false) {
  const body = { ...short(e), fatal, version, platform: Platform.OS };
  try { await request("clientError", body); return true; } catch { return false; }
}

export function installCrashHandler() {
  const g = global.ErrorUtils;
  if (!g?.getGlobalHandler || installCrashHandler.done) return;
  installCrashHandler.done = true;
  const prev = g.getGlobalHandler();
  g.setGlobalHandler((e, fatal) => {
    if (fatal) Store.setItemAsync(KEY, JSON.stringify({ ...short(e), at: Date.now() })).catch(() => {});
    else report(e, false);
    prev?.(e, fatal);
  });
  // Send what the previous run could not.
  Store.getItemAsync(KEY).then(async (raw) => {
    if (!raw) return;
    let saved; try { saved = JSON.parse(raw); } catch { saved = null; }
    if (!saved || (await report(saved, true))) await Store.deleteItemAsync(KEY);
  }).catch(() => {});
}

export class CrashBoundary extends React.Component {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(e) { report(e, true); }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 28, gap: 14, backgroundColor: "#faf7ff" }}>
        <Text style={{ fontSize: 22, fontWeight: "800", color: "#291b42", textAlign: "center" }}>Something went wrong · कुछ गड़बड़ हुई</Text>
        <Text style={{ color: "#5c4d72", textAlign: "center" }}>The problem was reported to Jeevaniti. · समस्या की सूचना भेज दी गई है।</Text>
        <Pressable accessibilityRole="button" onPress={() => this.setState({ failed: false })} style={{ backgroundColor: "#59318d", paddingHorizontal: 22, paddingVertical: 13, borderRadius: 12 }}>
          <Text style={{ color: "white", fontWeight: "700" }}>Try again · फिर से कोशिश करें</Text>
        </Pressable>
      </View>
    );
  }
}
