import {futureSlots} from "./experience";
import Checkout,{stage} from "./Checkout";
import {mergeItems} from "./shopping";
import {activeOffer,storefrontPath} from "./checkout-flow";
import HomeMore from "./HomeMore";
import Display, { uri } from "./Display";
import { request } from "./Consult";
import Sky from "./Sky";
import Curious from "./Curious";
import { onPushOpen } from "./push";
import React, { useState, useEffect } from "react";
import {
  View as V,
  Text as T,
  Image,
  ScrollView,
  TextInput,
  Pressable as P,
  StatusBar,
  Alert,
  BackHandler,
  AppState,
  RefreshControl,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Linking,
  useWindowDimensions,
} from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons as Icon } from "@expo/vector-icons";
import * as Store from "expo-secure-store";
import Panel from "./Inside";
import * as Clipboard from "expo-clipboard";
import { root, experts, products, birth, phase, cartPath } from "./core";
const ink = "#271b40",
  plum = "#59318d",
  gold = "#ffd996",
  muted = "#716a80",
  bg = "#faf8fc",
  line = "#eae5f0";
const row = { flexDirection: "row", alignItems: "center", gap: 10 },
  box = {
    backgroundColor: "white",
    borderWidth: 1,
    borderColor: line,
    borderRadius: 21,
    padding: 16,
    gap: 10,
  },
  title = { fontSize: 22, fontWeight: "700", color: ink, letterSpacing: -0.6 },
  small = { color: muted, fontSize: 14, lineHeight: 21 },
  bold = { fontWeight: "600", fontSize: 16, color: ink },
  field = {
    ...small,
    color: ink,
    backgroundColor: "white",
    borderRadius: 15,
    borderWidth: 1,
    borderColor: "#ded7ea",
    padding: 14,
    fontSize: 16,
  };
const empty = {
  lang: "",
  name: "",
  dob: "",
  phone: "",
  note: "",
  saved: [],
  bag: {},
};
const tabs = [
  ["Home", "होम", "home"],
  ["Experts", "ज्योतिषी", "people"],
  ["Numbers", "अंक ज्योतिष", "calculator"],
  ["Shop", "स्टोर", "bag"],
  ["Profile", "प्रोफ़ाइल", "person"],
];
const moons = [
  "New moon",
  "Waxing crescent",
  "First quarter",
  "Waxing gibbous",
  "Full moon",
  "Waning gibbous",
  "Last quarter",
  "Waning crescent",
];
const hindi = [
  "अमावस्या के करीब",
  "बढ़ता चंद्रमा",
  "प्रथम चौथाई",
  "बढ़ता चंद्रमा",
  "पूर्णिमा के करीब",
  "घटता चंद्रमा",
  "अंतिम चौथाई",
  "घटता चंद्रमा",
];
const themes = [
    "Independence",
    "Cooperation",
    "Expression",
    "Structure",
    "Change",
    "Care",
    "Reflection",
    "Ambition",
    "Compassion",
  ],
  hiThemes = [
    "स्वतंत्रता",
    "सहयोग",
    "अभिव्यक्ति",
    "व्यवस्था",
    "बदलाव",
    "देखभाल",
    "चिंतन",
    "महत्वाकांक्षा",
    "करुणा",
  ];
