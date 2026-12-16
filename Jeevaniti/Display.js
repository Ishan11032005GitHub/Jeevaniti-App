import React from "react";
import { View, Image, Text } from "react-native";
import { base } from "./connection.json";
export function uri(s) {
  return typeof s!=="string"?undefined:s.startsWith("/media/")?base+s:s;
}
export default function Display({ studio, screen, t }) {
  const p = studio?.pages?.[screen];
  if (!p) return null;
  const title = t(p.en || p.hi, p.hi || p.en),
    text = t(p.text || p.hindi, p.hindi || p.text);
  if (!title && !text && !p.photo) return null;
  return (
    <View
      style={{ borderRadius: 18, backgroundColor: "white", overflow: "hidden" }}
    >
      {!!p.photo && (
        <Image
          source={{ uri: uri(p.photo) }}
          style={{ width: "100%", aspectRatio: 2.65 }}
          resizeMode="cover"
        />
      )}
      {(!!text || !!title) && (
        <View style={{ padding: 15, gap: 6 }}>
          {!!title && (
            <Text style={{ fontSize: 19, fontWeight: "700", color: "#312049" }}>
              {title}
            </Text>
          )}
          {!!text && (
            <Text style={{ fontSize: 15, lineHeight: 22, color: "#534264" }}>
              {text}
            </Text>
          )}
        </View>
      )}
    </View>
  );
}
