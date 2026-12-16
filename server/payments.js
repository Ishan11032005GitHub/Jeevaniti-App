const crypto=require('node:crypto');
const error=(message,status=400)=>Object.assign(Error(message),{status});
const assert=(ok,message,status)=>{if(!ok)throw error(message,status)};
const testKey=k=>typeof k==='string'&&/^rzp_test_[A-Za-z0-9]+$/.test(k);
function publicSettings(config,credentials){
 const provider=config?.provider==='shiprocket'?'shiprocket':'razorpay';
 return {provider,mode:'test',enabled:provider==='razorpay'&&config?.enabled===true&&testKey(credentials?.keyId)&&!!credentials?.secret,configured:!!(testKey(credentials?.keyId)&&credentials?.secret)};
}
function validateCredentials(keyId,secret){
 assert(testKey(keyId),'Enter a Razorpay TEST Key ID (rzp_test_...)');
 assert(typeof secret==='string'&&/^[A-Za-z0-9_-]{8,128}$/.test(secret),'Enter the Razorpay Test Key Secret');
 return {keyId,secret};
}
async function gateway(credentials,route,body){
 assert(credentials&&testKey(credentials.keyId)&&credentials.secret,'Test keys not configured',409);
 let response;
 try{response=await fetch('https://api.razorpay.com/v1/'+route,{method:body?'POST':'GET',headers:{Authorization:'Basic '+Buffer.from(credentials.keyId+':'+credentials.secret).toString('base64'),'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(10000)});}catch{throw error('Razorpay connection failed. Retry or check internet.',502)}
 assert(response.ok,response.status===401?'Razorpay test keys rejected':'Razorpay request failed',502);
 return response.json();
}
function verifiedPayment(payment,attempt){return payment?.status==='captured'&&payment.order_id===attempt.order_id&&payment.amount===attempt.amount&&payment.currency==='INR'&&/^pay_[A-Za-z0-9]+$/.test(payment.id||'');}
function signatureOK(secret,order,payment,signature){if(typeof signature!=='string'||!/^[a-f0-9]{64}$/i.test(signature))return false;const expected=crypto.createHmac('sha256',secret).update(order+'|'+payment).digest();return crypto.timingSafeEqual(expected,Buffer.from(signature,'hex'));}
module.exports={publicSettings,validateCredentials,gateway,verifiedPayment,signatureOK};
