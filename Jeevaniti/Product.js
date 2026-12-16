import React,{useEffect,useRef,useState} from "react";
import {View as V,Text as T,Pressable as P,ScrollView,Image,TextInput,Linking,Alert} from "react-native";
import * as Store from "expo-secure-store";
import {request} from "./Consult";
import {root} from "./core";
import {gallery,related} from "./shopping";
const purple="#59318d",ink="#26183c",gold="#a75b05",
 row={flexDirection:"row",alignItems:"center",gap:9},
 box={backgroundColor:"white",borderRadius:20,padding:15,gap:13,borderWidth:1,borderColor:"#e8e1ef"},
 title={color:ink,fontSize:20,lineHeight:26,fontWeight:"700"},
 text={fontSize:15,color:"#594f67",lineHeight:22},
 link={fontSize:14,fontWeight:"700",color:purple},
 field={...text,borderWidth:1,borderColor:"#d9cee7",borderRadius:12,padding:11};
function Gallery({item,t,Photo}){
 const slides=gallery(item),[index,set]=useState(0),[width,measure]=useState(0),[failed,mark]=useState({}),ref=useRef(null);
 useEffect(()=>{set(0);ref.current?.scrollTo({x:0,animated:false})},[width,item.images?.join("|")]);
 if(!slides.length)return <Photo item={item} size={140}/>;
 function image(x){
   if(failed[x.src])return <V style={{flex:1,alignItems:"center",justifyContent:"center",padding:8}}><T style={{fontSize:11,color:purple}}>{t("Photo unavailable","फोटो उपलब्ध नहीं")}</T></V>;
   return <Image resizeMode="contain" source={{uri:x.src}} onError={()=>mark(old=>({...old,[x.src]:true}))} style={{width:"100%",height:"100%",transform:[{scale:x.zoom}]}}/>;
 }
 return <V style={{gap:10}}>
  <V onLayout={e=>measure(e.nativeEvent.layout.width)} style={{width:"100%",aspectRatio:1,maxHeight:340,borderRadius:16,overflow:"hidden",backgroundColor:"#faf8fc"}}>
   {width>0&&<ScrollView ref={ref} horizontal pagingEnabled showsHorizontalScrollIndicator={false} onMomentumScrollEnd={e=>set(Math.max(0,Math.min(slides.length-1,Math.round(e.nativeEvent.contentOffset.x/width))))}>
    {slides.map((x,i)=><V key={i} style={{width,overflow:"hidden",height:"100%"}}>{image(x)}</V>)}
   </ScrollView>}
   <T style={{position:"absolute",right:10,bottom:10,backgroundColor:"#26183cd9",color:"white",padding:6,borderRadius:10}}>{slides[index]?.zoom>1?t("Close-up · ","क्लोज़-अप · "):""}{index+1} / {slides.length}</T>
  </V>
  {Object.keys(failed).length>0&&<P onPress={()=>mark({})}><T style={link}>{t("Retry photos","फोटो फिर लोड करें")}</T></P>}
  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{gap:8}}>
   {slides.map((x,i)=><P key={i} accessibilityLabel={(x.zoom>1?"Zoomed view ":"Photo ")+(i+1)} onPress={()=>{set(i);ref.current?.scrollTo({x:width*i,animated:false})}} style={{width:58,height:58,borderWidth:2,borderColor:i===index?purple:"#eee9f4",borderRadius:11,overflow:"hidden"}}>{image(x)}{x.zoom>1&&<T style={{position:"absolute",bottom:0,right:0,backgroundColor:"white"}}>＋</T>}</P>)}
  </ScrollView>
 </V>
}
function Reviews({path,t,Button}){
 const [data,show]=useState(null),[form,toggle]=useState(false),[rating,rate]=useState(0),[body,write]=useState(""),[token,auth]=useState(""),[signup,register]=useState(false),[phone,number]=useState(""),[password,secret]=useState(""),[name,who]=useState(""),[msg,say]=useState(""),[busy,wait]=useState(false),[error,fail]=useState(false);
 async function load(offset=0){
  try{
   const res=await request("reviews",{path,offset});
   if(!Array.isArray(res.rows))throw Error();
   const rows=res.rows.filter(r=>r&&typeof r.body==="string"&&typeof r.author==="string"&&Number.isInteger(r.rating)&&r.rating>=1&&r.rating<=5);
   show(old=>({...res,rows:offset?[...new Map([...(old?.rows||[]),...rows].map(r=>[r.id,r])).values()]:rows})); fail(false);
  }catch{fail(true)}
 }
 useEffect(()=>{load(); Store.getItemAsync("accountToken").then(k=>auth(k||"")).catch(()=>{})},[]);
 async function submit(){
  if(busy||!rating||body.trim().length<3)return;
  if(!token&&(!/^[6-9]\d{9}$/.test(phone)||password.length<8||(signup&&!name.trim()))){say(t("Enter a valid mobile number, password and name if registering.","सही मोबाइल नंबर और पासवर्ड दर्ज करें।"));return;}
  wait(true);say("");
  try{
   let k=token;
   if(!k){
    const r=await request("auth",{register:signup,name,phone,password});
    k=r.token;if(typeof k!=="string"||!k)throw Error("Invalid token");await Store.setItemAsync("accountToken",k);auth(k);secret("");
   }
   await request("review",{path,rating,body},k);
   write(""); rate(0);toggle(false);
   say(t("Submitted for approval. Your review will appear once approved.","समीक्षा भेजी गई। मंज़ूरी के बाद दिखेगी।"));await load();
  }catch(e){
   if(e.status===401){auth("");await Store.deleteItemAsync("accountToken").catch(()=>{})}
   say(e.status?e.message:t("Check the app server and retry.","ऐप सर्वर जाँचें और फिर कोशिश करें।"))
  }finally{wait(false)}
 }
 function input(label,v,fn,props={}){
  return <TextInput style={field} placeholderTextColor="#746687" accessibilityLabel={label} placeholder={label} value={v} onChangeText={fn} {...props}/>
 }
 return <V style={box}>
  <T style={title}>{t("Reviews & testimonials","ग्राहकों की राय")}</T>
  {!!data?.total&&<T style={{...link,color:gold}}>★ {data.average} / 5 · {data.total} {t("ratings","रेटिंग")}</T>}
  {error?<P onPress={()=>load()}><T style={link}>{t("Reviews unavailable · Retry","समीक्षाएँ लोड नहीं हुईं · फिर कोशिश करें")}</T></P>:data?.total===0?<T style={text}>{t("Be the first to review this product.","इस उत्पाद पर पहली समीक्षा लिखें।")}</T>:null}
  <Button light label={form?t("Cancel","रद्द करें"):t("Write a review","समीक्षा लिखें")} onPress={()=>{toggle(!form);say("")}}/>
  {form&&<>
    <V style={row}>{[1,2,3,4,5].map(n=><P key={n} accessibilityLabel={n+" stars"} onPress={()=>rate(n)}><T style={{fontSize:31,color:n<=rating?gold:"#81758e"}}>{n<=rating?"★":"☆"}</T></P>)}</V>
    {input(t("Your experience","अपना अनुभव लिखें"),body,write,{multiline:true,maxLength:800})}
    {!token&&<>
      <T style={text}>{t("Use your consultation account or register here.","अपने परामर्श खाते से लॉगिन करें या यहाँ खाता बनाएँ।")}</T>
      {signup&&input(t("Name","नाम"),name,who)}
      {input(t("Mobile number","मोबाइल नंबर"),phone,number,{keyboardType:"phone-pad",maxLength:10})}
      {input(t("Password · 8+ characters","पासवर्ड · कम से कम 8 अक्षर"),password,secret,{secureTextEntry:true})}
      <P onPress={()=>register(!signup)}><T style={link}>{signup?t("Sign in instead","लॉगिन करें"):t("Register here","खाता बनाएँ")}</T></P>
    </>}
    <T style={text}>{t("Your first name and review will be public after approval. Resubmitting replaces your previous review.","मंज़ूरी के बाद आपका पहला नाम और समीक्षा दिखेंगे। दोबारा भेजने पर पिछली समीक्षा बदल जाएगी।")}</T>
    <Button disabled={busy||!rating||body.trim().length<3} label={token?t("Submit review","समीक्षा भेजें"):signup?t("Register & submit","खाता बनाकर भेजें"):t("Sign in & submit","लॉगिन करके भेजें")} onPress={submit}/>
  </>}
  {!!msg&&<T style={text}>{msg}</T>}
  {data?.rows.map(r=><V key={r.id} style={{borderTopWidth:1,borderColor:"#eee8f4",paddingTop:12,gap:5}}>
   <T style={link}>{r.author} · {"★".repeat(r.rating)}</T>
   <T style={text}>{r.body}</T>
   <T style={{...text,fontSize:12}}>{r.curated?t("Store testimonial","स्टोर द्वारा साझा"):t("Customer review","ग्राहक समीक्षा")}</T>
  </V>)}
  {data?.rows.length<data?.total&&<Button light label={t("More reviews","और समीक्षाएँ")} onPress={()=>load(data.rows.length)}/>}
 </V>
}
export default function Product({item,goods,live,studio,t,Photo,Button,heart,add,buy,checking,sync,visit}){
 const [selected,pick]=useState(""),[expanded,toggle]=useState(false),[qty,setQty]=useState(1);
 const v=item.variants.find(x=>x.id===selected)||item.variants.find(x=>x.available)||item.variants[0];
 const offer=studio?.offer,others=related(item,goods);
 return <>
  <V style={box}>
   <Gallery {...{item,t,Photo}}/>
   <V style={row}><T style={{...title,flex:1}}>{item.name}</T>{heart(item)}</V>
   {item.variants.length>1&&<V style={{...row,flexWrap:"wrap"}}>{item.variants.map(x=><P key={x.id} onPress={()=>{pick(x.id);setQty(1)}} style={{padding:10,borderRadius:10,backgroundColor:x.id===v.id?"#e9ddff":"#f8f6fa"}}><T style={link}>{x.title}</T></P>)}</V>}
   <T style={{...title,color:purple,fontSize:24}}>₹{v.price}</T>
   <V style={{...row,justifyContent:"space-between"}}><T style={{...link,color:v.available?"#24643a":"#a02643"}}>{v.available?t("In stock","स्टॉक में"):t("Sold out","स्टॉक खत्म")}</T><V style={row}><P disabled={qty<=1} onPress={()=>setQty(qty-1)} style={{padding:10,backgroundColor:"#eee7fa",borderRadius:10,opacity:qty<=1?.5:1}}><T style={link}>−</T></P><T style={link}>{qty}</T><P disabled={qty>=20} onPress={()=>setQty(qty+1)} style={{padding:10,backgroundColor:"#eee7fa",borderRadius:10,opacity:qty>=20?.5:1}}><T style={link}>+</T></P></V></V>
   {qty>1&&<T style={text}>{t("Subtotal","कुल राशि")} ₹{(qty*v.price).toFixed(2)}</T>}
   {!live&&<P onPress={sync}><T style={link}>{t("Last saved price · Refresh stock","पिछली कीमत · स्टॉक जाँचें")} ↻</T></P>}
   {!!offer&&offer.end>Date.now()&&<V style={{backgroundColor:"#fff3dc",borderRadius:14,padding:12,gap:5}}>
    <T style={{...link,color:"#824910"}}>{t(offer.en||offer.hi,offer.hi||offer.en)} · {offer.code}</T>
    {!!(offer.text||offer.hindi)&&<T style={text}>{t(offer.text||offer.hindi,offer.hindi||offer.text)}</T>}
    <T style={{...text,fontSize:12}}>{t("Check that the code is applied in the store checkout before paying.","चेकआउट पर कोड भेजा जाएगा। भुगतान से पहले छूट जाँचें।")}</T>
   </V>}
   {studio?.settings?.buy!==false&&<Button label={checking?t("Checking stock…","स्टॉक जाँच रहे हैं…"):v.available?t("Buy now","अभी खरीदें"):t("Sold out","स्टॉक खत्म")} disabled={checking||!v.available||studio?.settings?.enabled===false} onPress={()=>buy(v.id,qty)}/>}
   <Button light disabled={!v.available} label={t("Add to cart","कार्ट में डालें")} onPress={()=>add(v.id,qty)}/>
   <P onPress={async()=>{try{await Linking.openURL(root+item.path)}catch{Alert.alert(t("Unable to open website","वेबसाइट नहीं खुली"))}}}><T style={link}>{t("View on official store →","वेबसाइट पर देखें →")}</T></P>
   {studio?.settings?.enabled===false&&<T style={text}>{t("Checkout is paused","चेकआउट अभी बंद है")}</T>}
   {!!item.description&&<><T style={link}>{t("About this product","उत्पाद की जानकारी")}</T>
    <T style={text} numberOfLines={expanded?undefined:4}>{item.description}</T>
    {item.description.length>120&&<P onPress={()=>toggle(!expanded)}><T style={link}>{expanded?t("Show less","कम दिखाएँ"):t("Read more","और पढ़ें")}</T></P>}</>}
  </V>
  <Reviews {...{t,Button}} path={item.path}/>
  {!!others.length&&<><T style={title}>{t("Recommended for you","आपके लिए सुझाव")}</T>
    {others.map(p=><P key={p.path} onPress={()=>visit(p.path)} style={{...box,...row}}>
     <Photo item={p} size={72}/><V style={{flex:1,gap:7}}><T style={link}>{p.name}</T>
     <T style={text}>₹{Math.min(...p.variants.filter(x=>x.available).map(x=>x.price))} →</T></V></P>)}
  </>}
 </>
}
