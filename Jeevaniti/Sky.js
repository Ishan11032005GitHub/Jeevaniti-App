import React from "react";
import { View } from "react-native";
import { SvgXml } from "react-native-svg";
const range = (n) => Array.from({ length: n }, (_, i) => i);
const star = (x, y, s) =>
  `<path transform="translate(${x} ${y}) scale(${s})" fill="#fff0c2" d="M0 -10 Q1 -1 8 0 Q1 1 0 10 Q-1 1 -8 0 Q-1 -1 0 -10"/>`;
const sky = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240">
<defs><radialGradient id="a"><stop stop-color="#ce85ff" stop-opacity=".52"/><stop offset="1" stop-color="#ae69fc" stop-opacity="0"/></radialGradient>
<linearGradient id="b" x2="0.8" y2="1"><stop stop-color="#fffadb"/><stop offset=".55" stop-color="#ffe0a3"/><stop offset="1" stop-color="#d79754"/></linearGradient></defs>
<circle cx="120" cy="120" r="120" fill="url(#a)"/>
${range(114)
  .map(
    (i) =>
      `<circle cx="${(i * 91.293) % 239}" cy="${(i * i * 17.817 + 15) % 240}" r="${(i % 4) * 0.24 + 0.3}" fill="#fff" opacity="${0.26 + (i % 5) * 0.135}"/>`,
  )
  .join("")}
<g stroke="#ffdda8" fill="none" stroke-width=".6">
<circle cx="120" cy="120" r="77" opacity=".45"/><circle cx="120" cy="120" r="94" opacity=".28"/>
<ellipse cx="120" cy="120" rx="117" ry="57" transform="rotate(-35 120 120)" opacity=".5"/>
${range(84)
  .map(
    (i) =>
      `<path transform="rotate(${(i * 360) / 84} 120 120)" d="M120 48V${i % 7 ? 51 : 56}" opacity=".65"/>`,
  )
  .join("")}</g>
<path d="M119 66 A54 54 0 1 0 174 120 C132 146 94 102 119 66" fill="url(#b)"/>
${star(140, 102, 1.95)}${star(163, 84, 0.58)}${star(119, 85, 0.48)}${star(63, 66, 0.94)}${star(120, 197, 0.84)}${star(210, 148, 0.8)}${star(30, 157, 0.68)}
<circle cx="181" cy="49" r="4" fill="#f7cc8c"/><circle cx="54" cy="191" r="3" fill="#f7cc8c"/></svg>`;
export default function Sky({ size = 190 }) {
  return (
    <View
      pointerEvents="none"
      style={{ width: size, height: size, alignSelf: "center" }}
    >
      <SvgXml xml={sky} width={size} height={size} />
    </View>
  );
}
