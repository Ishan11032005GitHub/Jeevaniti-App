// Owner-only, read-only Shopify order reader. Credentials stay in server memory.
const QUERY=`query ShopOrders($after: String) { orders(first: 20, after: $after, sortKey: CREATED_AT, reverse: true) { pageInfo { hasNextPage endCursor } nodes { id name createdAt cancelledAt sourceName customAttributes { key value } displayFinancialStatus displayFulfillmentStatus currentTotalPriceSet { shopMoney { amount currencyCode } } lineItems(first: 20) { nodes { name quantity } pageInfo { hasNextPage } } } } }`;
function fail(message,status=502){throw Object.assign(new Error(message),{status});}
// Operational attribution only: a cart attribute is not a security proof.
function orderSource(o){
 const markers=(Array.isArray(o.customAttributes)?o.customAttributes:[]).filter(a=>a?.key==='jeevaniti_order_source');
 if(markers.length===1&&markers[0].value==='mobile_app')return 'app';
 if(markers.length)return 'unknown';
 const native=String(o.sourceName||'').trim().toLowerCase();
 if(native==='web')return 'web_untagged';
 return native?'other':'unknown';
}
function createReader(request=globalThis.fetch){
 let config=null, cached=null, generation=0;
 const status=()=>({configured:!!config,shop:config?.shop||''});
 async function json(url,options){
  let r;try{r=await request(url,{...options,redirect:'error',signal:AbortSignal.timeout(15000)});}catch{fail('Could not reach Shopify. Check connection and retry.');}
  if(!r.ok)fail(r.status===401||r.status===403?'Shopify denied access. Check app installation, credentials and read_orders permission.':r.status===429?'Shopify rate limit. Retry shortly.':'Shopify request failed (HTTP '+r.status+').');
  try{return await r.json();}catch{fail('Invalid response from Shopify.');}
 }
 async function access(cfg){
  if(cfg.token)return cfg.token;
  if(cached?.config===cfg&&cached.expires>Date.now()+60000)return cached.token;
  const payload=await json('https://'+cfg.shop+'/admin/oauth/access_token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({grant_type:'client_credentials',client_id:cfg.clientId,client_secret:cfg.clientSecret})});
  if(typeof payload.access_token!=='string'||!payload.access_token)fail('Shopify did not return an access token.');
  if(config===cfg)cached={config:cfg,token:payload.access_token,expires:Date.now()+Math.max(0,Number(payload.expires_in)||0)*1000};
  return payload.access_token;
 }
 async function list(after=null,cfg=config){
  if(!cfg)fail('Connect Shopify first.',409);
  if(after!==null&&(typeof after!=='string'||after.length>2048))fail('Invalid page cursor.',400);
  const token=await access(cfg);
  const result=await json('https://'+cfg.shop+'/admin/api/2026-10/graphql.json',{method:'POST',headers:{'Content-Type':'application/json','X-Shopify-Access-Token':token},body:JSON.stringify({query:QUERY,variables:{after}})});
  if(result.errors?.length||!Array.isArray(result.data?.orders?.nodes))fail('Shopify order access failed. Confirm read_orders permission and app installation.');
  const orders=result.data.orders;
  return {rows:orders.nodes.map(o=>({id:String(o.id),name:String(o.name),createdAt:o.createdAt,cancelled:!!o.cancelledAt,source:orderSource(o),financial:o.displayFinancialStatus,fulfillment:o.displayFulfillmentStatus,amount:o.currentTotalPriceSet?.shopMoney?.amount,currency:o.currentTotalPriceSet?.shopMoney?.currencyCode,items:(o.lineItems?.nodes||[]).map(x=>({name:x.name,quantity:x.quantity})),moreItems:!!o.lineItems?.pageInfo?.hasNextPage})),next:orders.pageInfo?.hasNextPage?orders.pageInfo.endCursor:null};
 }
 async function connect(b){
  const shop=String(b.shop||'').trim().toLowerCase();
  if(!/^[a-z0-9][a-z0-9-]{0,62}\.myshopify\.com$/.test(shop))fail('Enter the exact shop-name.myshopify.com domain, without https:// or paths.',400);
  const clientId=String(b.clientId||'').trim(),clientSecret=String(b.clientSecret||'').trim(),token=String(b.token||'').trim();
  if(token?(!/^shpat_[A-Za-z0-9_-]+$/.test(token)||token.length>512||clientId||clientSecret):(!clientId||!clientSecret||clientId.length>512||clientSecret.length>512))fail('Enter Client ID and Client Secret, or an existing Admin API access token.',400);
  const cfg={shop,clientId,clientSecret,token}, g=++generation;
  const first=await list(null,cfg);
  if(g!==generation)fail('Connection changed. Try again.',409);
  config=cfg;cached=null;
  return {...status(),...first};
 }
 function disconnect(){generation++;config=null;cached=null;return status();}
 return {status,connect,list,disconnect};
}
module.exports={createReader,orderSource};