function Button({ label, onPress, light = false, icon, disabled = false }) {
  return (
    <P
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => ({
        ...row,
        justifyContent: "center",
        padding: 14,
        borderRadius: 15,
        backgroundColor: light ? "#f0e9fa" : plum,
        opacity: disabled ? 0.45 : pressed ? 0.7 : 1,
      })}
    >
      {icon && <Icon name={icon} size={18} color={light ? plum : "white"} />}
      <T style={{ ...bold, color: light ? plum : "white" }}>{label}</T>
    </P>
  );
}
function Photo({ item, size = 62 }) {
  const [bad, fail] = useState(false);
  useEffect(()=>fail(false),[item.photo]);
  const shape = {
    width: size,
    height: size === "100%" ? undefined : size,
    aspectRatio: 1,
    borderRadius: item.variants ? 16 : 100,
    backgroundColor: "#eee7fa",
    alignItems: "center",
    justifyContent: "center",
  };
  return item.photo && !bad ? (
    <Image
      source={{ uri: item.photo }}
      style={shape}
      onError={() => fail(true)}
    />
  ) : (
    <V style={shape}>
      <T style={title}>
        {item.name
          .split(" ")
          .slice(-2)
          .map((w) => w[0])
          .join("")}
      </T>
    </V>
  );
}
// Keep each SecureStore value small, even with all profiles bookmarked.
const parts = [
  "profile",
  "bag",
  "saved0",
  "saved1",
  "saved2",
  "saved3",
  "saved4",
  "saved5",
  "saved6",
  "saved7",
];
async function persist({ saved, bag, ...profile }) {
  const values = [
    profile,
    bag,
    ...parts.slice(2).map((_, i) => saved.slice(i * 16, i * 16 + 16)),
  ];
  await Promise.all(
    parts.map((k, i) => Store.setItemAsync(k, JSON.stringify(values[i]))),
  );
}
async function restore() {
  const [profile, bag, ...lists] = await Promise.all(
    parts.map(async (k) => JSON.parse(await Store.getItemAsync(k))),
  );
  return {
    ...empty,
    ...Object.fromEntries(Object.keys(empty).filter(k=>typeof empty[k]==="string"&&typeof profile?.[k]==="string").map(k=>[k,profile[k]])),
    bag: Object.fromEntries(Object.entries(bag && typeof bag==="object" ? bag : {}).filter(([id,n])=>/^\d+$/.test(id)&&Number.isInteger(n)&&n>=1&&n<=20)),
    saved: [...new Set(lists.filter(Array.isArray).flat().filter(x=>typeof x==="string"))].slice(0,128),
  };
}
let writes = Promise.resolve();
export default function App() {
  const screen = useWindowDimensions();
  const [u, set] = useState(null),
    [page, show] = useState(0),
    [people, peopleSet] = useState(require("./directory.json")),
    [goods, goodsSet] = useState(require("./catalog.json")),
    [live, status] = useState([false, false]),
    [busy, loading] = useState(false),
    [q, search] = useState(""),
    [fav, only] = useState(false),
    [sort, setSort] = useState("featured"),
    [draft, edit] = useState(empty),
    [dob, date] = useState(""),
    [answer, result] = useState(null),
    [now, tick] = useState(new Date());
  const userRef=React.useRef(u);
  userRef.current=u;
  const t = (a, b) => {
    const custom = typeof a === "string" ? config?.studio?.labels?.[a] : null;
    return u?.lang === "hi" ? custom?.hi || b : custom?.en || a;
  };
  function save(change) {
    const v = { ...userRef.current, ...change };
    userRef.current=v;
    set(v);
    writes = writes
      .then(() => persist(v))
      .catch(() =>
        Alert.alert(t("Could not save on device", "फोन पर सेव नहीं हुआ")),
      );
  }
  function go(i) {
    search("");
    only(false);
    setSort("featured");
    show(i);
    if (i === 4) edit(u);
    if (i === 2) {
      date(u.dob);
      result(birth(u.dob));
    }
  }
  const [initialSlot, setSlot] = useState("");
  const [initialSign,setSign]=useState(null);
  const trail=React.useRef([]);
  const [inside, open] = useState(null);
  useEffect(() => onPushOpen((p) => open(p)), []);
  const [payment,setPayment]=useState(null);
  const [checking,setChecking]=useState(false);
  const pending=React.useRef(false);
  const current=React.useRef(null);
  current.current=inside||page;
  function finishCheckout(){stage("");setPayment(null)}
  useEffect(()=>{
    Store.getItemAsync("checkoutStage").then(code=>{
      if(/^C0[1237]$|^B01$/.test(code)){
        stage("");
        Alert.alert("Previous checkout interrupted · "+code,"If you tried to pay, confirm your order before paying again. भुगतान दोबारा करने से पहले ऑर्डर जाँचें।");
      }
    }).catch(()=>{});
  },[]);
  const [config, configure] = useState(null);
  const cfgRef=React.useRef(null);
  const running = React.useRef(false);
  async function stock(cfg) {
    const controller=new AbortController(), timer=setTimeout(()=>controller.abort(),25000);
    try {
      const all=[];
      for(let i=1;i<=20;i++){
        const res=await fetch(root+"/products.json?limit=250&page="+i,{signal:controller.signal});
        if(!res.ok)throw Error("Shopify unavailable");
        const items=(await res.json()).products;
        if(!Array.isArray(items))throw Error("Invalid Shopify response");
        all.push(...products(items));
        if(items.length<250)return mergeItems(all,cfg,uri);
      }
      throw Error("Catalog pagination limit");
    }catch(e){
      const backup=await request("stock");
      if(!Array.isArray(backup.products))throw Error("Stock unavailable");
      return mergeItems(backup.products,cfg,uri);
    }finally{clearTimeout(timer)}
  }
  async function sync() {
    if (running.current||pending.current) return;
    running.current = true;
    loading(true);
    let cfg=cfgRef.current, connected=false;
    try {
      try {
        const next=await request("app");
        if(!Array.isArray(next.people)||!Array.isArray(next.hidden))throw Error("Invalid config");
        cfg=next;cfgRef.current=cfg;configure(cfg);connected=true;
        peopleSet(cfg.people.filter(p=>p&&typeof p.path==="string"&&typeof p.name==="string").map(p=>({...p,photo:uri(p.photo),facts:typeof p.facts==="string"?p.facts:"",tags:Array.isArray(p.tags)?p.tags.filter(x=>typeof x==="string"):[],slots:futureSlots(p.slots)})));
        goodsSet(prev=>mergeItems(prev,cfg,uri));
      }catch{}
      try{
        const fresh=await stock(cfg||{hidden:[]});
        goodsSet(fresh);status([connected,true]);
      }catch{status([connected,false])}
    }finally{loading(false);running.current=false}
  }
  useEffect(() => {
    restore()
      .then(set)
      .catch(() => {
        set(empty);
        Alert.alert("Could not read your local profile");
      });
    sync();
    const id = setInterval(() => {
      tick(new Date());
      sync();
    }, 60000);
    const resume = AppState.addEventListener("change", state => {if(state === "active"){tick(new Date());sync();}});
    return () => {clearInterval(id);resume.remove();};
  }, []);
  useEffect(() => {
    if(payment)return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      if (inside) {open(null);return true;}
      if (!page) return false;
      go(page === 5 ? 3 : 0);
      return true;
    });
    return () => sub.remove();
  }, [page, u, payment, inside]);
  if (!u) return <ActivityIndicator style={{ flex: 1 }} />;
  const [moon, pct] = phase(now),
    count = Object.values(u.bag).reduce((a, b) => a + b, 0);
  const cart = goods.flatMap((p) =>
    p.variants
      .filter((v) => u.bag[v.id])
      .map((v) => ({ ...v, p, n: u.bag[v.id] })),
  );
  function change(id, n) {
    const bag = { ...userRef.current.bag };
    if (!Number.isInteger(n)||n<0||n>20) return;
    if (n) bag[id] = n;
    else delete bag[id];
    save({ bag });
  }
  function heart(p) {
    let yes = u.saved.includes(p.path);
    return (
      <P
        accessibilityLabel={t("Toggle favourite", "पसंदीदा")}
        hitSlop={8}
        onPress={() =>
          save({
            saved: yes
              ? u.saved.filter((a) => a !== p.path)
              : [...u.saved, p.path].slice(-128),
          })
        }
      >
        <Icon
          name={yes ? "heart" : "heart-outline"}
          color={yes ? "#c44e76" : plum}
          size={23}
        />
      </P>
    );
  }
  const select = (p) =>
    (!fav || u.saved.includes(p.path)) &&
    [p.name, p.bio, ...(p.tags || [])]
      .join(" ")
      .toLowerCase()
      .includes(q.trim().toLowerCase());
  function person(p) {
    return (
      <V key={p.path} style={box}>
        <V style={row}>
          <V
            style={{
              borderRadius: 45,
              borderWidth: 1.5,
              borderColor: "#e8c68a",
              padding: 3,
            }}
          >
            <Photo item={p} />
          </V>
          <V style={{ flex: 1, gap: 5 }}>
            <T style={bold}>{p.name}</T>
            <T style={small}>
              {(p.facts||"").replace(" years of experience · Speaks ", " yrs  ·  ")}
            </T>
          </V>
          {heart(p)}
        </V>
        <V style={{ ...row, gap: 5, flexWrap: "wrap" }}>
          {(p.tags||[]).map((tag) => (
            <T
              key={tag}
              style={{
                fontSize: 12,
                color: plum,
                paddingVertical: 5,
                paddingHorizontal: 9,
                backgroundColor: "#f5f0fb",
                borderRadius: 9,
              }}
            >
              {tag}
            </T>
          ))}
        </V>
        {page === 1 && !!p.bio && <T style={small}>{p.bio}</T>}
        <Button
          icon="calendar-outline"
          label={t("View profile & book", "प्रोफ़ाइल और बुकिंग")}
          onPress={() => open(p.path)}
        />
      </V>
    );
  }
  const heading = (a, b) => <T style={title}>{t(a, b)}</T>;
  function input(k, a, b, props = {}) {
    return (
      <V style={{ gap: 5 }}>
        <T style={bold}>{t(a, b)}</T>
        <TextInput
          style={field}
          value={draft[k]}
          onChangeText={(v) => edit({ ...draft, [k]: v })}
          {...props}
        />
      </V>
    );
  }
  const notice = (i) =>
    !live[i] && (
      <T style={small}>
        {busy
          ? t("Refreshing…", "अपडेट हो रहा है…")
          : t(
              "Showing saved information. Pull down to refresh live details.",
              "सेव की गई जानकारी दिख रही है। लाइव अपडेट के लिए नीचे खींचें।",
            )}
      </T>
    );
  const studio = config?.studio;
  const total = cart.reduce((sum, v) => sum + v.price * v.n, 0);
  async function checkout(lines, now = false) {
    if(pending.current||payment)return;
    if(running.current)return Alert.alert(t("Stock is refreshing. Try again when it finishes.","स्टॉक अपडेट हो रहा है। फिर कोशिश करें।"));
    const origin=current.current;
    pending.current=true;setChecking(true);
    try {
      const cfg = await request("app"),
        settings = cfg.studio?.settings;
      if(current.current!==origin)return;
      if (cfg.studio?.shopPayment?.provider === "razorpay")
        return Alert.alert(t("Shop payment is not connected yet", "शॉप भुगतान अभी कनेक्ट नहीं है"));
      if (settings?.enabled === false || (now && settings?.buy === false))
        return Alert.alert(t("Checkout is paused", "चेकआउट अभी बंद है"));
      if(!Array.isArray(cfg.hidden))throw Error("Invalid config");
      const fresh=await stock(cfg);
      if(current.current!==origin)return;
      goodsSet(fresh);cfgRef.current=cfg;configure(cfg);status([true,true]);
      const variants = fresh.flatMap((p) =>
        p.variants.map((v) => ({ ...v, path: p.path, productName:p.name, photo:p.photo })),
      );
      let subtotal = 0;
      const selected=[];
      for (const [id, n] of Object.entries(lines)) {
        const v = variants.find((x) => x.id === id);
        if (!v?.available || cfg.hidden.includes(v.path)) {
          sync();
          return Alert.alert(t("Item unavailable", "उत्पाद उपलब्ध नहीं"));
        }
        const old=goods.flatMap(p=>p.variants).find(x=>x.id===id);
        if(old&&old.price!==v.price)return Alert.alert(t("Price changed. Review and try again.","कीमत बदल गई है। जाँचकर फिर कोशिश करें।"));
        subtotal += v.price * n;
        selected.push({id:v.id,name:v.productName,variant:v.name||v.title,photo:v.photo,price:v.price,quantity:n});
      }
      if (subtotal < (settings?.minimum || 0))
        return Alert.alert(
          t("Minimum subtotal", "न्यूनतम राशि") + " ₹" + settings.minimum,
        );
      const active = activeOffer(cfg.studio?.offer);
      if ((activeOffer(studio?.offer)?.code || "") !== (active?.code || "")) {
        return Alert.alert(
          t(
            "Offer changed. Review your bag or product and try again.",
            "ऑफ़र बदल गया है। कृपया दोबारा जाँचें।",
          ),
        );
      }
      const path=storefrontPath(lines,active);
      if(current.current!==origin)return;
      setPayment({path,items:selected,offer:active?.code});
    } catch {
      Alert.alert(t("Check your connection", "इंटरनेट जाँचें"));
    } finally {
      pending.current=false;setChecking(false);
    }
  }
  if(payment)return <SafeAreaProvider><Checkout path={payment.path} items={payment.items} offer={payment.offer} studio={studio} t={t} close={finishCheckout}/></SafeAreaProvider>;
  const cards = (page === 1 ? people : goods).filter(select);
  if(page===3&&sort!=="featured")cards.sort((a,b)=>{const price=p=>Math.min(...p.variants.map(v=>v.price));return sort==="low"?price(a)-price(b):sort==="high"?price(b)-price(a):a.name.localeCompare(b.name)});
  async function openSite(path){try{await Linking.openURL(root+path)}catch{Alert.alert(t("Unable to open website","वेबसाइट नहीं खुली"))}}
  return (
    <SafeAreaProvider>
      <SafeAreaView style={{ flex: 1, backgroundColor: bg }}>
        <StatusBar barStyle="dark-content" />
        {inside && (
          <Panel
            key={inside}
            studio={studio}
            buy={(id,n=1) => checkout({ [id]: n }, true)}
            checking={checking}
            path={inside}
            sync={sync}
            readings={config?.readings || {}}
            people={people}
            goods={goods}
            live={live[1]}
            t={t}
            Button={Button}
            Photo={Photo}
            heart={heart}
            initialSlot={initialSlot}
            initialSign={initialSign}
            visit={path=>{trail.current=[...trail.current.slice(-9),inside];setSlot("");setSign(null);open(path)}}
            previous={()=>{setSlot("");setSign(null);open(trail.current.pop()||null)}}
            close={()=>{trail.current=[];setSlot("");setSign(null);open(null)}}
            add={(id,n=1) => {
              const next=(userRef.current.bag[id] || 0)+n;
              if(next>20)return Alert.alert(t("Maximum 20 per variant","अधिकतम 20 उत्पाद"));
              trail.current=[];
              change(id,next);
              open(null);
              go(5);
            }}
          />
        )}
        <V testID="app-header" style={{ ...row, paddingHorizontal: 19, height: 72, flexShrink: 0 }}>
          <V style={{ flex: 1, alignItems: "flex-start" }}>
            <Image
              accessibilityLabel="जीवननीति"
              source={
                studio?.brand?.logo
                  ? { uri: uri(studio.brand.logo) }
                  : require("./assets/wordmark.png")
              }
              resizeMode="contain"
              style={{
                width: Math.max(90, Math.min(186, screen.width - 152)),
                height: 62,
                maxWidth: "100%",
                marginLeft: -10,
              }}
            />
          </V>
          <P
            style={{ padding: 9 }}
            onPress={() => save({ lang: t("hi", "en") })}
          >
            <T style={{ ...bold, color: plum }}>{t("हिन्दी", "EN")}</T>
          </P>
          <P accessibilityLabel="Cart" style={row} onPress={() => go(5)}>
            <Icon name="bag-handle-outline" size={25} color={ink} />
            {count > 0 && <T style={bold}>{count}</T>}
          </P>
        </V>
        {!u.lang ? (
          <LinearGradient
            colors={[ink, "#51347a"]}
            style={{
              flex: 1,
              margin: 12,
              padding: 22,
              borderRadius: 30,
              justifyContent: "center",
              gap: 14,
            }}
          >
            <ScrollView
              contentContainerStyle={{
                gap: 14,
                flexGrow: 1,
                justifyContent: "center",
              }}
            >
              <Display screen="welcome" t={t} studio={studio} />
              <Sky size={Math.min(220, Math.max(88, screen.height - 470))} />
              <T
                style={{
                  ...title,
                  color: gold,
                  fontSize: 37,
                  textAlign: "center",
                }}
              >
                {t("Namaste", "नमस्ते")}
              </T>
              <T
                style={{
                  ...bold,
                  color: "white",
                  textAlign: "center",
                  lineHeight: 25,
                }}
              >
                Choose your language{"\n"}अपनी भाषा चुनें
              </T>
              {["English", "हिन्दी"].map((s, i) => (
                <Button
                  key={s}
                  light
                  label={s}
                  onPress={() => save({ lang: i ? "hi" : "en" })}
                />
              ))}
            </ScrollView>
          </LinearGradient>
        ) : (
          <>
            <KeyboardAvoidingView
              style={{ flex: 1 }}
              behavior={Platform.OS === "ios" ? "padding" : undefined}
            >
              <ScrollView
                key={page}
                keyboardShouldPersistTaps="handled"
                refreshControl={
                  <RefreshControl refreshing={busy} onRefresh={sync} />
                }
                contentContainerStyle={{
                  padding: 17,
                  gap: 15,
                  maxWidth: 730,
                  width: "100%",
                  alignSelf: "center",
                  paddingBottom: 40,
                }}
              >
                {[0, 3, 5].includes(page) &&
                  studio?.offer &&
                  studio.offer.end > now.getTime() && (
                    <V
                      style={{
                        backgroundColor: "#342050",
                        borderRadius: 20,
                        overflow: "hidden",
                      }}
                    >
                      {!!studio.offer.photo && (
                        <Image
                          source={{ uri: uri(studio.offer.photo) }}
                          style={{ width: "100%", aspectRatio: 2.65 }}
                        />
                      )}
                      <V style={{ padding: 17, gap: 8 }}>
                        <T
                          style={{
                            color: "#ffdc9f",
                            fontWeight: "800",
                            letterSpacing: 1,
                          }}
                        >
                          {t("SHOP OFFER", "खास ऑफ़र")} · {studio.offer.code}
                        </T>
                        <T
                          style={{
                            fontSize: 21,
                            fontWeight: "700",
                            color: "white",
                          }}
                        >
                          {t(
                            studio.offer.en || studio.offer.hi,
                            studio.offer.hi || studio.offer.en,
                          )}
                        </T>
                        {!!(studio.offer.text || studio.offer.hindi) && (
                          <T style={{ color: "#fff" }}>
                            {t(
                              studio.offer.text || studio.offer.hindi,
                              studio.offer.hindi || studio.offer.text,
                            )}
                          </T>
                        )}
                        <T style={{ color: "#dfd4f8", fontSize: 12 }}>
                          {t(
                            "Code sent at checkout. Check final discount before paying.",
                            "कोड चेकआउट पर भेजा जाएगा। भुगतान से पहले छूट जाँचें।",
                          )}
                        </T>
                        {page === 0 && (
                          <P
                            onPress={() => {
                              search("");
                              only(false);
                              show(3);
                            }}
                            style={{
                              alignSelf: "flex-start",
                              padding: 10,
                              backgroundColor: "#ffe4ab",
                              borderRadius: 10,
                            }}
                          >
                            <T style={{ fontWeight: "bold" }}>
                              {t("Shop offer →", "खरीदें →")}
                            </T>
                          </P>
                        )}
                      </V>
                    </V>
                  )}
                <Display
                  studio={studio}
                  screen={
                    ["home", "experts", "numbers", "shop", "profile", "bag"][
                      page
                    ]
                  }
                  t={t}
                />
                {page === 0 && (
                  <>
                    <LinearGradient
                      colors={["#21143e", "#44216a", "#683690"]}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 1 }}
                      style={{
                        padding: 19,
                        borderRadius: 25,
                        gap: 8,
                        overflow: "hidden",
                      }}
                    >
                      <V
                        style={{
                          position: "absolute",
                          right: "-5%",
                          top: -3,
                          width: "48%",
                          alignItems: "center",
                        }}
                      >
                        <Sky size={Math.min(183, screen.width * 0.47)} />
                      </V>
                      <T
                        style={{
                          color: gold,
                          fontSize: 11,
                          fontWeight: "700",
                          letterSpacing: 1.4,
                        }}
                      >
                        {now
                          .toLocaleDateString(t("en-IN", "hi-IN"), {
                            weekday: "short",
                            day: "numeric",
                            month: "short",
                            timeZone: "Asia/Kolkata",
                          })
                          .toUpperCase()}
                      </T>
                      <T
                        style={{
                          ...title,
                          fontSize: 29,
                          color: "white",
                          width: "63%",
                        }}
                      >
                        {t("Namaste", "नमस्ते")}
                        {u.name ? ", " + u.name.split(" ")[0] : ""}
                      </T>
                      <T style={{ ...small, color: "#eadcf9", width: "60%" }}>
                        {t(moons, hindi)[moon]}
                        {"\n"}
                        {t("Illumination", "प्रकाशित भाग")} · ~{pct}%
                      </T>
                      <P
                        accessibilityRole="button"
                        onPress={() => {setSign(null);open("/pages/horoscope")}}
                        style={{
                          ...row,
                          alignSelf: "flex-start",
                          backgroundColor: gold,
                          borderRadius: 22,
                          paddingHorizontal: 15,
                          paddingVertical: 12,
                          marginTop: 6,
                        }}
                      >
                        <T style={{ ...bold, fontSize: 14 }}>
                          {t("Daily horoscope", "आज का राशिफल")}
                        </T>
                        <Icon name="arrow-forward" color={ink} size={17} />
                      </P>
                    </LinearGradient>
                    <Button
                      icon="planet-outline"
                      label={t("Generate Kundali", "जन्म कुंडली बनाएँ")}
                      onPress={() => open("/kundali")}
                    />
                    {config?.banner || config?.hi ? (
                      <V style={box}>
                        <T style={bold}>
                          {t(
                            config.banner || config.hi,
                            config.hi || config.banner,
                          )}
                        </T>
                      </V>
                    ) : null}
                    <Button
                      label={t(
                        "My bookings & messages",
                        "मेरी बुकिंग और संदेश",
                      )}
                      icon="calendar-outline"
                      light
                      onPress={() => open("/my-bookings")}
                    />
                    <V style={row}>
                      {[
                        [1, "people-outline", "Consult", "परामर्श"],
                        [2, "grid-outline", "Numbers", "अंक ज्योतिष"],
                        [3, "diamond-outline", "Crystals", "क्रिस्टल"],
                      ].map(([i, icon, en, hi]) => (
                        <P
                          key={i}
                          onPress={() => go(i)}
                          style={{
                            ...box,
                            backgroundColor: [
                              "",
                              "#f1ebff",
                              "#fff2e2",
                              "#e5f5f1",
                            ][i],
                            borderWidth: 0,
                            gap: 7,
                            padding: 13,
                            flex: 1,
                            alignItems: "center",
                          }}
                        >
                          <Icon
                            name={icon}
                            size={25}
                            color={["", plum, "#935324", "#226b66"][i]}
                          />
                          <T style={{ ...bold, fontSize: 13 }}>{t(en, hi)}</T>
                        </P>
                      ))}
                    </V>
                    <V style={{...box,padding:14,gap:10}}>
                      <Curious t={t} color={plum} onPick={(key)=>{go(1);search(key)}}/>
                      <T style={{...title,fontSize:15}}>{t("What’s on your mind?","आपके मन में क्या है?")}</T>
                      <V style={{flexDirection:"row",flexWrap:"wrap",gap:7}}>{[["marriage","Marriage","विवाह"],["career","Career","करियर"],["relationship","Love","प्रेम"],["business","Business","व्यापार"],["family","Family","परिवार"],["vastu","Vastu","वास्तु"]].map(([key,en,hi])=><P key={key} onPress={()=>{go(1);search(key)}} style={{backgroundColor:"#f2ebfa",paddingHorizontal:12,paddingVertical:10,borderRadius:20}}><T style={{fontSize:13,fontWeight:"700",color:plum}}>{t(en,hi)}</T></P>)}</V>
                      <Button icon="chatbubble-ellipses-outline" label={t("Talk to Drishti AI","दृष्टि AI से बात करें")} onPress={()=>open("/drishti")}/>
                    </V>
                    <V style={{ ...row, justifyContent: "space-between" }}>
                      {heading("Our astrologers", "हमारे ज्योतिषी")}
                      <P onPress={() => go(1)}>
                        <T style={{ ...bold, color: plum }}>
                          {t("See all", "सभी देखें")} →
                        </T>
                      </P>
                    </V>
                    {notice(0)}
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{gap:12}}>
                      {people.slice(0,5).map(p=><V key={p.path} style={{...box,width:Math.min(240,screen.width*.69),padding:14}}>
                        <V style={row}><Photo item={p} size={58}/><V style={{flex:1,gap:3}}><T style={bold} numberOfLines={2}>{p.name}</T><T style={{...small,fontSize:12}} numberOfLines={2}>{p.facts}</T></V></V>
                        <T style={small} numberOfLines={2}>{(p.tags||[]).slice(0,3).join(" · ")}</T>
                        <T style={{color:plum,fontWeight:"700",fontSize:13}}>{p.fee?"₹"+p.fee+" · ":""}{futureSlots(p.slots,now).length?t("Times available","समय उपलब्ध"):t("Check availability","समय देखें")}</T>
                        <Button label={t("View profile","प्रोफ़ाइल देखें")} onPress={()=>open(p.path)}/>
                      </V>)}
                    </ScrollView>
                    <Button
                      label={t("Explore all experts", "सभी ज्योतिषी देखें")}
                      onPress={() => go(1)}
                    />
                    <HomeMore {...{people,goods,live,now,t,go,open,search,Photo,heart}}
                      choose={(path,time)=>{setSlot(time);open(path)}}
                      saved={(i)=>{go(i);only(true)}} refresh={sync} />
                  </>
                )}
                {(page === 1 || page === 3) && (
                  <>
                    {page === 1
                      ? heading("Find an astrologer", "ज्योतिषी खोजें")
                      : heading("Jeevaniti shop", "जीवन नीति स्टोर")}
                    <V style={row}>
                      <TextInput
                        placeholderTextColor={muted}
                        style={{ ...field, flex: 1 }}
                        placeholder={
                          page === 1
                            ? t(
                                "Name, career, marriage…",
                                "नाम या विषय अंग्रेज़ी में",
                              )
                            : t("Search products", "अंग्रेज़ी में खोजें")
                        }
                        value={q}
                        onChangeText={search}
                      />
                      <P
                        accessibilityLabel="Saved only"
                        style={{ ...box, padding: 13 }}
                        onPress={() => only(!fav)}
                      >
                        <Icon
                          name={fav ? "heart" : "heart-outline"}
                          size={24}
                          color={plum}
                        />
                      </P>
                    </V>
                    <ScrollView
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      contentContainerStyle={{ gap: 7 }}
                    >
                      {(page === 1
                        ? [
                            ["", "All", "सभी"],
                            ["career", "Career", "करियर"],
                            ["marriage", "Marriage", "विवाह"],
                            ["vastu", "Vastu", "वास्तु"],
                            ["numerolog", "Numerology", "अंक ज्योतिष"],
                          ]
                        : [
                            ["", "All", "सभी"],
                            ["bracelet", "Bracelets", "ब्रेसलेट"],
                            ["pyrite", "Pyrite", "पाइराइट"],
                            ["combo", "Combos", "कॉम्बो"],
                            ["rudraksh", "Rudraksha", "रुद्राक्ष"],
                            ["anklet", "Anklets", "पायल"],
                            ["pendant", "Pendants", "पेंडेंट"],
                            ["tumble", "Tumbles", "टम्बल"],
                            ["raw", "Raw stones", "प्राकृतिक पत्थर"],
                          ]
                      ).map(([key, en, hi]) => (
                        <P
                          key={en}
                          onPress={() => search(key)}
                          style={{
                            paddingHorizontal: 15,
                            paddingVertical: 10,
                            backgroundColor: q === key ? ink : "#eee9f5",
                            borderRadius: 22,
                          }}
                        >
                          <T
                            style={{
                              fontSize: 13,
                              color: q === key ? "white" : ink,
                              fontWeight: "600",
                            }}
                          >
                            {t(en, hi)}
                          </T>
                        </P>
                      ))}
                    </ScrollView>
                    {page===3&&<ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{gap:7}}>{[["featured","Featured","चुनिंदा"],["low","Price ↑","कम कीमत"],["high","Price ↓","अधिक कीमत"],["name","A–Z","नाम"]].map(([k,en,hi])=><P key={k} onPress={()=>setSort(k)} style={{borderWidth:1,borderColor:sort===k?plum:line,borderRadius:12,padding:9,backgroundColor:sort===k?"#eee7fa":"white"}}><T style={{fontSize:12,fontWeight:"600",color:plum}}>{t(en,hi)}</T></P>)}</ScrollView>}
                    <T style={small}>{cards.length} {page===1?t("experts","ज्योतिषी"):t("products","उत्पाद")}</T>
                    {notice(page === 1 ? 0 : 1)}
                    {!cards.length && (
                      <T style={small}>
                        {t(
                          "No matches. Try another search or change the heart filter.",
                          "कोई परिणाम नहीं। खोज या पसंदीदा फ़िल्टर बदलें।",
                        )}
                      </T>
                    )}
                    {page === 1 ? (
                      cards.map(person)
                    ) : (
                      <V
                        style={{
                          flexDirection: "row",
                          flexWrap: "wrap",
                          justifyContent: "space-between",
                          rowGap: 12,
                        }}
                      >
                        {cards.map((p) => (
                          <V
                            key={p.path}
                            style={{
                              ...box,
                              width: "48.6%",
                              padding: 10,
                              gap: 8,
                              borderRadius: 18,
                            }}
                          >
                            <P
                              accessibilityLabel={p.name}
                              onPress={() => open(p.path)}
                              style={{ gap: 8, flex: 1 }}
                            >
                              <Photo item={p} size="100%" />
                              <T
                                style={{
                                  ...bold,
                                  fontSize: 14,
                                  lineHeight: 19,
                                }}
                              >
                                {p.name.replace(/^Jeevaniti /, "")}
                              </T>
                            </P>
                            <V
                              style={{
                                position: "absolute",
                                top: 9,
                                right: 9,
                                backgroundColor: "white",
                                borderRadius: 24,
                                padding: 6,
                              }}
                            >
                              {heart(p)}
                            </V>
                            {p.variants.map((v) => (
                              <V key={v.id} style={{ gap: 8 }}>
                                {live[1] && (
                                  <T style={{ ...bold, fontSize: 17 }}>
                                    {v.title === "Default Title"
                                      ? ""
                                      : v.title + " · "}
                                    ₹{v.price}
                                  </T>
                                )}
                                <P
                                  accessibilityRole="button"
                                  disabled={live[1] && !v.available}
                                  style={{
                                    ...row,
                                    justifyContent: "center",
                                    borderRadius: 12,
                                    paddingVertical: 12,
                                    backgroundColor:
                                      live[1] && !v.available ? muted : plum,
                                    gap: 5,
                                  }}
                                  onPress={() => {
                                    if (!live[1]) return open(p.path);
                                    change(v.id, (userRef.current.bag[v.id] || 0) + 1);
                                    go(5);
                                  }}
                                >
                                  <Icon
                                    name="bag-add-outline"
                                    color="white"
                                    size={16}
                                  />
                                  <T
                                    style={{
                                      fontSize: 13,
                                      color: "white",
                                      fontWeight: "600",
                                    }}
                                  >
                                    {!live[1]
                                      ? t("View details", "विवरण देखें")
                                      : v.available
                                        ? t("Add to bag", "बैग में डालें")
                                        : t("Sold out", "स्टॉक खत्म")}
                                  </T>
                                </P>
                              </V>
                            ))}
                          </V>
                        ))}
                      </V>
                    )}
                    <Button
                      light
                      label={t("Refresh", "रीफ्रेश करें")}
                      onPress={sync}
                      disabled={busy}
                    />
                  </>
                )}
                {page === 2 && (
                  <>
                    <Button
                      icon="planet-outline"
                      label={t("Generate Kundali", "जन्म कुंडली बनाएँ")}
                      onPress={() => open("/kundali")}
                    />
                    {heading("Your numbers", "आपके अंक")}
                    <V style={box}>
                      <T style={bold}>
                        {t("Date of birth", "जन्म तारीख")} · DD/MM/YYYY
                      </T>
                      <TextInput
                        style={field}
                        placeholder="24/08/1996"
                        placeholderTextColor={muted}
                        value={dob}
                        maxLength={10}
                        keyboardType="number-pad"
                        onChangeText={(v) => {
                          date(
                            v
                              .replace(/\D/g, "")
                              .slice(0, 8)
                              .replace(/^(\d{2})(\d)/, "$1/$2")
                              .replace(/^(.{5})(\d)/, "$1/$2"),
                          );
                          result(null);
                        }}
                      />
                      <Button
                        label={t("Calculate", "गणना करें")}
                        onPress={() =>
                          birth(dob)
                            ? result(birth(dob))
                            : Alert.alert(
                                t(
                                  "Enter a valid birth date",
                                  "सही जन्म तारीख लिखें",
                                ),
                              )
                        }
                      />
                    </V>
                    {answer &&
                      ["day", "path"].map((k, i) => (
                        <V key={k} style={{ ...box, ...row }}>
                          <T
                            style={{
                              ...title,
                              fontSize: 44,
                              color: plum,
                              width: 50,
                              textAlign: "center",
                            }}
                          >
                            {answer[k]}
                          </T>
                          <V style={{ flex: 1 }}>
                            <T style={bold}>
                              {i
                                ? t("Life path", "भाग्यांक")
                                : t("Birth number", "मूलांक")}{" "}
                              · {t(themes, hiThemes)[answer[k] - 1]}
                            </T>
                            <T style={small}>
                              {i
                                ? t(
                                    "Sum of all date digits, reduced to one digit.",
                                    "पूरी तारीख के अंकों का एक अंक तक योग।",
                                  )
                                : t(
                                    "Day of birth reduced to one digit.",
                                    "जन्म दिन के अंकों का एक अंक तक योग।",
                                  )}
                            </T>
                          </V>
                        </V>
                      ))}
                    <T style={small}>
                      {t(
                        "Traditional numerology for reflection. This calculator reduces every number to 1–9.",
                        "पारंपरिक अंक ज्योतिष के अनुसार आत्मचिंतन के लिए। सभी अंक 1–9 तक जोड़े जाते हैं।",
                      )}
                    </T>
                    <Button
                      light
                      label={t("Find a numerologist", "अंक ज्योतिषी खोजें")}
                      onPress={() => {
                        go(1);
                        search("numerolog");
                      }}
                    />
                  </>
                )}
                {page === 4 && (
                  <>
                    {heading("My profile", "मेरी प्रोफ़ाइल")}
                    <Button
                      label={t(
                        "Consultation account & bookings",
                        "परामर्श खाता और बुकिंग",
                      )}
                      onPress={() => open("/my-bookings")}
                    />
                    <T style={small}>
                      {t(
                        "Optional details saved only on this phone. Sign in to Shopify separately for orders.",
                        "ये वैकल्पिक विवरण इसी फोन पर सेव होंगे। ऑर्डर के लिए Shopify पर अलग लॉगिन करें।",
                      )}
                    </T>
                    <V style={box}>
                      {input("name", "Name", "नाम", { maxLength: 40 })}
                      {input(
                        "phone",
                        "Indian mobile number",
                        "भारतीय मोबाइल नंबर",
                        { keyboardType: "phone-pad", maxLength: 10 },
                      )}
                      {input(
                        "dob",
                        "Birth date · DD/MM/YYYY",
                        "जन्म तारीख · DD/MM/YYYY",
                        { maxLength: 10 },
                      )}
                      {input(
                        "note",
                        "My consultation questions",
                        "परामर्श के लिए मेरे सवाल",
                        {
                          multiline: true,
                          maxLength: 200,
                          style: {
                            ...field,
                            minHeight: 90,
                            textAlignVertical: "top",
                          },
                        },
                      )}
                      <Button
                        label={t("Save profile", "प्रोफ़ाइल सेव करें")}
                        onPress={() => {
                          if (draft.phone && !/^[6-9]\d{9}$/.test(draft.phone))
                            return Alert.alert(
                              t(
                                "Check your mobile number",
                                "मोबाइल नंबर जाँचें",
                              ),
                            );
                          if (draft.dob && !birth(draft.dob))
                            return Alert.alert(
                              t("Check your birth date", "जन्म तारीख जाँचें"),
                            );
                          save({
                            name: draft.name.trim(),
                            phone: draft.phone,
                            dob: draft.dob,
                            note: draft.note,
                          });
                          go(0);
                        }}
                      />
                      {!!draft.note && (
                        <Button
                          light
                          label={t("Copy questions", "सवाल कॉपी करें")}
                          onPress={async () => {
                            await Clipboard.setStringAsync(draft.note);
                            Alert.alert(t("Copied", "कॉपी किया"));
                          }}
                        />
                      )}
                    </V>
                    <Button
                      light
                      label={t(
                        "Shopify login & orders",
                        "Shopify लॉगिन और ऑर्डर",
                      )}
                      onPress={() => open("/account/login")}
                    />
                    <Button
                      light
                      label={t("Contact support", "सहायता")}
                      onPress={() => open("/pages/contact")}
                    />
                    <Button
                      light
                      label={t("Privacy policy", "गोपनीयता नीति")}
                      onPress={() => open("/policies/privacy-policy")}
                    />
                    <Button
                      light
                      label={t("Clear local data", "फोन का डेटा हटाएँ")}
                      onPress={() =>
                        Alert.alert(
                          t(
                            "Remove profile, favourites and bag?",
                            "प्रोफ़ाइल, पसंदीदा और बैग हटाएँ?",
                          ),
                          "",
                          [
                            { text: t("Cancel", "रद्द करें") },
                            {
                              text: t("Remove", "हटाएँ"),
                              style: "destructive",
                              onPress: () => {
                                Store.deleteItemAsync("accountToken").catch(
                                  () => Alert.alert("Sign out manually"),
                                );
                                save(empty);
                                edit(empty);
                                date("");
                                result(null);
                                go(0);
                              },
                            },
                          ],
                        )
                      }
                    />
                  </>
                )}
                {page === 5 && (
                  <>
                    {heading("Shopping bag", "शॉपिंग बैग")}
                    {notice(1)}
                    {!live[0]&&<V style={box}><T style={small}>{t("Reconnect to the app server to check out.","चेकआउट के लिए ऐप सर्वर से दोबारा कनेक्ट करें।")}</T></V>}
                    {!count && (
                      <T style={small}>
                        {t("Your bag is empty.", "आपका बैग खाली है।")}
                      </T>
                    )}
                    {!!count&&cart.length!==Object.keys(u.bag).length&&<V style={box}><T style={small}>{t("Some saved items are no longer in the catalog. Remove them to continue.","कुछ सेव किए उत्पाद अब कैटलॉग में नहीं हैं। हटाकर आगे बढ़ें।")}</T><Button light label={t("Remove unavailable items","अनुपलब्ध उत्पाद हटाएँ")} onPress={()=>save({bag:Object.fromEntries(cart.map(v=>[v.id,v.n]))})}/></V>}
                    {cart.map((v) => (
                      <V key={v.id} style={box}>
                        <V style={row}>
                          <Photo item={v.p} />
                          <T style={{ ...bold, flex: 1 }}>
                            {v.p.name}
                            {v.title === "Default Title" ? "" : " · " + v.title}
                          </T>
                        </V>
                        <V style={row}>
                          <Button
                            light
                            label="−"
                            onPress={() => change(v.id, v.n - 1)}
                          />
                          <T style={bold}>{v.n}</T>
                          <Button
                            disabled={v.n === 20}
                            light
                            label="+"
                            disabled={v.n>=20}
                            onPress={() => change(v.id, v.n + 1)}
                          />
                          <T style={{ ...bold, flex: 1, textAlign: "right" }}>
                            {v.available
                              ? "₹" + v.n * v.price
                              : t("Sold out", "स्टॉक खत्म")}
                          </T>
                        </V>
                      </V>
                    ))}
                    {count > 0 && (
                      <>
                        {cart.length !== Object.keys(u.bag).length && (
                          <T style={small}>
                            {t(
                              "Item unavailable. Clear bag and add again.",
                              "उत्पाद उपलब्ध नहीं। बैग खाली करके दोबारा जोड़ें।",
                            )}
                          </T>
                        )}
                        <T style={title}>
                          {t("Subtotal", "कुल")} · ₹
                          {cart.reduce((s, v) => s + v.price * v.n, 0)}
                        </T>
                        <T style={small}>
                          {t(
                            "Final prices and delivery appear in the secure checkout inside the app. Clear your bag only after confirming your order.",
                            "सही कीमत और डिलीवरी ऐप के चेकआउट में देखें। ऑर्डर के बाद बैग खाली करें।",
                          )}
                        </T>
                        {studio?.settings?.enabled === false ? (
                          <T style={small}>
                            {t("Checkout is paused", "चेकआउट अभी बंद है")}
                          </T>
                        ) : null}
                        {total < (studio?.settings?.minimum || 0) && (
                          <T style={small}>
                            {t("Minimum subtotal", "न्यूनतम राशि")} ₹
                            {studio.settings.minimum}
                          </T>
                        )}
                        <Button
                          label={checking?t("Checking stock…","स्टॉक जाँच रहे हैं…"):t("Continue to checkout", "चेकआउट करें")}
                          disabled={
                            studio?.settings?.enabled === false ||
                            total < (studio?.settings?.minimum || 0) ||
                            checking ||
                            !live[0] ||
                            !live[1] ||
                            busy ||
                            cart.some((v) => !v.available) ||
                            cart.length !== Object.keys(u.bag).length
                          }
                          onPress={() => checkout(u.bag)}
                        />
                        <Button
                          light
                          label={t("Clear bag", "बैग खाली करें")}
                          onPress={() => save({ bag: {} })}
                        />
                      </>
                    )}
                    <Button
                      light
                      label={t("Continue shopping", "और खरीदें")}
                      onPress={() => go(3)}
                    />
                  </>
                )}
              </ScrollView>
            </KeyboardAvoidingView>
            <V
              style={{
                ...row,
                gap: 0,
                backgroundColor: "white",
                borderTopWidth: 1,
                borderColor: line,
                paddingVertical: 9,
              }}
            >
              {tabs.map(([en, hi, icon], i) => {
                const active = (page === 5 ? 3 : page) === i,
                  color = active ? plum : muted;
                return (
                  <P
                    accessibilityRole="tab"
                    accessibilityState={{ selected: active }}
                    key={en}
                    onPress={() => go(i)}
                    style={{
                      flex: 1,
                      alignItems: "center",
                      gap: 4,
                      backgroundColor: active ? "#f1eafb" : "transparent",
                      borderRadius: 16,
                      paddingVertical: 7,
                    }}
                  >
                    <Icon
                      name={icon + (active ? "" : "-outline")}
                      size={22}
                      color={color}
                    />
                    <T style={{ fontSize: 11, fontWeight: "600", color }}>
                      {t(en, hi)}
                    </T>
                  </P>
                );
              })}
            </V>
          </>
        )}
      </SafeAreaView>
    </SafeAreaProvider>
  );
}
