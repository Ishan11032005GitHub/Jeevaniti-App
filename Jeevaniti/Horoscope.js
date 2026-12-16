import React,{useEffect,useState} from 'react';
import {View,Text,Pressable,ActivityIndicator,Linking,Alert,AppState} from 'react-native';
import {root} from './core';
import {signs,hindi,glyphs,istDate,datedReading} from './experience';
const ink='#271b40',purple='#59318d',muted='#716a80';
const card={backgroundColor:'white',borderRadius:21,borderWidth:1,borderColor:'#eae5f0',padding:15,gap:13};
export default function Horoscope({t,Button,readings,initialSign,compact=false,onSelect,onKundali,onWebsite,now,sync}){
 const [selected,setSelected]=useState(Number.isInteger(initialSign)&&initialSign>=0&&initialSign<12?initialSign:null),[result,setResult]=useState(null),[attempt,retry]=useState(0),[date,setDate]=useState(()=>istDate());
 const today=now?istDate(now):date;
 const [refreshing,setRefreshing]=useState(false);
 async function refresh(){
  setDate(istDate());setRefreshing(true);
  try{await sync?.();}finally{retry(x=>x+1);setRefreshing(false);}
 }
 useEffect(()=>{
  const id=setInterval(()=>setDate(istDate()),1000);
  const sub=AppState.addEventListener('change',state=>{if(state==='active'){setDate(istDate());retry(x=>x+1);}});
  return()=>{clearInterval(id);sub.remove();};
 },[]);
 const key=selected===null?'':today+'/'+signs[selected].toLowerCase();
 const local=typeof readings?.[key]==='string'&&readings[key].trim()?readings[key].trim():null;
 useEffect(()=>{
  if(selected===null||onSelect||local)return;
  let alive=true;const c=new AbortController(),timeout=setTimeout(()=>c.abort(),12000);
  setResult({key,state:'loading'});
  fetch(root+'/apps/jeevan-niti/horoscope/'+signs[selected].toLowerCase(),{headers:{Accept:'application/json','Cache-Control':'no-cache'},signal:c.signal})
   .then(r=>{if(!r.ok)throw Error();return r.json()}).then(data=>datedReading(data,today))
   .then(data=>{if(alive)setResult({key,state:'ready',data})}).catch(()=>{if(alive)setResult({key,state:'missing'})}).finally(()=>clearTimeout(timeout));
  return()=>{alive=false;clearTimeout(timeout);c.abort()};
 },[key,local,attempt,onSelect]);
 const value=local?{state:'ready',data:{date:today,paragraphs:[local]}}:result?.key===key?result:{state:'loading'};
 async function website(){const path='/pages/horoscope'+(selected===null?'':'-'+signs[selected].toLowerCase());if(onWebsite)return onWebsite(path);try{await Linking.openURL(root+path)}catch{Alert.alert(t('Unable to open website','वेबसाइट नहीं खुली'))}}
 return <View testID="horoscope-section" style={card}>
  <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between'}}><View style={{flex:1}}><Text style={{fontSize:22,fontWeight:'800',color:ink}}>{t('Daily horoscope','आज का राशिफल')}</Text><Text style={{color:muted,fontSize:13,marginTop:4}}>{new Date(today+'T12:00:00Z').toLocaleDateString(t('en-IN','hi-IN'),{day:'numeric',month:'long',timeZone:'Asia/Kolkata'})} · {t('Moon sign','चंद्र राशि')}</Text></View><Text style={{fontSize:26,color:purple}}>☾</Text></View>
  {!onSelect&&<Button light icon="refresh-outline" label={refreshing?t('Refreshing…','अपडेट हो रहा है…'):t('Refresh horoscope','राशिफल अपडेट करें')} disabled={refreshing} onPress={refresh}/>}
  <View style={{flexDirection:'row',flexWrap:'wrap',justifyContent:'space-between',rowGap:9}}>{signs.map((s,i)=><Pressable key={s} accessibilityRole="button" accessibilityState={{selected:selected===i}} onPress={()=>onSelect?onSelect(i):setSelected(i)} style={{width:compact?'23%':'31%',borderRadius:15,backgroundColor:selected===i?purple:'#f7f2fc',paddingVertical:11,alignItems:'center',gap:4,borderWidth:1,borderColor:selected===i?purple:'#eee6f7'}}><Text style={{fontSize:25,color:selected===i?'white':purple}}>{glyphs[i]}</Text><Text numberOfLines={1} adjustsFontSizeToFit style={{fontSize:12,fontWeight:'700',color:selected===i?'white':ink}}>{t(s,hindi[i])}</Text></Pressable>)}</View>
  {selected!==null&&!onSelect&&<View style={{gap:12,borderTopWidth:1,borderColor:'#eee7f4',paddingTop:14}}><Text style={{fontSize:19,fontWeight:'700',color:ink}}>{t(signs[selected],hindi[selected])}</Text>{value.state==='loading'?<ActivityIndicator color={purple}/>:value.state==='ready'?<>{value.data.paragraphs.map((p,i)=><Text key={i} style={{fontSize:16,lineHeight:25,color:ink}}>{p}</Text>)}<Text style={{color:muted,fontSize:12}}>{t('Traditional astrological guidance, not a guaranteed prediction.','पारंपरिक ज्योतिषीय मार्गदर्शन, निश्चित भविष्यवाणी नहीं।')}</Text></>:<><Text style={{fontSize:15,lineHeight:23,color:muted}}>{t('Today’s published reading could not be loaded. Read on the Jeevaniti website or try again.','आज का प्रकाशित राशिफल लोड नहीं हुआ। वेबसाइट पर पढ़ें या दोबारा कोशिश करें।')}</Text><Button label={t('Read on website','वेबसाइट पर पढ़ें')} onPress={website}/><Button light label={t('Retry','फिर कोशिश करें')} onPress={refresh}/></>}</View>}
  {onKundali&&<Pressable onPress={onKundali}><Text style={{color:purple,fontWeight:'700',fontSize:13}}>{t('Not sure of your Rashi? Find it with free Kundali →','अपनी राशि नहीं पता? मुफ्त कुंडली से जानें →')}</Text></Pressable>}
 </View>
}
