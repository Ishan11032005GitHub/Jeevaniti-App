import React, { useEffect, useMemo, useRef, useState } from "react";
import { View, Text, Pressable, TextInput, ScrollView } from "react-native";
import Svg, { Path, Text as Label } from "react-native-svg";
import { calculate } from "./chart";
import { vimshottari, current as currentDasha, HI as lordHi } from "./dasha";
import { Ionicons as Icon } from "@expo/vector-icons";
import { pad, daysInMonth, dateValue, timeValue, dateLabel, timeLabel } from "./birth-input";
import { states, manifest, loadPlaces } from "./india-places";
import { searchPlaces, placeLabel } from "./place-search";
const names =
    "Aries Taurus Gemini Cancer Leo Virgo Libra Scorpio Sagittarius Capricorn Aquarius Pisces".split(
      " ",
    ),
  hin = "मेष वृषभ मिथुन कर्क सिंह कन्या तुला वृश्चिक धनु मकर कुंभ मीन".split(
    " ",
  );
const nak =
  "Ashwini|Bharani|Krittika|Rohini|Mrigashira|Ardra|Punarvasu|Pushya|Ashlesha|Magha|Purva Phalguni|Uttara Phalguni|Hasta|Chitra|Swati|Vishakha|Anuradha|Jyeshtha|Mula|Purva Ashadha|Uttara Ashadha|Shravana|Dhanishta|Shatabhisha|Purva Bhadrapada|Uttara Bhadrapada|Revati".split(
    "|",
  );
const nHi =
  "अश्विनी|भरणी|कृत्तिका|रोहिणी|मृगशिरा|आर्द्रा|पुनर्वसु|पुष्य|आश्लेषा|मघा|पूर्व फाल्गुनी|उत्तर फाल्गुनी|हस्त|चित्रा|स्वाति|विशाखा|अनुराधा|ज्येष्ठा|मूल|पूर्वाषाढ़ा|उत्तराषाढ़ा|श्रवण|धनिष्ठा|शतभिषा|पूर्व भाद्रपद|उत्तर भाद्रपद|रेवती".split(
    "|",
  );
const coords = [
  [160, 73],
  [80, 30],
  [30, 80],
  [80, 156],
  [30, 240],
  [80, 284],
  [160, 236],
  [240, 284],
  [290, 240],
  [240, 156],
  [290, 80],
  [240, 30],
];
const txt = { fontSize: 15, lineHeight: 22, color: "#493655" },
  head = { fontSize: 21, fontWeight: "700", color: "#2c173d" };
