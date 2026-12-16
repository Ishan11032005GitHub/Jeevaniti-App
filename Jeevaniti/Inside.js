import Horoscope from "./Horoscope";
import Product from "./Product";
import Kundali from "./Kundali";
import Display from "./Display";
import Consult from "./Consult";
import React, { useEffect, useRef, useState } from "react";
import {
  Modal,
  View,
  Text,
  Pressable,
  ScrollView,
  ActivityIndicator,
  Alert,
  Platform,
} from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { WebView } from "react-native-webview";
import { Ionicons as Icon } from "@expo/vector-icons";
import * as Clipboard from "expo-clipboard";
import { allowed, booking, reading, DRISHTI } from "./routes";
import { PermissionsAndroid } from "react-native";
import { root } from "./core";

const ink = "#271b40",
  accent = "#59318d",
  bg = "#faf8fc",
  row = { flexDirection: "row", alignItems: "center", gap: 10 },
  body = { fontSize: 16, lineHeight: 25, color: "#514662" },
  title = { color: ink, fontSize: 22, fontWeight: "700" },
  card = {
    borderRadius: 20,
    padding: 18,
    gap: 12,
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: "#eae5f0",
  };
function Panel({
  visit,previous,
  initialSlot,
  initialSign,
  studio,
  buy,
  checking,
  sync,
  readings,
  path,
  t,
  Button,
  Photo,
  people,
  goods,
  live,
  heart,
  add,
  close,
}) {
  const [web, setWeb] = useState(null),
    [error, fail] = useState(false),
    [busy, loading] = useState(true),
    [key, reload] = useState(0);
  const ref = useRef(null),
    can = useRef(false);
  const item = [...people, ...goods].find((p) => p.path === path);
  const shop = !!item?.variants,
    moon = path === "/pages/horoscope",
    moonWeb = /^\/pages\/horoscope-[a-z]+$/.test(path),
    help = path === "/pages/contact",
    cart = path.startsWith("/cart/"),
    account = path === "/account/login";
  const [bookingMode, book] = useState(!!initialSlot);
  const mine = path === "/my-bookings",
    detail =
      path.startsWith("/pages/astrologer-") || path.startsWith("/products/");
  const drishti = path === "/drishti";
  const [mic, setMic] = useState(Platform.OS !== "android");
  useEffect(() => {
    if (!drishti || Platform.OS !== "android") return;
    PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.RECORD_AUDIO, {
      title: t("Microphone for Drishti", "दृष्टि के लिए माइक्रोफ़ोन"),
      message: t("Allow the microphone to talk to Drishti by voice. You can still type if you deny.", "आवाज़ से बात करने के लिए माइक की अनुमति दें। मना करने पर भी आप लिख सकते हैं।"),
      buttonPositive: t("Allow", "अनुमति दें"),
    }).catch(() => {}).finally(() => setMic(true));
  }, [drishti]);
  const kundali = path === "/kundali",
    native = kundali || !!item || moon || help || mine || detail;
  const url = web || (drishti ? DRISHTI : native ? null : root + path);
  const label = drishti
    ? t("Drishti AI", "दृष्टि AI")
    : kundali
    ? t("Kundali", "कुंडली")
    : mine
      ? t("My bookings", "मेरी बुकिंग")
      : bookingMode
        ? t("Consultation", "परामर्श")
        : moon || moonWeb
          ? t("Daily horoscope", "आज का राशिफल")
          : help
            ? t("Support", "सहायता")
            : shop
              ? t("Product details", "उत्पाद विवरण")
              : item
                ? web
                  ? t("Book consultation", "परामर्श बुक करें")
                  : t("Astrologer", "ज्योतिषी")
                : cart
                  ? t("Checkout", "चेकआउट")
                  : account
                    ? t("My orders", "मेरे ऑर्डर")
                    : t("Privacy", "गोपनीयता");
  function back() {
    if (bookingMode) {
      book(false);
      return;
    }
    if (url && can.current && !error && ref.current) {
      ref.current.goBack();
      return;
    }
    if (web) {
      setWeb(null);
      fail(false);
      can.current = false;
      loading(true);
      return;
    }
    if(previous)return previous();
    close();
  }
  function permit({ url: dest }) {
    if (dest === "about:blank" || allowed(dest)) return true;
    Alert.alert(
      t("External link blocked", "बाहरी लिंक रोका गया"),
      t(
        "This option needs another app. Choose an in-app option instead.",
        "इस विकल्प के लिए दूसरा ऐप चाहिए। कोई दूसरा विकल्प चुनें।",
      ),
    );
    return false;
  }
  return (
    <Modal visible animationType="slide" onRequestClose={back}>
      <SafeAreaProvider>
        <SafeAreaView style={{ flex: 1, backgroundColor: bg }}>
          <View
            style={{
              ...row,
              paddingHorizontal: 10,
              paddingVertical: 9,
              borderBottomWidth: 1,
              borderColor: "#eae5f0",
            }}
          >
            <Pressable
              accessibilityLabel="Back"
              onPress={back}
              style={{ padding: 10 }}
            >
              <Icon name="arrow-back" size={24} color={ink} />
            </Pressable>
            <Text
              style={{ ...title, fontSize: 18, flex: 1, textAlign: "center" }}
            >
              {label}
            </Text>
            <Pressable
              accessibilityLabel="Close"
              onPress={close}
              style={{ padding: 10 }}
            >
              <Icon name="close" size={25} color={ink} />
            </Pressable>
          </View>
          {studio?.pages?.[cart ? "checkout" : "privacy"] &&
            url &&
            !web &&
            (cart || (!account && !native && !moonWeb && !drishti)) && (
              <ScrollView style={{ maxHeight: 160 }}>
                <Display
                  studio={studio}
                  t={t}
                  screen={cart ? "checkout" : "privacy"}
                />
              </ScrollView>
            )}
          {drishti && busy && !error && (
            <Text style={{ ...body, fontSize: 13, textAlign: "center", padding: 8 }}>
              {t("Waking Drishti up… the first load can take up to a minute.", "दृष्टि शुरू हो रही है… पहली बार में एक मिनट तक लग सकता है।")}
            </Text>
          )}
          {drishti && !mic ? (
            <ActivityIndicator color={accent} style={{ padding: 20 }} />
          ) : url ? (
            error || !allowed(url) ? (
              <View style={{ ...card, margin: 20 }}>
                <Text style={body}>
                  {t(
                    "Unable to load this service. Check your connection.",
                    "सेवा लोड नहीं हुई। इंटरनेट जाँचें।",
                  )}
                </Text>
                {cart || item ? (
                  <Text style={body}>
                    {t(
                      "If you already paid, verify the order before trying again.",
                      "भुगतान हो चुका है तो दोबारा कोशिश से पहले ऑर्डर जाँचें।",
                    )}
                  </Text>
                ) : null}
                <Button
                  label={t("Retry", "फिर कोशिश करें")}
                  onPress={() => {
                    fail(false);
                    loading(true);
                    can.current = false;
                    reload((x) => x + 1);
                  }}
                />
              </View>
            ) : (
              <View style={{ flex: 1 }}>
                {busy && (
                  <ActivityIndicator color={accent} style={{ padding: 6 }} />
                )}
                <WebView
                  ref={ref}
                  key={key}
                  source={{ uri: url }}
                  style={{ flex: 1 }}
                  originWhitelist={["*"]}
                  onShouldStartLoadWithRequest={permit}
                  onNavigationStateChange={(nav) => {
                    can.current = nav.canGoBack;
                    if (nav.url !== "about:blank" && !allowed(nav.url)) {
                      ref.current?.stopLoading();
                      fail(true);
                    }
                  }}
                  onLoadStart={() => loading(true)}
                  onLoadEnd={() => loading(false)}
                  onError={() => fail(true)}
                  onHttpError={(e) => {
                    if (
                      e.nativeEvent.statusCode >= 400 &&
                      e.nativeEvent.url === url
                    )
                      fail(true);
                  }}
                  setSupportMultipleWindows={false}
                  javaScriptCanOpenWindowsAutomatically={false}
                  mixedContentMode="never"
                  allowFileAccess={false}
                  allowFileAccessFromFileURLs={false}
                  allowUniversalAccessFromFileURLs={false}
                  allowsLinkPreview={false}
                  allowsBackForwardNavigationGestures={false}
                  dataDetectorTypes="none"
                  {...(drishti
                    ? {
                        mediaCapturePermissionGrantType: "grantIfSameHostElsePrompt",
                        allowsInlineMediaPlayback: true,
                        mediaPlaybackRequiresUserAction: false,
                        javaScriptEnabled: true,
                        domStorageEnabled: true,
                      }
                    : {})}
                />
              </View>
            )
          ) : (
            <ScrollView nestedScrollEnabled keyboardShouldPersistTaps="handled"
              contentContainerStyle={{
                padding: 18,
                gap: 16,
                paddingBottom: 44,
              }}
            >
              <Display
                studio={studio}
                t={t}
                screen={
                  kundali
                    ? "kundali"
                    : moon
                      ? "horoscope"
                      : mine || bookingMode
                        ? "bookings"
                        : help
                          ? "support"
                          : shop
                            ? "detail"
                            : "expert"
                }
              />
              {kundali ? (
                <Kundali t={t} Button={Button} />
              ) : detail && !item ? (
                <Text style={body}>
                  {t("No longer available", "अब उपलब्ध नहीं है")}
                </Text>
              ) : mine || bookingMode ? (
                <Consult initialSlot={initialSlot} item={item} t={t} Button={Button} sync={sync} Photo={Photo} mineOnly={mine} visit={visit} studio={studio} />
              ) : moon ? (
                <Horoscope t={t} Button={Button} readings={readings} sync={sync} initialSign={initialSign} onKundali={()=>visit("/kundali")} onWebsite={visit} />
              ) : help ? (
                <View style={card}>
                  <Text style={title}>
                    {t("Jeevaniti care", "जीवन नीति सहायता")}
                  </Text>
                  {[
                    studio?.brand?.contact || "customercare@jeevaniti.com",
                    studio?.brand?.phone || "+91 8800007115",
                  ].map((value) => (
                    <Pressable
                      key={value}
                      style={{
                        ...row,
                        justifyContent: "space-between",
                        paddingVertical: 10,
                      }}
                      onPress={async () => {
                        await Clipboard.setStringAsync(value);
                        Alert.alert(t("Copied", "कॉपी किया"));
                      }}
                    >
                      <Text selectable style={{ ...body, flex: 1 }}>
                        {value}
                      </Text>
                      <Icon name="copy-outline" size={21} color={accent} />
                    </Pressable>
                  ))}
                  <Button
                    label={t("Send an enquiry", "सवाल भेजें")}
                    onPress={() => setWeb(root + path)}
                  />
                </View>
              ) : shop ? (
                <Product {...{item,goods,live,studio,t,Photo,Button,heart,add,buy,checking,sync,visit}}/>
              ) : item ? (
                <View style={card}>
                  <View style={{ alignSelf: "center" }}>
                    <Photo item={item} size={shop ? 204 : 112} />
                  </View>
                  <View style={row}>
                    <Text style={{ ...title, flex: 1 }}>{item.name}</Text>
                    {heart(item)}
                  </View>
                      <Text style={{ ...body, color: accent }}>
                        {item.facts}
                      </Text>
                      <Text style={body}>{item.tags.join(" · ")}</Text>
                      {!!item.bio && <Text style={body}>{item.bio}</Text>}
                      <Text style={{...body,fontWeight:"700",color:accent}}>{item.fee?"₹"+item.fee+" · 30 min":t("Fee on request","शुल्क की जानकारी टीम से लें")}</Text>
                      <Button
                        icon="calendar-outline"
                        label={t("Book consultation", "परामर्श बुक करें")}
                        onPress={() => book(true)}
                      />
                </View>
              ) : null}
            </ScrollView>
          )}
        </SafeAreaView>
      </SafeAreaProvider>
    </Modal>
  );
}
export default Panel;
