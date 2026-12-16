const {root,cartPath}=require('./core');
function activeOffer(offer,now=Date.now()){
 return offer&&typeof offer.code==='string'&&offer.code.trim()&&Number(offer.end)>now?offer:null;
}
function storefrontPath(lines,offer,now=Date.now()){
 const active=activeOffer(offer,now);
 return cartPath(lines)+'?storefront=true'+(active?'&discount='+encodeURIComponent(active.code):'');
}
function checkoutUrl(path){
 if(typeof path!=='string'||!/^\/cart\/\d+:[1-9]\d*(,\d+:[1-9]\d*)*\?storefront=true(?:&discount=[A-Za-z0-9_.!~*'()%+-]+)?$/.test(path))throw Error('Invalid checkout path');
 const rows=path.split('?')[0].slice(6).split(',').map(s=>s.split(':'));
 if(new Set(rows.map(r=>r[0])).size!==rows.length||rows.some(r=>Number(r[1])>20))throw Error('Invalid quantity');
 return root+path;
}
// Validate the existing cart path before converting it to a direct checkout permalink.
function embeddedCheckoutUrl(path){
 const url=checkoutUrl(path).replace(/\?storefront=true(?:&|$)/,m=>m.endsWith('&')?'?':'');
 // Shopify legacy cart permalink attributes are copied to order customAttributes.
 return url+(url.includes('?')?'&':'?')+'attributes%5Bjeevaniti_order_source%5D=mobile_app';
}
module.exports={activeOffer,storefrontPath,checkoutUrl,embeddedCheckoutUrl};