function Chart({ chart, t }) {
  const ps = chart.positions,
    sign = (i) => t(names[i], hin[i]);
  return (
    <>
      <Text style={head}>
        {t("Lagna", "लग्न")} · {sign(ps[0].sign)}
      </Text>
      <Text style={txt}>
        {t("Moon sign", "चंद्र राशि")} · {sign(ps[2].sign)}
        {"\n"}
        {t("Nakshatra", "नक्षत्र")} · {t(nak[chart.star], nHi[chart.star])} ·{" "}
        {t("Pada", "चरण")} {chart.pada}
      </Text>
      <View style={{ aspectRatio: 1, backgroundColor: "#fff6e4" }}>
        <Svg width="100%" height="100%" viewBox="0 0 320 320">
          <Path
            d="M1 1H319V319H1Z M1 1L319 319 M319 1L1 319 M160 1L319 160L160 319L1 160Z"
            stroke="#b78b49"
            fill="none"
          />
          {coords.map(([x, y], i) => {
            const items = ps
              .map((p, j) =>
                p.house === i + 1
                  ? [
                      "As",
                      "Su",
                      "Mo",
                      "Ma",
                      "Me",
                      "Ju",
                      "Ve",
                      "Sa",
                      "Ra",
                      "Ke",
                    ][j]
                  : null,
              )
              .filter(Boolean);
            return (
              <React.Fragment key={i}>
                <Label
                  x={x}
                  y={y - 7}
                  fill="#905632"
                  textAnchor="middle"
                  fontSize={11}
                >
                  {String(((ps[0].sign + i) % 12) + 1)}
                </Label>
                {items.length > 6 ? (
                  <Label x={x} y={y + 10} fontSize={10} textAnchor="middle">
                    {"×" + items.length}
                  </Label>
                ) : (
                  [0, 1, 2].map((j) => (
                    <Label
                      key={j}
                      x={x}
                      y={y + 6 + j * 10}
                      textAnchor="middle"
                      fill="#351b55"
                      fontSize={10}
                    >
                      {items.slice(2 * j, 2 * j + 2).join(" ")}
                    </Label>
                  ))
                )}
              </React.Fragment>
            );
          })}
        </Svg>
      </View>
      {ps.map((p, i) => {
        const min = Math.floor((p.longitude % 30) * 60);
        return (
          <View key={p.body} style={{ flexDirection: "row", gap: 4 }}>
            <Text style={{ ...txt, flex: 1, fontWeight: "600" }}>
              {t(
                p.body,
                "लग्न सूर्य चंद्र मंगल बुध गुरु शुक्र शनि राहु केतु".split(" ")[
                  i
                ],
              )}
            </Text>
            <Text style={{ ...txt, flex: 1 }}>{sign(p.sign)}</Text>
            <Text style={{ ...txt, flex: 1 }}>
              {Math.floor(min / 60)}°{String(min % 60).padStart(2, "0")}′
            </Text>
            <Text style={txt}>
              {t("H", "भाव ")}
              {p.house}
            </Text>
          </View>
        );
      })}
      <Dasha chart={chart} t={t} />
      <Text style={txt}>
        {t(
          "Approximate Lahiri ayanamsa · Whole sign houses · Mean lunar nodes. Chart numbers are zodiac signs.",
          "लगभग लाहिड़ी अयनांश · पूर्ण राशि भाव · मध्यम राहु-केतु। अंक राशियों के हैं।",
        )}
      </Text>
    </>
  );
}
function Dasha({ chart, t }) {
  const [open, setOpen] = useState(false);
  const data = useMemo(() => {
    try { return vimshottari(chart.positions[2].longitude, chart.utc); } catch { return null; }
  }, [chart]);
  if (!data) return null;
  const now = currentDasha(data);
  const lord = (l) => t(l, lordHi[l]);
  const day = (d) => d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });
  const year = (d) => d.toLocaleDateString("en-IN", { year: "numeric", timeZone: "Asia/Kolkata" });
  const nowMs = Date.now();
  return (
    <View testID="dasha" style={{ backgroundColor: "#f6f0ff", borderRadius: 14, padding: 14, gap: 8, borderWidth: 1, borderColor: "#e2d6f5" }}>
      <Text style={{ ...head, fontSize: 18 }}>{t("Vimshottari Dasha", "विंशोत्तरी दशा")}</Text>
      {now ? (
        <>
          <Text style={txt}>
            {t("Mahadasha", "महादशा")} · <Text style={{ fontWeight: "700", color: "#3b1d63" }}>{lord(now.md.lord)}</Text> · {t("until", "तक")} {day(now.md.end)}
          </Text>
          {now.ad && (
            <Text style={txt}>
              {t("Antardasha", "अंतर्दशा")} · <Text style={{ fontWeight: "700", color: "#3b1d63" }}>{lord(now.ad.lord)}</Text> · {day(now.ad.start)} – {day(now.ad.end)}
            </Text>
          )}
        </>
      ) : (
        <Text style={txt}>{t("Outside the 120-year cycle", "120 वर्ष चक्र से बाहर")}</Text>
      )}
      <Pressable accessibilityRole="button" onPress={() => setOpen(!open)} style={{ paddingVertical: 6 }}>
        <Text style={{ color: "#59318d", fontWeight: "700" }}>{open ? t("Hide full timeline", "पूरी समयरेखा छिपाएँ") : t("Show full timeline", "पूरी समयरेखा देखें")}</Text>
      </Pressable>
      {open && data.periods.map((p) => {
        const active = p.start.getTime() <= nowMs && nowMs < p.end.getTime();
        return (
          <View key={p.lord + p.start.toISOString()} style={{ flexDirection: "row", gap: 8, paddingVertical: 4, borderTopWidth: 1, borderColor: "#e8def6" }}>
            <Text style={{ ...txt, flex: 1, fontWeight: active ? "800" : "600", color: active ? "#3b1d63" : txt.color }}>{lord(p.lord)}{active ? " ●" : ""}</Text>
            <Text style={{ ...txt, flex: 1, textAlign: "right" }}>{year(p.start)} – {year(p.end)}</Text>
          </View>
        );
      })}
      <Text style={{ ...txt, fontSize: 12 }}>
        {t("From the Moon's nakshatra at birth. A birth time a few minutes off can move dates by weeks.", "जन्म के समय चंद्र नक्षत्र से। जन्म समय में कुछ मिनट का अंतर तिथियों को कुछ सप्ताह खिसका सकता है।")}
      </Text>
    </View>
  );
}
const accent = "#59318d", ink = "#291b42";
const inputStyle = {...txt, backgroundColor:"white", padding:14, borderRadius:12, borderColor:"#dcd3eb", borderWidth:1};
const panelStyle = {backgroundColor:"white",borderWidth:1,borderColor:"#e6deee",borderRadius:16,padding:12,gap:12};
const range=(n,start=0)=>Array.from({length:n},(_,i)=>i+start);
function ChoiceColumn({label,values,value,onChange,format=String}){
  const ref=useRef(null);
  useEffect(()=>{const i=values.indexOf(value);if(i>=0)ref.current?.scrollTo({y:Math.max(0,i*40-40),animated:false});},[value,values.length]);
  return <View style={{flex:1,minWidth:0,gap:5}}><Text style={{...txt,fontSize:12,textAlign:"center"}}>{label}</Text><ScrollView ref={ref} nestedScrollEnabled keyboardShouldPersistTaps="handled" style={{height:160,borderWidth:1,borderColor:"#e6deee",borderRadius:10}} onLayout={()=>{const i=values.indexOf(value);if(i>=0)ref.current?.scrollTo({y:Math.max(0,i*40-40),animated:false});}}>{values.map(v=><Pressable key={v} accessibilityRole="button" accessibilityState={{selected:v===value}} accessibilityLabel={`${label} ${format(v)}`} onPress={()=>onChange(v)} style={{height:40,justifyContent:"center",alignItems:"center",backgroundColor:v===value?accent:"white"}}><Text style={{fontSize:14,fontWeight:v===value?"700":"400",color:v===value?"white":ink}}>{format(v)}</Text></Pressable>)}</ScrollView></View>;
}
function PickerField({label,value,placeholder,icon,onPress,expanded}){
  return <View style={{gap:6}}><Text style={{...txt,fontWeight:"600"}}>{label}</Text><Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{expanded}} onPress={onPress} style={{...inputStyle,flexDirection:"row",alignItems:"center",gap:12,minHeight:56}}><Icon name={icon} size={22} color={accent}/><Text style={{...txt,flex:1,color:value?ink:"#817785"}}>{value||placeholder}</Text><Icon name={expanded?"chevron-up":"chevron-down"} size={20} color={accent}/></Pressable></View>;
}
export default function Kundali({ t, Button }) {
  const [f,F]=useState({date:"",time:"",place:"",lat:"",lon:"",offset:""});
  const [result,R]=useState(null),[error,E]=useState(""),[open,O]=useState(""),[advanced,A]=useState(false),[manual,M]=useState(false),[query,Q]=useState("");
  const [d,D]=useState({year:2000,month:1,day:1});
  const [clock,C]=useState({hour:12,minute:0,period:"AM"});
  const [draftError,DE]=useState("");
  const [stateCode,SC]=useState(""),[stateQuery,SQ]=useState(""),[showStates,SS]=useState(true),[search,Search]=useState("");
  useEffect(()=>{const timer=setTimeout(()=>Search(query),160);return ()=>clearTimeout(timer);},[query]);
  const stateList=useMemo(()=>Object.entries(states).sort((a,b)=>a[1].localeCompare(b[1])).filter(([,name])=>name.toLowerCase().includes(stateQuery.trim().toLowerCase())),[stateQuery]);
  const [locationData,LocationData]=useState({code:"",rows:[],status:"idle"});
  const [retry,Retry]=useState(0);
  useEffect(()=>{
    let active=true;
    if(open!=="place"||!stateCode||showStates){
      LocationData({code:"",rows:[],status:"idle"});
      return ()=>{active=false;};
    }
    LocationData({code:stateCode,rows:[],status:"loading"});
    // Let the loading indicator paint before decoding a large asset.
    const timer=setTimeout(()=>{loadPlaces(stateCode).then(rows=>{
      if(active)LocationData({code:stateCode,rows,status:"ready"});
    }).catch(()=>{if(active)LocationData({code:stateCode,rows:[],status:"error"});});},30);
    return ()=>{active=false;clearTimeout(timer);};
  },[open,stateCode,showStates,retry]);
  const records=locationData.code===stateCode?locationData.rows:[];
  const locationStatus=locationData.code===stateCode?locationData.status:"loading";
  const matches=useMemo(()=>searchPlaces(records,search),[records,search]);
  const today=new Date(), years=range(today.getFullYear()-1899,1900).reverse();
  const months=t("Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec","जन फ़र मार्च अप्रै मई जून जुलाई अग सितं अक्तू नव दिस").split(" ");
  function set(v){F(prev=>({...prev,...v}));R(null);E("");}
  function toggle(k){O(open===k?"":k);DE("");}
  function setDatePart(v){D(prev=>{const next={...prev,...v};next.day=Math.min(next.day,daysInMonth(next.year,next.month));return next;});DE("");}
  function chooseCity(c){set({place:placeLabel(c,states[stateCode]),lat:String(c[1]),lon:String(c[2]),offset:"5.5"});M(false);A(false);O("");Q("");Search("");}
  function custom(){M(true);A(true);set({place:query.trim(),lat:"",lon:"",offset:""});O("");}
  function field(k,label,placeholder,numeric=false){return <View style={{gap:5}}><Text style={txt}>{label}</Text><TextInput style={inputStyle} accessibilityLabel={label} value={f[k]} placeholder={placeholder} placeholderTextColor="#817785" keyboardType="default" onChangeText={s=>set({[k]:s})}/></View>;}
  function generate(){
    if(!f.date)return E(t("Select your birth date.","जन्म तारीख चुनें।"));
    if(!f.time)return E(t("Select your birth time.","जन्म समय चुनें।"));
    if(!f.place.trim()||!f.lat.trim()||!f.lon.trim()||!f.offset.trim()){A(true);return E(t("Choose a birthplace or complete its location details.","जन्म स्थान चुनें या उसका विवरण भरें।"));}
    if(!manual && Number(f.date.slice(0,4))<1946 && !advanced){A(true);return E(t("For births before 1946, verify the historical UTC offset in Advanced settings and calculate again.","1946 से पहले के जन्म के लिए उन्नत सेटिंग में उस समय का UTC अंतर जाँचें और फिर गणना करें।"));}
    try{R(calculate(f));E("");}catch(e){R(null);E(t("Please verify the birth date, local time and location. Future dates and latitudes outside ±66° are not supported.","जन्म तारीख, स्थानीय समय और स्थान जाँचें। भविष्य की तारीख और ±66° से बाहर अक्षांश समर्थित नहीं हैं।"));}
  }
  return <>
    <View style={{backgroundColor:"#392253",borderRadius:18,padding:18,gap:6}}><Icon name="sparkles-outline" size={26} color="#ffda90"/><Text style={{...head,color:"white"}}>{t("Create your Kundali","अपनी जन्म कुंडली बनाएँ")}</Text><Text style={{...txt,color:"#e9dcf5"}}>{t("Select your birth details. Calculations stay on your phone.","जन्म विवरण चुनें। गणना इसी फोन पर होती है।")}</Text></View>
    <PickerField label={t("Date of birth","जन्म तारीख")} value={f.date?dateLabel(f.date):""} placeholder={t("Select day, month and year","दिन, महीना और वर्ष चुनें")} icon="calendar-outline" expanded={open==="date"} onPress={()=>toggle("date")}/>
    {open==="date"&&<View style={panelStyle}><Text style={{...txt,fontWeight:"700"}}>{t("Choose date of birth","जन्म तारीख चुनें")}</Text><View style={{flexDirection:"row",gap:6}}><ChoiceColumn label={t("Day","दिन")} values={range(daysInMonth(d.year,d.month),1)} value={d.day} onChange={day=>setDatePart({day})} format={pad}/><ChoiceColumn label={t("Month","महीना")} values={range(12,1)} value={d.month} onChange={month=>setDatePart({month})} format={v=>months[v-1]}/><ChoiceColumn label={t("Year","वर्ष")} values={years} value={d.year} onChange={year=>setDatePart({year})}/></View><Text style={txt}>{pad(d.day)}/{pad(d.month)}/{d.year}</Text>{!!draftError&&<Text style={{color:"#a23b35"}}>{draftError}</Text>}<Button label={t("Confirm date","तारीख चुनें")} onPress={()=>{try{set({date:dateValue(d.year,d.month,d.day)});O("");DE("");}catch{DE(t("Select a valid date, not in the future.","सही तारीख चुनें, भविष्य की नहीं।"));}}}/></View>}
    <PickerField label={t("Birth time","जन्म समय")} value={f.time?timeLabel(f.time):""} placeholder={t("Select hour, minute, AM or PM","घंटा, मिनट, AM या PM चुनें")} icon="time-outline" expanded={open==="time"} onPress={()=>toggle("time")}/>
    {open==="time"&&<View style={panelStyle}><Text style={{...txt,fontWeight:"700"}}>{t("Local time at birthplace","जन्म स्थान का स्थानीय समय")}</Text><View style={{flexDirection:"row",gap:6}}><ChoiceColumn label={t("Hour","घंटा")} values={range(12,1)} value={clock.hour} onChange={hour=>C(prev=>({...prev,hour}))} format={pad}/><ChoiceColumn label={t("Minute","मिनट")} values={range(60)} value={clock.minute} onChange={minute=>C(prev=>({...prev,minute}))} format={pad}/><ChoiceColumn label="AM / PM" values={["AM","PM"]} value={clock.period} onChange={period=>C(prev=>({...prev,period}))}/></View><Text style={txt}>{pad(clock.hour)}:{pad(clock.minute)} {clock.period}</Text><Button label={t("Confirm time","समय चुनें")} onPress={()=>{set({time:timeValue(clock.hour,clock.minute,clock.period)});O("");}}/></View>}
    <PickerField label={t("Birthplace","जन्म स्थान")} value={f.place?`${f.place}${manual?"":", India"}`:""} placeholder={t("Select state and birthplace","राज्य और जन्म स्थान चुनें")} icon="location-outline" expanded={open==="place"} onPress={()=>toggle("place")}/>
    {open==="place"&&<View style={panelStyle}>
      <Text style={{...txt,fontWeight:"700"}}>{t("1. State / Union Territory","1. राज्य / केंद्र शासित प्रदेश")}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel={t("Select state or union territory","राज्य या केंद्र शासित प्रदेश चुनें")} onPress={()=>SS(!showStates)} style={{...inputStyle,flexDirection:"row",alignItems:"center",gap:8}}><Text style={{...txt,flex:1}}>{states[stateCode]||t("Choose state","राज्य चुनें")}</Text><Icon name={showStates?"chevron-up":"chevron-down"} size={18} color={accent}/></Pressable>
      {showStates&&<><TextInput style={inputStyle} accessibilityLabel={t("Search states","राज्य खोजें")} placeholder={t("Search state","राज्य खोजें")} value={stateQuery} onChangeText={SQ} autoCorrect={false}/><ScrollView nestedScrollEnabled keyboardShouldPersistTaps="handled" style={{maxHeight:240}}>{stateList.map(([code,name])=><Pressable key={code} accessibilityRole="button" accessibilityLabel={name} onPress={()=>{SC(code);SS(false);SQ("");Q("");Search("");}} style={{padding:12,borderBottomWidth:1,borderColor:"#eee8f3",flexDirection:"row",alignItems:"center"}}><Text style={{...txt,flex:1}}>{name}</Text><Icon name="chevron-forward" size={16} color={accent}/></Pressable>)}</ScrollView></>}
      {!!stateCode&&!showStates&&<><Text style={{...txt,fontWeight:"700"}}>{t("2. Search city, town or village","2. शहर, कस्बा या गाँव खोजें")}</Text><TextInput accessibilityLabel={t("Search birth city","जन्म शहर खोजें")} style={inputStyle} placeholder={t("Enter city, town or village","शहर, कस्बा या गाँव लिखें")} value={query} onChangeText={Q} autoCorrect={false} placeholderTextColor="#817785"/>
      <ScrollView nestedScrollEnabled keyboardShouldPersistTaps="handled" style={{maxHeight:280}}>{matches.map(c=><Pressable key={c[5]} accessibilityRole="button" accessibilityLabel={placeLabel(c,states[stateCode])} onPress={()=>chooseCity(c)} style={{paddingVertical:13,paddingHorizontal:8,borderBottomWidth:1,borderColor:"#eee8f3",flexDirection:"row",alignItems:"center",gap:8}}><Icon name="location-outline" color={accent} size={19}/><View style={{flex:1}}><Text style={txt}>{c[0]}</Text><Text style={{...txt,fontSize:12}}>{[c[3],states[stateCode],"India"].filter(Boolean).join(", ")}</Text></View><Icon name="chevron-forward" size={16} color={accent}/></Pressable>)}</ScrollView>
      {locationStatus==="loading"&&<Text accessibilityLiveRegion="polite" style={txt}>{t("Loading state locations…","राज्य के स्थान लोड हो रहे हैं…")}</Text>}
      {locationStatus==="error"&&<><Text style={{...txt,color:"#a23b35"}}>{t("Unable to read state locations. Retry or enter your birthplace manually.","स्थान नहीं खुल पाए। फिर कोशिश करें या जन्म स्थान खुद भरें।")}</Text><Button label={t("Retry locations","फिर कोशिश करें")} onPress={()=>Retry(x=>x+1)}/></>}
      {locationStatus==="ready"&&!matches.length&&<Text style={txt}>{t("No matching place. Try another spelling or use manual location.","स्थान नहीं मिला। दूसरी वर्तनी आज़माएँ या स्थान खुद भरें।")}</Text>}
      <Text style={{...txt,fontSize:12}}>{t("Showing up to 40 matches. Type to narrow the results.","40 तक परिणाम दिखते हैं। परिणाम कम करने के लिए नाम लिखें।")}</Text></>}
      {!manifest.full&&<Text style={{...txt,color:"#a23b35",fontSize:13}}>{t("Full India location dataset not prepared in this source preview.","इस प्रीव्यू में पूरा भारत स्थान डेटाबेस तैयार नहीं है।")}</Text>}
      <Pressable accessibilityRole="button" onPress={custom} style={{padding:10}}><Text style={{...txt,color:accent,fontWeight:"700"}}>{t("Other birthplace / manual location","अन्य जन्म स्थान / खुद भरें")}</Text></Pressable>
      <Text style={{...txt,fontSize:11}}>Location data: GeoNames (geonames.org), CC BY 4.0; adapted for Jeevaniti.</Text>
    </View>}
    {!!f.place&&!manual&&<View style={{flexDirection:"row",alignItems:"center",gap:6}}><Icon name="checkmark-circle" color="#32734f" size={18}/><Text style={{...txt,fontSize:13,flex:1}}>{t("City coordinates filled · India time (IST)","शहर के निर्देशांक भर गए · भारतीय समय (IST)")}</Text></View>}
    <Pressable accessibilityRole="button" accessibilityState={{expanded:advanced}} onPress={()=>A(!advanced)} style={{flexDirection:"row",alignItems:"center",gap:8,paddingVertical:5}}><Icon name="settings-outline" color={accent} size={19}/><Text style={{...txt,color:accent,flex:1}}>{t("Advanced location settings","उन्नत स्थान सेटिंग")}</Text><Icon name={advanced?"chevron-up":"chevron-down"} color={accent} size={18}/></Pressable>
    {advanced&&<View style={panelStyle}>{manual&&field("place",t("City name","शहर का नाम"),t("Enter city","शहर भरें"))}<Text style={txt}>{t("Latitude and longitude locate the birthplace. UTC offset is the local time difference at birth. City coordinates are approximate; check historical time zones if needed.","अक्षांश और देशांतर जन्म स्थान बताते हैं। UTC अंतर जन्म के समय का स्थानीय समय अंतर है। शहर के निर्देशांक अनुमानित हैं; जरूरत पर ऐतिहासिक समय क्षेत्र जाँचें।")}</Text>{field("lat",t("Latitude","अक्षांश"),"28.61",true)}{field("lon",t("Longitude","देशांतर"),"77.21",true)}{field("offset",t("UTC offset in hours","UTC अंतर घंटे में"),"5.5",true)}</View>}
    <Button label={t("Generate Kundali","कुंडली बनाएँ")} onPress={()=>{if(open){E(t("Confirm your selection before generating.","पहले अपना चयन पक्का करें।"));return;}generate();}}/>
    {!!error&&<Text accessibilityLiveRegion="polite" style={{color:"#a23b35"}}>{error}</Text>}
    {result&&<Chart chart={result} t={t}/>}
  </>;
}
