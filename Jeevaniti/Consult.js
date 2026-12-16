import SlotBoard from "./SlotBoard";
import RazorpayCheckout from "react-native-razorpay";
import {timeLabel} from "./experience";
import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  TextInput,
  Pressable,
  Alert,
  ActivityIndicator,
} from "react-native";
import {Ionicons} from "@expo/vector-icons";
import * as Store from "expo-secure-store";
import { base } from "./connection.json";
import { Linking } from "react-native";
import { registerPush } from "./push";
export const PRIVACY_URL = "https://jeevaniti.com/policies/privacy-policy";
export async function request(route, body = {}, token = "") {
  const controller = new AbortController(),
    timer = setTimeout(() => controller.abort(), 13000);
  try {
    const res = await fetch(base + "/api/" + route, {
      method: "POST",
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + token,
      },
      body: JSON.stringify(body),
    });
    const data = await res.json();
    if (!res.ok) {
      const err = new Error(data.error || "Request failed");
      err.status = res.status;
      throw err;
    }
    return data;
  } finally {
    clearTimeout(timer);
  }
}
const card = {
    padding: 16,
    gap: 12,
    borderRadius: 19,
    backgroundColor: "white",
    borderWidth: 1,
    borderColor: "#e6def2",
  },
  h = { fontSize: 19, fontWeight: "700", color: "#261740" },
  txt = { color: "#605572", lineHeight: 22, fontSize: 15 },
  field = {
    ...txt,
    color: "#27183c",
    padding: 12,
    borderWidth: 1,
    borderColor: "#ded6ec",
    borderRadius: 12,
  },
  purple = "#59318d";
