const test=require('node:test'), assert=require('node:assert/strict');
const {states,manifest}=require('./india-places');
const fs=require('node:fs'), path=require('node:path');
const {searchPlaces,placeLabel}=require('./place-search');
const {canonical,validCoords}=require('./prepare-places.cjs');
test('36 state and UT codes, every code loads its source file',()=>{assert.equal(Object.keys(states).length,36);for(const code of Object.keys(states))assert.equal(JSON.parse(fs.readFileSync(path.join(__dirname,'assets','india-places',code+'.txt'),'utf8')).length,manifest.counts[code]);assert.equal(states['41'],'Ladakh');assert.equal(canonical('06'),'52');});
test('search exact place and aliases before prefixes, without merging duplicate names',()=>{const rows=[['New Delhi',28,77,'','',1],['Delhi',28,77,'One','Dilli,दिल्ली',2],['Delhi',29,77,'Two','',3],['Delhia',28,77,'','',4]];assert.deepEqual(searchPlaces(rows,'Delhi').map(x=>x[5]),[2,3,4,1]);assert.equal(searchPlaces(rows,'दिल्ली')[0][5],2);assert.equal(placeLabel(rows[1],'Delhi'),'Delhi, One');assert.equal(searchPlaces(rows,'nothing').length,0);});
test('search accent normalization and result limit',()=>{assert.equal(searchPlaces([['Bengalūru',1,1,'','Bangalore',1]],'bengaluru').length,1);assert.equal(searchPlaces(Array.from({length:100},(_,i)=>['A'+i,1,1,'','',i]),'a').length,40);assert.equal(validCoords(NaN,77),false);assert.equal(validCoords(28.6,77.2),true);});

test('state payloads are static assets, not JS JSON modules',()=>{const code=fs.readFileSync(path.join(__dirname,'india-places.js'),'utf8');assert.equal((code.match(/india-places\/\d{2}\.txt/g)||[]).length,36);assert.equal((code.match(/india-places\/\d{2}\.json/g)||[]).length,0);assert.ok(code.includes('asset.downloadAsync()'));});
test('loader only reads selected state on demand, validates its records and reports errors',async()=>{
 const vm=require('node:vm'), reads=[];
 const dir=__dirname;
 const module={exports:{}};
 let fail=false;
 vm.runInNewContext(fs.readFileSync(path.join(dir,'india-places.js'),'utf8'),{module,require(id){
   if(id.endsWith('.txt')){reads.push(id);return path.resolve(dir,id);}
   if(id==='expo-asset')return {Asset:{fromModule(file){return {localUri:file,downloadAsync:async()=>{}}}}};
   if(id==='expo-file-system/legacy')return {readAsStringAsync:async file=>{if(fail)throw new Error('Cannot read');return fs.readFileSync(file,'utf8');}};
   return require(id);
 },JSON,Error});
 assert.equal(reads.length,0);
 const rows=await module.exports.loadPlaces('07');
 assert.equal(rows[0][0],'Delhi');
 assert.equal(reads.length,1);
 assert.ok(reads[0].endsWith('/07.txt'));
 fail=true;await assert.rejects(module.exports.loadPlaces('07'),/Cannot read/);
});
