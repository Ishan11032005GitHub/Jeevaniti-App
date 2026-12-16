// Home hero line, same as the website: "Curious about your <word>?" — the word changes every 2 seconds.
import React, { useEffect, useState } from "react";
import { Text, Pressable, View, AccessibilityInfo } from "react-native";

export const WORDS = [
  ["career", "Career", "करियर"],
  ["relationship", "Relationship", "रिश्ते"],
  ["guidance", "Health", "स्वास्थ्य"],
  ["family", "Family Issue", "पारिवारिक समस्या"],
];

export default function Curious({ t, onPick, color = "#59318d", ink = "#291b42" }) {
  const [i, setI] = useState(0);
  const [still, setStill] = useState(false);
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled?.().then((r) => setStill(!!r)).catch(() => {});
  }, []);
  useEffect(() => {
    if (still) return;
    const id = setInterval(() => setI((x) => (x + 1) % WORDS.length), 2000);
    return () => clearInterval(id);
  }, [still]);
  const [key, en, hi] = WORDS[i];
  return (
    <View testID="curious" style={{ gap: 4 }}>
      <Text style={{ fontSize: 21, fontWeight: "800", color: ink }} accessibilityLiveRegion="polite">
        {t("Curious about your ", "जानना चाहते हैं अपना ")}
        <Text onPress={() => onPick?.(key)} style={{ color, textDecorationLine: "underline" }}>{t(en, hi)}</Text>
        {t("?", "?")}
      </Text>
      <Text style={{ fontSize: 14, color: "#5c4d72" }}>{t("Let the stars reveal what lies ahead.", "सितारों से जानिए आगे क्या है।")}</Text>
    </View>
  );
}
