/* GeoNames country extract -> state-specific offline searchable JSON.
   Source: https://download.geonames.org/export/dump/IN.zip (CC BY 4.0).
   Run with the extracted IN.txt file path. No runtime internet required. */
const fs=require('node:fs'), path=require('node:path'), readline=require('node:readline');
const states=require('./india-states.json');
const {norm}=require('./place-search');
const out=path.join(__dirname,'assets','india-places');
const codes=Object.keys(states);
const canonical=c=>c==='06'||c==='32'?'52':c;
function parseLine(line){return line.split('\t');}
function validCoords(lat,lon){return Number.isFinite(lat)&&Number.isFinite(lon)&&lat>=-90&&lat<=90&&lon>=-180&&lon<=180;}
function districtKey(code,adm2){return `${code}.${adm2}`;}
async function readRows(file,visit){
 const stream=fs.createReadStream(file,{encoding:'utf8'});
 for await(const line of readline.createInterface({input:stream,crlfDelay:Infinity})){const row=parseLine(line);if(row.length>=19&&row[8]==='IN')visit(row);}
}
function validManifest(){try{const m=JSON.parse(fs.readFileSync(path.join(out,'manifest.json'),'utf8'));return m.full===true&&m.schema===2&&m.total>=10000&&codes.every(c=>m.counts[c]>0&&fs.statSync(path.join(out,c+'.txt')).size>5);}catch{return false;}}
async function prepare(file){
 const districts=new Map(),groups=Object.fromEntries(codes.map(c=>[c,[]])),unknown=new Map();
 await readRows(file,r=>{if(r[6]==='A'&&r[7]==='ADM2'&&r[11])districts.set(districtKey(canonical(r[10]),r[11]),r[2]||r[1]);});
 await readRows(file,r=>{
  if(r[6]!=='P'||!r[0]||!r[1]||!r[4]||!r[5])return;
  const code=canonical(r[10]);if(!groups[code]){unknown.set(code,(unknown.get(code)||0)+1);return;}
  const lat=Number(r[4]),lon=Number(r[5]);if(!validCoords(lat,lon))return;
  const name=r[2]||r[1];
  // Retain alternate names including native scripts; restrict very long metadata, not places.
  const aliases=[...new Set([r[1],...(r[3]||'').split(',')])].filter(x=>x&&x!==name&&x.length<=100).slice(0,16).map(norm).filter(Boolean).join(',');
  const district=districts.get(districtKey(code,r[11]))||'';
  groups[code].push({data:[name,lat,lon,district,aliases,r[0],norm(name),norm(district)],pop:Number(r[14])||0});
 });
 const counts=Object.fromEntries(codes.map(c=>[c,groups[c].length]));
 const total=Object.values(counts).reduce((a,b)=>a+b,0);
 const missing=codes.filter(c=>!counts[c]);
 if(total<10000||missing.length)throw Error(`Incomplete dataset: ${total} records; missing ${missing.map(c=>states[c]).join(', ')||'none'}. Download a fresh GeoNames India extract.`);
 fs.mkdirSync(out,{recursive:true});
 // Manifest is written last. A failed import cannot be marked ready.
 fs.writeFileSync(path.join(out,'manifest.json'),JSON.stringify({full:false,schema:2}));
 for(const c of codes){groups[c].sort((a,b)=>b.pop-a.pop||a.data[0].localeCompare(b.data[0])||a.data[5].localeCompare(b.data[5]));fs.writeFileSync(path.join(out,c+'.txt'),JSON.stringify(groups[c].map(x=>x.data)));}
 fs.writeFileSync(path.join(out,'manifest.json'),JSON.stringify({full:true,schema:2,source:'GeoNames IN.zip',sourceURL:'https://download.geonames.org/export/dump/IN.zip',license:'CC BY 4.0',prepared:new Date().toISOString(),counts,total,excludedUnknownState:Object.fromEntries(unknown)},null,2));
 console.log(`India dataset ready: ${total} populated places in ${codes.length} states/UTs.`);
 if(unknown.size)console.log('Records without a recognized state code were excluded:',Object.fromEntries(unknown));
}
if(require.main===module){const arg=process.argv[2];if(arg==='--check'){if(validManifest()){console.log('Full India dataset already prepared.');}else process.exitCode=1;}else if(!arg){console.error('Pass the path to IN.txt.');process.exitCode=1;}else prepare(arg).catch(e=>{console.error(e.message);process.exitCode=1;});}
module.exports={prepare,validManifest,canonical,validCoords};
