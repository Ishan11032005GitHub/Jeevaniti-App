// Offline copy only. Never overwrite a database or expose a key.
const fs=require('node:fs'), path=require('node:path'), net=require('node:net');
const {DatabaseSync}=require('node:sqlite');
const data=path.join(__dirname,'server','data');
function validate(dir){
 for(const n of ['jeevaniti.db','owner-key.txt']) if(!fs.statSync(path.join(dir,n),{throwIfNoEntry:false})?.isFile()) throw Error('Missing '+n+' in selected data folder');
 const db=new DatabaseSync(path.join(dir,'jeevaniti.db'),{readOnly:true});
 try{if(db.prepare('PRAGMA quick_check').get().quick_check!=='ok'||!db.prepare("SELECT k FROM records WHERE k='config'").get())throw Error('Database verification failed');}finally{db.close()}
}
function copy(source,target){
 if(fs.existsSync(target))throw Error('Destination exists. Refusing to overwrite data.');
 fs.mkdirSync(path.dirname(target),{recursive:true});
 const temp=fs.mkdtempSync(path.join(path.dirname(target),'.jn-copy-'));
 try{
  for(const n of ['jeevaniti.db','jeevaniti.db-wal','owner-key.txt']){
   const src=path.join(source,n);if(fs.existsSync(src))fs.copyFileSync(src,path.join(temp,n),fs.constants.COPYFILE_EXCL);
  }
  validate(temp);fs.renameSync(temp,target);
 }catch(e){fs.rmSync(temp,{recursive:true,force:true});throw e;}
}
async function main(){
 const mode=process.argv[2];
 if(!['backup','import'].includes(mode))throw Error('Use backup or import');
 const arg=process.argv[3];
 if(!arg)throw Error('Select a folder path');
 const selected=path.resolve(arg);
 if(mode==='import'&&fs.existsSync(data))throw Error('New server/data already exists. No changes made. Use a freshly extracted ZIP.');
 const probe=net.createServer();
 await new Promise((resolve,reject)=>{probe.once('error',()=>reject(Error('Port 4317 busy. Stop all admin windows first.')));probe.listen(4317,'0.0.0.0',resolve)});
 try{
  if(mode==='backup'){
   const dest=path.join(selected,'Jeevaniti-backup-'+new Date().toISOString().replace(/[:.]/g,'-'));
   copy(data,dest);console.log('Verified private backup: '+dest);
  }else{copy(selected,data);console.log('Import verified. Original data unchanged. Use your existing admin key.');}
 }finally{probe.close()}
}
main().catch(e=>{console.error(e.message);process.exitCode=1});
