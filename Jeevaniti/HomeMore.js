import {futureSlots} from "./experience";
import React,{useState} from "react";
import {View,Text,Pressable,ScrollView,StyleSheet} from "react-native";
import {Ionicons as Icon} from "@expo/vector-icons";

const ink="#271b40", purple="#59318d";
const s=StyleSheet.create({
 row:{flexDirection:"row",alignItems:"center",gap:10},
 title:{fontSize:21,fontWeight:"700",color:ink,flexShrink:1},
 link:{fontWeight:"700",color:purple,fontSize:14},
 label:{fontWeight:"700",fontSize:15,lineHeight:21,color:ink},
 sub:{fontSize:13,lineHeight:19,color:"#635976"},
 card:{backgroundColor:"white",borderRadius:20,borderWidth:1,borderColor:"#eae5f0",padding:15,gap:10},
 line:{paddingVertical:11,borderTopWidth:1,borderColor:"#eee8f4"},
});
export default function HomeMore({people,goods,live,now,t,go,open,search,Photo,heart,choose,saved,refresh}){
 const [expanded,setExpanded]=useState(-1);
 const times=people.map(p=>({p,slot:futureSlots(p.slots,now)[0]}))
 .filter(x=>x.slot).sort((a,b)=>a.slot.localeCompare(b.slot)).slice(0,3);
 const picks=goods.filter(p=>p.variants.some(v=>v.available)).slice(0,4);
 const categories=[["bracelet","Bracelets","ब्रेसलेट"],["pyrite","Pyrite","पाइराइट"],["combo","Combos","कॉम्बो"],["rudraksh","Rudraksha","रुद्राक्ष"],["anklet","Anklets","पायल"],["pendant","Pendants","पेंडेंट"],["tumble","Tumbles","टम्बल"],["raw","Raw stones","प्राकृतिक पत्थर"]].filter(([q])=>goods.some(p=>p.name.toLowerCase().includes(q)));
 const faq=[
 [t("How do I book a session?","परामर्श कैसे बुक करें?"),t("Choose a time, sign in and send your topic. Check My bookings for confirmation. Times are in IST.","समय चुनें, लॉगिन करें और अपना विषय भेजें। पुष्टि मेरी बुकिंग में देखें। समय भारतीय मानक समय में है।")],
 [t("Where is my discount?","छूट कहाँ दिखेगी?"),t("Check that the current offer code is applied in the store checkout before paying.","चालू ऑफ़र का कोड चेकआउट पर भेजा जाता है। भुगतान से पहले शर्तें और अंतिम राशि देखें।")],
 [t("What do I need for a Kundali?","कुंडली के लिए क्या चाहिए?"),t("Use your birth date, local time and birthplace. If the city is missing, enter its coordinates and UTC offset.","जन्म की तारीख, स्थानीय समय और स्थान भरें। शहर न मिले तो अक्षांश, देशांतर और UTC अंतर भरें।")]
 ];
 return <View testID="home-more" style={{gap:17,marginTop:10}}>
  <View style={s.row}><Text style={[s.title,{flex:1}]}>{t("Crystal shop","क्रिस्टल स्टोर")}</Text>
   <Pressable onPress={()=>go(3)}><Text style={s.link}>{t("See shop →","स्टोर देखें →")}</Text></Pressable></View>
  {!!categories.length&&<ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{gap:7}}>
   {categories.map(([q,en,hi])=><Pressable key={q} style={{padding:12,backgroundColor:"#eee8fc",borderRadius:24}} onPress={()=>{go(3);search(q)}}><Text style={s.link}>{t(en,hi)}</Text></Pressable>)}
  </ScrollView>}
  <View style={{flexDirection:"row",justifyContent:"space-between",flexWrap:"wrap",rowGap:12}}>
   {picks.map(p=>{
    const price=Math.min(...p.variants.filter(v=>v.available).map(v=>v.price));
    return <View key={p.path} style={[s.card,{width:"48.5%",padding:9}]}>
     <Pressable onPress={()=>open(p.path)} style={{gap:9,flex:1}}>
      <Photo item={p} size="100%"/>
      <Text numberOfLines={2} style={s.label}>{p.name.replace(/^Jeevaniti /,"")}</Text>
     </Pressable>
     <View style={s.row}><Pressable style={{flex:1}} onPress={()=>open(p.path)}><Text style={s.link}>{live[1]?"₹"+price+"  →":t("View →","देखें →")}</Text></Pressable>{heart(p)}</View>
    </View>
   })}
  </View>
  {!picks.length&&<Pressable onPress={refresh}><Text style={s.link}>{t("Refresh products","उत्पाद अपडेट करें")} ↻</Text></Pressable>}
  <View style={[s.card,{backgroundColor:"#fff5e6",borderColor:"#f4e3cd"}]}>
   <Text style={s.title}>{t("Next available slots","अगले उपलब्ध समय")}</Text>
   <Text style={s.sub}>{t("30 minutes · Indian Standard Time","30 मिनट · भारतीय मानक समय")}</Text>
   {times.map(({p,slot})=><Pressable key={p.path} onPress={()=>choose(p.path,slot)} style={[s.row,s.line]}>
    <Photo item={p} size={42}/><View style={{flex:1}}><Text style={s.label}>{p.name}</Text>
    <Text style={s.sub}>{slot.slice(0,10).split("-").reverse().join("/")}</Text></View>
    <Text style={s.link}>{slot.slice(11)} →</Text></Pressable>)}
   {!times.length&&<Text style={s.sub}>{t("No times to show right now. Refresh to check again.","अभी कोई समय नहीं दिख रहा है। दोबारा जाँचें।")}</Text>}
   <Pressable onPress={refresh}><Text style={s.link}>{t("Check availability","समय अपडेट करें")} ↻</Text></Pressable>
  </View>
  <Text style={s.title}>{t("Your shortcuts","आपके लिए")}</Text>
  <View style={s.card}>{[
   ["heart-outline",t("Saved experts","पसंदीदा ज्योतिषी"),()=>saved(1)],
   ["diamond-outline",t("Saved products","पसंदीदा उत्पाद"),()=>saved(3)],
   ["chatbubbles-outline",t("Booking updates","बुकिंग की जानकारी"),()=>open("/my-bookings")],
   ["headset-outline",t("Help & support","सहायता"),()=>open("/pages/contact")]
  ].map(([icon,name,action],i)=><Pressable key={icon} style={[s.row,s.line,!i&&{borderTopWidth:0}]} onPress={action}><Icon name={icon} size={21} color={purple}/><Text style={[s.label,{flex:1}]}>{name}</Text><Icon name="chevron-forward" size={16} color={purple}/></Pressable>)}</View>
  <Text style={s.title}>{t("Common questions","अक्सर पूछे जाने वाले सवाल")}</Text>
  <View style={s.card}>{faq.map(([q,a],i)=><Pressable key={i} style={[s.line,!i&&{borderTopWidth:0}, {gap:7}]} onPress={()=>setExpanded(expanded===i?-1:i)}><View style={s.row}><Text style={[s.label,{flex:1}]}>{q}</Text><Text style={s.link}>{expanded===i?"−":"+"}</Text></View>{expanded===i&&<Text style={s.sub}>{a}</Text>}</Pressable>)}</View>
 </View>
}
