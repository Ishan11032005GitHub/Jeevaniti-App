const seed = require("./catalog.json");
function mergeItems(list,cfg,uri){
  const hidden = new Set(Array.isArray(cfg?.hidden)?cfg.hidden:[]);
  return [...new Map(list.filter(x=>x&&typeof x.name==="string"&&typeof x.path==="string"&&Array.isArray(x.variants)&&x.variants.length&&x.variants.every(v=>v&&/^\d+$/.test(String(v.id))&&Number.isFinite(v.price)&&v.price>=0)&&!hidden.has(x.path)).map(x=>{
    const d=cfg.studio?.products?.[x.path]||{};
    const archived=seed.find(i=>i.path===x.path);
    const images=[...new Set([d.photo,...(Array.isArray(d.gallery)?d.gallery:[]),x.photo,...(Array.isArray(x.images)?x.images:[]),...(x.images?.length?[]:archived?.images||[])].filter(x=>typeof x==="string"&&x.length).map(uri))];
    return [x.path,{...x,images,photo:images[0],description:d.description||x.description||archived?.description,name:d.name||x.name,featured:!!d.featured}];
  })).values()].sort((a,b)=>Number(b.featured)-Number(a.featured));
}
function gallery(p){
 const slides=(p.images||[]).map(src=>({src,zoom:1}));
 if(slides.length)while(slides.length<4)slides.push({src:slides[0].src,zoom:1+(slides.length)*0.27});
 return slides;
}
function related(p,goods){
 const terms=x=>new Set(x.path.split("/").pop().split("-").filter(w=>w.length>2&&!["jeevaniti","the","and","with","for","set","free"].includes(w)));
 const a=terms(p);
 const points=x=>[...terms(x)].filter(k=>a.has(k)).length*2+Number(!!x.featured);
 return goods.filter(x=>x.path!==p.path&&x.variants.some(v=>v.available)).sort((x,y)=>points(y)-points(x)).slice(0,4);
}
module.exports={mergeItems,gallery,related};
