import React,{useEffect,useRef,useState} from "react";
import {View,Text,Pressable,ActivityIndicator,BackHandler,ScrollView,Image} from "react-native";
import {SafeAreaView} from "react-native-safe-area-context";
import * as Store from "expo-secure-store";
import Display from "./Display";
import {embeddedCheckoutUrl} from "./checkout-flow";
let writes=Promise.resolve(),sheet;
export function stage(code){writes=writes.then(()=>Store.setItemAsync("checkoutStage",code)).catch(()=>{});return writes;}
function getSheet(){if(!sheet){const {ShopifyCheckoutSheet}=require("@shopify/checkout-sheet-kit");sheet=new ShopifyCheckoutSheet({preloading:false});}return sheet;}
const ink="#271b40",purple="#59318d",muted="#716a80",box={backgroundColor:"white",borderRadius:18,padding:16,gap:12,borderWidth:1,borderColor:"#eae5f0"};
export default function Checkout({path,items=[],offer,t,close,studio}){
 const [state,set]=useState("review"),[order,setOrder]=useState(""),lock=useRef(false),alive=useRef(true),completed=useRef(false),subscriptions=useRef([]);
 let uri;try{uri=embeddedCheckoutUrl(path)}catch{}
 const clear=()=>{subscriptions.current.forEach(s=>s?.remove());subscriptions.current=[];};
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;clear()}},[]);
 useEffect(()=>{const sub=BackHandler.addEventListener("hardwareBackPress",()=>{if(!lock.current)close();return true});return()=>sub.remove()},[close]);
 async function launch(){
  if(lock.current||!uri||completed.current||state!=="review")return;
  lock.current=true;set("opening");
  try{
   const sdk=getSheet();clear();
   subscriptions.current.push(sdk.addEventListener("completed",e=>{if(!alive.current)return;completed.current=true;setOrder(String(e?.orderDetails?.id||""));set("completed");stage("B03");}));
   subscriptions.current.push(sdk.addEventListener("close",()=>{lock.current=false;if(alive.current&&!completed.current)set(s=>s==="failed"?s:"closed");}));
   subscriptions.current.push(sdk.addEventListener("error",()=>{if(alive.current&&!completed.current)set("failed");}));
   await stage("B01");if(!alive.current){lock.current=false;return;}
   await sdk.present(uri);
  }catch{lock.current=false;if(alive.current&&!completed.current)set("failed");}
 }
 const button=(label,fn,light=false,disabled=false)=><Pressable accessibilityRole="button" disabled={disabled} onPress={fn} style={{padding:17,borderRadius:14,backgroundColor:disabled?"#c7bbd3":light?"#eee7fa":purple}}><Text style={{textAlign:"center",fontWeight:"700",color:light?purple:"white"}}>{label}</Text></Pressable>;
 const subtotal=items.reduce((sum,x)=>sum+x.price*x.quantity,0);
 return <SafeAreaView testID="checkout-screen" style={{flex:1,backgroundColor:"#faf8fc"}}>
  <View style={{flexDirection:"row",alignItems:"center",paddingHorizontal:12,height:60}}>
   <Pressable accessibilityLabel="Back" disabled={state==="opening"} onPress={close} style={{padding:10}}><Text style={{fontSize:24,color:ink}}>←</Text></Pressable>
   <Text style={{flex:1,textAlign:"center",fontSize:19,color:ink,fontWeight:"700"}}>{t("Secure checkout","सुरक्षित चेकआउट")}</Text>
   <Pressable accessibilityLabel="Close" disabled={state==="opening"} onPress={close} style={{padding:10}}><Text style={{fontSize:24,color:ink}}>×</Text></Pressable>
  </View>
  <ScrollView contentContainerStyle={{padding:16,gap:16}}>
   <Display studio={studio} screen="checkout" t={t}/>
   <View style={{...box,backgroundColor:"#33204f"}}><Text style={{color:"#ffd996",fontWeight:"700",fontSize:12}}>JEEVANITI · SHOP</Text><Text style={{color:"white",fontSize:24,fontWeight:"700"}}>{t("Review your order","अपना ऑर्डर जाँचें")}</Text><Text style={{color:"#e3d7f0"}}>{t("Delivery and payment inside the app","ऐप में डिलीवरी और भुगतान")}</Text></View>
   <View style={box}><Text style={{fontSize:18,fontWeight:"700",color:ink}}>{t("Order summary","ऑर्डर सारांश")}</Text>{items.map(x=><View key={x.id} style={{flexDirection:"row",alignItems:"center",gap:12}}>{x.photo?<Image source={{uri:x.photo}} style={{width:60,height:60,borderRadius:12,backgroundColor:"#eee7fa"}}/>:null}<View style={{flex:1,gap:4}}><Text style={{fontWeight:"600",color:ink}}>{x.name}</Text>{x.variant&&x.variant!=="Default Title"?<Text style={{color:muted}}>{x.variant}</Text>:null}<Text style={{color:muted}}>{t("Qty","मात्रा")} {x.quantity} · ₹{x.price.toFixed(2)}</Text></View><Text style={{fontWeight:"700",color:ink}}>₹{(x.price*x.quantity).toFixed(2)}</Text></View>)}<View style={{borderTopWidth:1,borderColor:"#eae5f0",paddingTop:12,flexDirection:"row",justifyContent:"space-between"}}><Text style={{color:ink,fontWeight:"700"}}>{t("Items subtotal","उत्पाद राशि")}</Text><Text style={{fontSize:20,fontWeight:"700",color:purple}}>₹{subtotal.toFixed(2)}</Text></View>{offer?<Text style={{color:purple}}>{t("Offer code","ऑफ़र कोड")}: {offer}</Text>:null}<Text style={{color:muted,lineHeight:20}}>{t("Final discounts, delivery charges and tax are calculated in checkout before you pay.","अंतिम छूट, डिलीवरी शुल्क और कर भुगतान से पहले चेकआउट में दिखेंगे।")}</Text></View>
   <View style={box}><Text style={{fontSize:18,fontWeight:"700",color:ink}}>{t("Delivery & payment","डिलीवरी और भुगतान")}</Text><Text style={{color:muted,lineHeight:22}}>{t("Continue to enter your address, choose delivery, apply discounts and pay in the secure checkout sheet. A bank or UPI app may open for authorization.","पता, डिलीवरी, छूट और भुगतान के लिए आगे बढ़ें। अनुमति के लिए बैंक या UPI ऐप खुल सकता है।")}</Text>
   {state==="review"&&button(t("Continue to secure checkout","सुरक्षित चेकआउट करें"),launch,false,!uri||!items.length)}
   {state==="opening"&&<><ActivityIndicator color={purple}/><Text style={{color:muted}}>{t("Opening in-app checkout…","ऐप में चेकआउट खुल रहा है…")}</Text></>}
   {state==="completed"&&<><Text style={{color:"#24754d",fontSize:19,fontWeight:"700"}}>{t("Checkout completed","चेकआउट पूरा हुआ")}</Text>{order?<Text selectable style={{color:ink}}>{t("Order reference","ऑर्डर संदर्भ")}: {order}</Text>:null}<Text style={{color:muted}}>{t("Check the store's order confirmation for payment and delivery status. A completed checkout may be cash on delivery.","भुगतान और डिलीवरी की स्थिति स्टोर की पुष्टि में देखें।")}</Text></>}
   {(state==="closed"||state==="failed")&&<><Text style={{color:ink,fontWeight:"700"}}>{state==="closed"?t("Checkout closed","चेकआउट बंद हुआ"):t("Checkout could not complete","चेकआउट पूरा नहीं हुआ")}</Text><Text style={{color:muted}}>{t("If you attempted payment, verify the order with the store before trying again. No payment is confirmed by returning to this screen.","दोबारा भुगतान से पहले स्टोर में ऑर्डर की स्थिति जाँचें।")}</Text></>}
   {button(t("Return to app","ऐप में लौटें"),close,true,state==="opening")}</View>
  </ScrollView>
 </SafeAreaView>;
}
