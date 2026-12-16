const fs=require('node:fs'),os=require('node:os'),rl=require('node:readline/promises')
const {stdin:input,stdout:output}=process
let addresses={}
try{addresses=os.networkInterfaces()}catch{}
const lan=Object.entries(addresses).flatMap(([name,all])=>all.filter(a=>a.family==='IPv4'&&!a.internal&&/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(a.address)).map(a=>({name,ip:a.address}))).sort((a,b)=>Number(/wi-?fi/i.test(b.name))-Number(/wi-?fi/i.test(a.name)))
async function main(){
 let base=process.env.JEEVANITI_URL?.replace(/\/+$/,'')
 if(base){if(!/^https:\/\/[a-z0-9.-]+(:\d+)?$/i.test(base))throw Error('Enter your HTTPS server origin only')}
 else{
 if(!lan.length)throw Error('Private Wi-Fi IPv4 address not found')
 lan.forEach((x,i)=>console.log((i+1)+'. '+x.name+' '+x.ip))
 let n=1
 if(lan.length>1){const prompt=rl.createInterface({input,output});n=Number(await prompt.question('Choose Wi-Fi number [1]: ')||1);prompt.close()}
 if(!lan[n-1])throw Error('Invalid selection')
 base='http://'+lan[n-1].ip+':4317'
 }
 const res=await fetch(base+'/api/app',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}',signal:AbortSignal.timeout(base.startsWith("https:")?90000:12000)})
 if(!res.ok)throw Error('Not a Jeevaniti server')
 const payload=await res.json()
 if(!Array.isArray(payload.people))throw Error('Not a Jeevaniti server')
 const file='Jeevaniti/app.json',a=JSON.parse(fs.readFileSync(file))
 a.expo.icon=await require('./server/branding-icon.cjs').syncIcon(base,payload.studio?.brand?.launcherIcon,'Jeevaniti/assets')
 a.expo.plugins.find(x=>x[0]==='expo-build-properties')[1].android.usesCleartextTraffic=base.startsWith('http:')
 fs.writeFileSync(file,JSON.stringify(a,null,2))
 fs.writeFileSync('Jeevaniti/connection.json',JSON.stringify({base}))
 console.log('App server: '+base)
}
main().catch(e=>{console.error(e.message);process.exitCode=1})
