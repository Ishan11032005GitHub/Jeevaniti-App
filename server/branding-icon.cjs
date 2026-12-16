const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
function validIcon(b){return Buffer.isBuffer(b)&&b.length>=45&&b.length<=2097152&&b.subarray(0,8).toString('hex')==='89504e470d0a1a0a'&&b.readUInt32BE(8)===13&&b.toString('ascii',12,16)==='IHDR'&&b.readUInt32BE(16)===1024&&b.readUInt32BE(20)===1024&&b.subarray(-8,-4).toString('ascii')==='IEND';}
async function syncIcon(base,icon,assets,fetcher=fetch){
 if(!icon){console.log('App icon: original');return './assets/icon.png';}
 if(!/^\/media\/[a-f0-9]{64}$/.test(icon))throw Error('Invalid saved icon. Restore default in Branding.');
 const r=await fetcher(base+icon,{redirect:'error',signal:AbortSignal.timeout(12000)});
 if(!r.ok||r.headers.get('content-type')!=='image/png')throw Error('Saved app icon unavailable. Check Branding.');
 const b=Buffer.from(await r.arrayBuffer());
 if(!validIcon(b)||crypto.createHash('sha256').update(b).digest('hex')!==icon.slice(7))throw Error('Saved app icon invalid. Upload a new PNG in Branding.');
 fs.writeFileSync(path.join(assets,'launcher-custom.png'),b);console.log('App icon: saved Branding icon');return './assets/launcher-custom.png';
}
module.exports={validIcon,syncIcon};
