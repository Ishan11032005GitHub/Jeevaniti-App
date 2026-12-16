const test=require('node:test'),assert=require('node:assert/strict');
const {createReader,orderSource}=require('./shop-orders');
const response=(data,status=200)=>({ok:status===200,status,json:async()=>data});
const node={id:'gid://shopify/Order/1',name:'#1001',createdAt:'2026-12-15T10:00:00Z',sourceName:'web',customAttributes:[{key:'jeevaniti_order_source',value:'mobile_app'},{key:'private_note',value:'not returned'}],displayFinancialStatus:'PAID',displayFulfillmentStatus:'UNFULFILLED',currentTotalPriceSet:{shopMoney:{amount:'499.00',currencyCode:'INR'}},lineItems:{nodes:[{name:'Bracelet',quantity:1}],pageInfo:{hasNextPage:false}},email:'never returned'};
test('read only, credentials, pagination and redaction',async()=>{
 let calls=[];
 const reader=createReader(async(url,opts)=>{calls.push([url,opts]);if(url.endsWith('access_token'))return response({access_token:'mock-token',expires_in:86400});const v=JSON.parse(opts.body);assert.equal(opts.headers['X-Shopify-Access-Token'],'mock-token');assert.equal(opts.redirect,'error');assert.match(v.query,/query ShopOrders/);return response({data:{orders:{nodes:[node],pageInfo:{hasNextPage:!v.variables.after,endCursor:'next'}}}});});
 assert.deepEqual(reader.status(),{configured:false,shop:''});await assert.rejects(reader.list(),/Connect Shopify/);
 await assert.rejects(reader.connect({shop:'example.com',clientId:'a',clientSecret:'b'}),/myshopify/);assert.equal(calls.length,0);
 const first=await reader.connect({shop:'store.myshopify.com',clientId:'a',clientSecret:'b'});assert.equal(first.rows[0].amount,'499.00');assert.equal(first.rows[0].financial,'PAID');assert.equal(first.rows[0].source,'app');assert(!JSON.stringify(first).includes('private_note'));assert(!JSON.stringify(first).includes('not returned'));assert.equal(first.next,'next');assert(!JSON.stringify(first).includes('mock-token'));assert(!JSON.stringify(first).includes('email'));
 assert.equal((await reader.list(first.next)).next,null);await reader.list();assert.equal(calls.filter(x=>x[0].endsWith('access_token')).length,2);reader.disconnect();await assert.rejects(reader.list(),/Connect Shopify/);
});
test('failed credentials do not activate connection',async()=>{const r=createReader(async()=>response({},401));await assert.rejects(r.connect({shop:'store.myshopify.com',token:'shpat_dummy'}),/denied access/);assert.equal(r.status().configured,false);});
test('GraphQL permission error does not show empty order list',async()=>{const r=createReader(async()=>response({errors:[{message:'Access denied'}]}));await assert.rejects(r.connect({shop:'store.myshopify.com',token:'shpat_dummy'}),/order access failed/);assert.equal(r.status().configured,false);});

test('source labels are conservative for legacy, other and conflicting records',()=>{
 assert.equal(orderSource({sourceName:'web'}),'web_untagged');
 assert.equal(orderSource({sourceName:'pos'}),'other');
 assert.equal(orderSource({}),'unknown');
 assert.equal(orderSource({sourceName:'web',customAttributes:[{key:'jeevaniti_order_source',value:'other'}]}),'unknown');
 assert.equal(orderSource({sourceName:'web',customAttributes:[{key:'jeevaniti_order_source',value:'mobile_app'},{key:'jeevaniti_order_source',value:'other'}]}),'unknown');
 assert.equal(orderSource({sourceName:'web',customAttributes:[{key:'unrelated',value:'mobile_app'}]}),'web_untagged');
});