function Field({ label, update, ...props }) {
  return (
    <View style={{ gap: 5 }}>
      <Text style={txt}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        style={field}
        onChangeText={update}
        {...props}
      />
    </View>
  );
}
export default function Consult({ initialSlot, item, t, Button, sync, Photo, mineOnly, visit, studio }) {
  const [token, auth] = useState(""),
    [name, N] = useState(""),
    [phone, P] = useState(""),
    [password, W] = useState(""),
    [view, S] = useState("in"),
    [code, setCode] = useState(""),
    [sent, setSent] = useState(0),
    [hint, setHint] = useState(""),
    [removing, setRemoving] = useState(false),
    [tick, setTick] = useState(0),
    [me, M] = useState(null),
    [slot, pick] = useState(item?.slots?.includes(initialSlot) ? initialSlot : ""),
    [topic, Q] = useState(""),
    [mode, setMode] = useState(""),
    [writing, R] = useState({}),
    [busy, B] = useState(true),
    [error, E] = useState("");
  const signup = view === "up";
  const otpOn = studio?.auth?.otp === true;
  const needsCode = otpOn && view !== "in";
  const wait = Math.max(0, 30 - Math.floor((Date.now() - sent) / 1000));
  useEffect(() => {
    if (!sent || wait <= 0) return;
    const id = setTimeout(() => setTick(tick + 1), 1000);
    return () => clearTimeout(id);
  }, [sent, tick]);
  const switchView = (v) => { S(v); E(""); setCode(""); setSent(0); setHint(""); };
  const sendCode = () =>
    work(async () => {
      const r = await request("otpSend", { phone, purpose: view === "up" ? "register" : view === "otp" ? "login" : "reset" });
      setSent(Date.now());
      setHint(r.devCode ? t("Test mode code: ", "टेस्ट कोड: ") + r.devCode : t("If this number can receive it, a 6-digit code was sent by SMS.", "यदि यह नंबर सही है तो 6 अंकों का कोड SMS से भेजा गया है।"));
    });
  const payment=studio?.consultationPayment;
  const live = payment?.mode === "live";
  const paymentReady=payment?.provider==="razorpay"&&payment?.enabled===true&&(payment?.mode==="test"||live);
  async function checkout(order){
    if(order.paid)return true;
    let response;
    try{
      response=await RazorpayCheckout.open({key:order.key,order_id:order.orderId,amount:String(order.amount),currency:"INR",name:"Jeevaniti",description:live?"Consultation":"Test consultation · no real charge",theme:{color:purple}});
    }catch(e){
      Alert.alert(t("Checkout closed","भुगतान बंद"),t("Check or resume your test payment under My bookings.","मेरी बुकिंग में टेस्ट भुगतान जाँचें या फिर शुरू करें।"));
      return false;
    }
    if(!response?.razorpay_payment_id||!response?.razorpay_signature) return false;
    const verified=await request("paymentVerify",{id:order.id,paymentId:response.razorpay_payment_id,signature:response.razorpay_signature},token);
    return verified.paid===true;
  }
  const startPayment=()=>work(async()=>{
    const order=await request("paymentStart",{path:item.path,slot,fee:item.fee,topic,mode},token);
    let paid=false;
    try{paid=await checkout(order);}finally{await load(token);await sync();}
    Alert.alert(paid?(live?t("Booking confirmed","बुकिंग की पुष्टि"):t("Test booking confirmed","टेस्ट बुकिंग की पुष्टि")):(live?t("Payment not verified yet","भुगतान अभी सत्यापित नहीं"):t("Test payment not verified yet","टेस्ट भुगतान अभी सत्यापित नहीं")));
    visit?.("/my-bookings");
  });
  const checkPayment=(id,resume=false)=>work(async()=>{
    const order=await request(resume?"paymentResume":"paymentVerify",{id},token);
    const paid=resume?await checkout(order):order.paid;
    await load(token);await sync();
    Alert.alert(paid?(live?t("Booking confirmed","बुकिंग की पुष्टि"):t("Test booking confirmed","टेस्ट बुकिंग की पुष्टि")):(live?t("Payment not verified yet","भुगतान अभी सत्यापित नहीं"):t("Test payment not verified yet","टेस्ट भुगतान अभी सत्यापित नहीं")));
  });
  async function work(fn) {
    B(true);
    E("");
    try {
      await fn();
    } catch (e) {
      if (e.status === 401) {
        auth("");
        M(null);
        await Store.deleteItemAsync("accountToken");
      }
      if(e.status===409)await sync();
      E(
        e.status
          ? e.message
          : t(
              "Check your connection to Jeevaniti and retry.",
              "कनेक्शन जाँचें और दोबारा प्रयास करें।",
            ),
      );
    } finally {
      B(false);
    }
  }
  async function load(k) {
    M(await request("mine", {}, k));
  }
  useEffect(() => {
    work(async () => {
      const k = await Store.getItemAsync("accountToken");
      if (k) {
        auth(k);
        await load(k);
        registerPush(k);
      }
    });
  }, []);
  const submit = () =>
    work(async () => {
      if (view === "reset") {
        await request("resetPassword", { phone, otp: code, password });
        Alert.alert(t("Password changed", "पासवर्ड बदल गया"), t("Sign in with your new password.", "नए पासवर्ड से लॉगिन करें।"));
        switchView("in");
        W("");
        return;
      }
      const data = view === "otp"
        ? await request("otpLogin", { phone, otp: code })
        : await request("auth", { name, phone, password, register: signup, ...(signup && otpOn ? { otp: code } : {}) });
      if(typeof data.token!=="string"||!data.token)throw Error("Invalid token");
      await Store.setItemAsync("accountToken", data.token);
      auth(data.token);
      W("");
      switchView("in");
      await load(data.token);
      registerPush(data.token);
    });
  const removeAccount = () =>
    work(async () => {
      await request("deleteAccount", { password }, token);
      await Store.deleteItemAsync("accountToken");
      await Store.deleteItemAsync("pushSent").catch(() => {});
      auth(""); M(null); W(""); setRemoving(false); switchView("in");
      Alert.alert(t("Account deleted", "खाता हटाया गया"), t("Your account and personal details were removed.", "आपका खाता और निजी विवरण हटा दिए गए।"));
    });
  const logout = () =>
    work(async () => {
      try {
        await request("logout", {}, token);
      } finally {
        await Store.deleteItemAsync("accountToken");
        auth("");
        M(null);
        R({});
        N("");
        P("");
        switchView("in");
        setRemoving(false);
        setMode("");
        pick("");
        Q("");
      }
    });
  const action = (route, id, text) =>
    work(async () => {
      await request(route, { id, status: "Cancelled", text }, token);
      R({ ...writing, [id]: "" });
      await load(token);
      sync();
    });
  return (
    <>
      {!!item && (
        <>
          <View style={{...card,backgroundColor:'#33204f',borderColor:'#33204f',padding:18}}>
            <View style={{flexDirection:'row',alignItems:'center',gap:12}}>
              {Photo&&<Photo item={item} size={66}/>}
              <View style={{flex:1,gap:5}}><Text style={{fontSize:11,fontWeight:'700',color:'#ffda90'}}>{t('PERSONAL CONSULTATION','व्यक्तिगत परामर्श')}</Text><Text style={{...h,color:'white'}}>{item.name}</Text><Text style={{...txt,color:'#ddd1ee',fontSize:13}}>{item.facts}</Text></View>
            </View>
            <View style={{borderTopWidth:1,borderColor:'#67517d',paddingTop:12,flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:8}}>
              <View style={{flex:1,gap:4}}><Text style={{color:'#ddd1ee',fontSize:12}}>{t('Consultation fee','परामर्श शुल्क')}</Text><Text style={{fontSize:23,fontWeight:'800',color:'#ffda90'}}>{item.fee>0?'₹'+item.fee:t('Fee not set','शुल्क तय नहीं')}</Text></View>
              <View style={{backgroundColor:'#52386d',padding:10,borderRadius:12,flexDirection:'row',gap:6,alignItems:'center'}}><Ionicons name="time-outline" size={18} color="#ffda90"/><Text style={{color:'white',fontSize:12}}>{t('30 minutes','30 मिनट')}</Text></View>
            </View>
          </View>
          <View style={card}>
            <Text style={h}>{t('01. Preferred consultation mode','01. पसंदीदा परामर्श माध्यम')}</Text>
            <View style={{flexDirection:'row',gap:10}}>{[['Video call','वीडियो कॉल','videocam-outline'],['Audio call','ऑडियो कॉल','call-outline']].map(([en,hi,icon])=><Pressable key={en} accessibilityRole="button" accessibilityState={{selected:mode===en}} onPress={()=>setMode(en)} style={{flex:1,alignItems:'center',padding:14,gap:6,borderRadius:12,borderWidth:1,borderColor:mode===en?purple:'#e6def2',backgroundColor:mode===en?'#eee5fa':'#f8f7fa'}}><Ionicons name={icon} size={25} color={purple}/><Text style={{fontWeight:'700',color:purple}}>{t(en,hi)}</Text></Pressable>)}</View>
            <Text style={{...txt,fontSize:12}}>{t('Preference only. Actual call availability will be enabled with the booking service.','केवल पसंद। कॉल सुविधा बुकिंग सेवा के साथ चालू होगी।')}</Text>
          </View>
          <View style={card}><SlotBoard {...{item,slot,pick,t,sync}} disabled={busy}/></View>
          <View style={card}>
            <Text style={h}>{t('04. Your consultation concern','04. परामर्श का विषय')}</Text>
            <Field label={t('Topic for the consultation','परामर्श का विषय')} update={Q} value={topic} maxLength={400} multiline placeholder={t('Career, marriage, relationship, business…','करियर, विवाह, रिश्ते, व्यवसाय…')}/>
          </View>
          <View style={card} testID="consultation-summary">
            <Text style={h}>{t('Booking summary','बुकिंग विवरण')}</Text>
            {[[t('Astrologer','ज्योतिषी'),item.name],[t('Date','तारीख'),slot?slot.slice(0,10):'—'],[t('Time · IST','समय · IST'),slot?timeLabel(slot):'—'],[t('Duration','अवधि'),t('30 minutes','30 मिनट')],[t('Preferred mode','पसंदीदा माध्यम'),mode?t(mode,mode==='Video call'?'वीडियो कॉल':'ऑडियो कॉल'):'—']].map(([key,value])=><View key={key} style={{flexDirection:'row',justifyContent:'space-between',gap:12}}><Text style={{...txt,flex:1}}>{key}</Text><Text style={{color:'#27183c',fontWeight:'600',flex:1,textAlign:'right'}}>{value}</Text></View>)}
            <View style={{borderTopWidth:1,borderColor:'#e6def2',paddingTop:12,flexDirection:'row',justifyContent:'space-between',alignItems:'center'}}><Text style={h}>{t('Total payable','कुल देय')}</Text><Text style={{fontSize:23,fontWeight:'800',color:purple}}>{item.fee>0?'₹'+item.fee:'—'}</Text></View>
            <Button disabled={!paymentReady||busy||!token||!item.slots?.includes(slot)||!mode||topic.trim().length<2||!(item.fee>0)} label={t('Book & Pay','बुक करें और भुगतान करें')+(item.fee>0?' ₹'+item.fee:'')} icon="lock-closed-outline" onPress={startPayment}/>
            <Text style={{...txt,fontSize:12}}>{paymentReady?(live?t('Secure payment by Razorpay · UPI, cards, net banking. Sign in and complete the details above.','Razorpay से सुरक्षित भुगतान · UPI, कार्ड, नेट बैंकिंग।'):t('Razorpay TEST MODE · No real charge. Use dummy data only. Sign in and complete the details above.','Razorpay टेस्ट मोड · कोई असली भुगतान नहीं। केवल टेस्ट डेटा प्रयोग करें।')):t('In-app payment is not connected yet. No payment or booking will be created.','ऐप भुगतान अभी कनेक्ट नहीं है। कोई भुगतान या बुकिंग नहीं होगी।')}</Text>
          </View>
        </>
      )}
      {!!error && <Text style={{ color: "#a02643" }}>{error}</Text>}
      {busy && <ActivityIndicator color={purple} />}
      {!token && (mineOnly || !!slot) ? (
        <View style={card}>
          <Text style={h}>
            {view === "up" ? t("Create account", "खाता बनाएँ")
              : view === "reset" ? t("Reset password", "पासवर्ड बदलें")
              : view === "otp" ? t("Sign in with SMS code", "SMS कोड से लॉगिन")
              : t("Consultation sign in", "परामर्श लॉगिन")}
          </Text>
          {signup && <Field label={t("Name", "नाम")} value={name} update={N} maxLength={60} />}
          <Field label={t("Mobile number", "मोबाइल नंबर")} value={phone} update={(v) => P(v.replace(/\D/g, ""))} keyboardType="phone-pad" maxLength={10} />
          {needsCode && (
            <>
              <Button light disabled={busy || phone.length !== 10 || wait > 0} label={wait > 0 ? t("Resend code in ", "कोड दोबारा भेजें ") + wait + "s" : sent ? t("Resend code", "कोड दोबारा भेजें") : t("Send code", "कोड भेजें")} onPress={sendCode} />
              {!!hint && <Text style={{ ...txt, fontSize: 13 }}>{hint}</Text>}
              {!!sent && <Field label={t("6-digit code", "6 अंकों का कोड")} value={code} update={(v) => setCode(v.replace(/\D/g, ""))} keyboardType="number-pad" maxLength={6} autoComplete="sms-otp" textContentType="oneTimeCode" />}
            </>
          )}
          {view !== "otp" && (
            <Field label={view === "reset" ? t("New password · 8+ characters", "नया पासवर्ड · कम से कम 8 अक्षर") : t("Password · 8+ characters", "पासवर्ड · कम से कम 8 अक्षर")} secureTextEntry value={password} update={W} maxLength={100} autoCapitalize="none" />
          )}
          <Button
            disabled={busy || phone.length !== 10 || (view !== "otp" && password.trim().length < 8) || (signup && name.trim().length < 2) || (needsCode && code.length !== 6)}
            label={view === "up" ? t("Register", "रजिस्टर करें") : view === "reset" ? t("Set new password", "नया पासवर्ड रखें") : t("Sign in", "लॉगिन करें")}
            onPress={submit}
          />
          {view === "in" && otpOn && <Button light label={t("Sign in with SMS code instead", "SMS कोड से लॉगिन करें")} onPress={() => switchView("otp")} />}
          {view === "in" && otpOn && <Button light label={t("Forgot password?", "पासवर्ड भूल गए?")} onPress={() => switchView("reset")} />}
          {view !== "in" && <Button light label={t("Back to sign in", "लॉगिन पर वापस")} onPress={() => switchView("in")} />}
          {view === "in" && <Button light label={t("Create an account", "नया खाता बनाएँ")} onPress={() => switchView("up")} />}
          {view === "in" && !otpOn && <Text style={{ ...txt, fontSize: 12 }}>{t("Forgot password? Contact Jeevaniti support to reset it.", "पासवर्ड भूल गए? रीसेट के लिए जीवन नीति सहायता से संपर्क करें।")}</Text>}
          <Text style={txt}>
            {base.startsWith("http:")
              ? t(
                  "Local test • Use test details only.",
                  "लोकल टेस्ट • सिर्फ़ टेस्ट डेटा भरें।",
                )
              : t(
                  "Separate from your Shopify account.",
                  "यह Shopify खाते से अलग है।",
                )}
          </Text>
        </View>
      ) : token ? (
        <>
          {!mineOnly&&<Button light label={t("My bookings","मेरी बुकिंग")} onPress={()=>visit?.("/my-bookings")}/>}
          {mineOnly&&<><View style={card}>
            <Text style={h}>
              {me?.user?.name} · {t("My bookings", "मेरी बुकिंग")}
            </Text>
            <Button
              light
              disabled={busy}
              label={t(
                "Refresh messages & bookings",
                "बुकिंग और संदेश अपडेट करें",
              )}
              onPress={() => work(() => load(token))}
            />
            {me && !me.bookings.length && (
              <Text style={txt}>{t("No bookings yet", "कोई बुकिंग नहीं")}</Text>
            )}
          </View>
          {me?.bookings.map((b) => (
            <View style={card} key={b.id}>
              <Text style={h}>{b.name}</Text>
              <Text style={{ color: purple, fontWeight: "700" }}>
                {b.slot.replace("T", " · ")} IST ·{" "}
                {t(
                  b.status,
                  {
                    "Payment pending": "भुगतान लंबित",
                    Pending: "लंबित",
                    Cancelled: "रद्द",
                    Confirmed: "पुष्टि हुई",
                    Completed: "पूर्ण",
                    Refunded: "धनवापसी हुई",
                  }[b.status],
                )}
              </Text>
              <Text style={txt}>{b.topic}</Text>
              {b.payment&&<Text style={txt}>{live?t('Razorpay payment','Razorpay भुगतान'):t('Razorpay test payment','Razorpay टेस्ट भुगतान')} · ₹{b.payment.amount/100} · {b.payment.payment_id?t('Verified','सत्यापित'):t('Not verified','असत्यापित')}</Text>}
              {b.status==='Payment pending'&&b.payment?.order_id&&<><Button light disabled={busy} label={t('Check payment','भुगतान जाँचें')} onPress={()=>checkPayment(b.id)}/><Button disabled={busy||!paymentReady||Date.parse(b.slot+":00+05:30")<=Date.now()} label={live?t('Resume payment','भुगतान फिर शुरू करें'):t('Resume test payment','टेस्ट भुगतान फिर शुरू करें')} onPress={()=>checkPayment(b.id,true)}/></>}
              {b.messages.map((m, i) => (
                <View
                  key={i}
                  style={{
                    backgroundColor:
                      m.author === "Team" ? "#ede6fb" : "#f7f5fb",
                    padding: 12,
                    borderRadius: 12,
                  }}
                >
                  <Text style={{ fontWeight: "600" }}>
                    {m.author === "Team"
                      ? t("Jeevaniti team", "जीवन नीति टीम")
                      : t("You", "आप")}
                  </Text>
                  <Text style={txt}>{m.body}</Text>
                </View>
              ))}
              {["Pending", "Confirmed"].includes(b.status) && (
                <>
                  <Field
                    label={t("Message the team", "टीम को संदेश")}
                    value={writing[b.id] || ""}
                    update={(v) => R({ ...writing, [b.id]: v })}
                    multiline
                    maxLength={1000}
                  />
                  <Button
                    disabled={busy || !writing[b.id]?.trim()}
                    label={t("Send", "भेजें")}
                    onPress={() => action("message", b.id, writing[b.id])}
                  />
                  {Date.parse(b.slot + ":00+05:30") > Date.now() && (
                    <Button
                      disabled={busy}
                      light
                      label={t("Cancel booking", "बुकिंग रद्द करें")}
                      onPress={() =>
                        Alert.alert(
                          t("Cancel this booking?", "बुकिंग रद्द करें?"),
                          "",
                          [
                            { text: t("Keep", "नहीं") },
                            {
                              text: t("Cancel booking", "हाँ"),
                              onPress: () => action("status", b.id),
                            },
                          ],
                        )
                      }
                    />
                  )}
                </>
              )}
            </View>
          ))}
          <Button
            light
            disabled={busy}
            label={t("Sign out", "लॉगआउट")}
            onPress={logout}
          />
          <View style={card}>
            <Text style={h}>{t("Account & privacy", "खाता और गोपनीयता")}</Text>
            <Button light label={t("Privacy policy", "गोपनीयता नीति")} onPress={() => Linking.openURL(PRIVACY_URL)} />
            {!removing ? (
              <Button light disabled={busy} label={t("Delete my account", "मेरा खाता हटाएँ")} onPress={() => { setRemoving(true); W(""); }} />
            ) : (
              <>
                <Text style={txt}>{t("This removes your login, saved phone tokens and name from bookings. Unpaid bookings are cancelled. Paid booking records are kept without your name for tax law.", "इससे आपका लॉगिन और बुकिंग से नाम हट जाएगा। अवैतनिक बुकिंग रद्द होंगी। भुगतान वाले रिकॉर्ड कर-कानून के लिए बिना नाम के रखे जाते हैं।")}</Text>
                <Field label={t("Enter your password to confirm", "पुष्टि के लिए पासवर्ड डालें")} secureTextEntry value={password} update={W} maxLength={100} autoCapitalize="none" />
                <Button disabled={busy || password.length < 1} label={t("Delete permanently", "स्थायी रूप से हटाएँ")} onPress={() => Alert.alert(t("Delete account?", "खाता हटाएँ?"), t("This cannot be undone.", "इसे वापस नहीं किया जा सकता।"), [{ text: t("Keep", "रखें") }, { text: t("Delete", "हटाएँ"), style: "destructive", onPress: removeAccount }])} />
                <Button light label={t("Keep my account", "खाता रखें")} onPress={() => { setRemoving(false); W(""); }} />
              </>
            )}
          </View>
          </>}
        </>
      ):null}
    </>
  );
}
