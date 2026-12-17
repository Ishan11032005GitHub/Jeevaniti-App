const assert = require("node:assert/strict"),
  test = require("node:test"),
  os = require("node:os"),
  fs = require("node:fs");
const temp = fs.mkdtempSync(os.tmpdir() + "/jn-");
process.env.DATA_DIR = temp;
process.env.ADMIN_KEY = "unit-test-" + require("crypto").randomUUID();
const { server, db } = require("./server");
const pay=require("./payments"),crypto=require("node:crypto");
const orders=new Map();let orderSeq=0;
const originalGateway=pay.gateway;
pay.gateway=async (credentials,route,body)=>{
  assert.equal(credentials.keyId,"rzp_test_dummy123");assert.equal(credentials.secret,"dummysecret123");
  if(route==="payments?count=1")return {items:[]};
  if(route==="orders") {const id="order_Test"+(++orderSeq);orders.set(id,{id,...body,items:[]});return {id,amount:body.amount,currency:body.currency};}
  const id=route.split("/")[1];return {items:orders.get(id).items};
};
test("admin / app sync, auth, concurrency, chat, status and privacy", async (t) => {
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  t.after(() => {
    server.close();
    db.close();
    pay.gateway=originalGateway;
    fs.rmSync(temp, { recursive: true, force: true });
  });
  const base = "http://127.0.0.1:" + server.address().port;
  const root = await fetch(base + "/");
  assert.equal(root.status, 200);
  assert.match(await root.text(), /Jeevaniti — testing dashboard/);
  const demoScript = await fetch(base + "/demo.js");
  assert.equal(demoScript.status, 200);
  assert.match(await demoScript.text(), /Simulate refund/);
  const adminPage = await fetch(base + "/admin");
  assert.equal(adminPage.status, 200);
  assert.match(await adminPage.text(), /Jeevaniti · Admin/);
  const post = async (route, b = {}, token = "", expected = 200) => {
    const res = await fetch(
      "http://127.0.0.1:" + server.address().port + "/api/" + route,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + token,
        },
        body: JSON.stringify(b),
      },
    );
    const result = await res.json();
    assert.equal(
      res.status,
      expected,
      route + JSON.stringify(result).slice(0, 160),
    );
    return result;
  };
  const owner = (await post("owner", { key: process.env.ADMIN_KEY })).token;
  await post("dashboard", {}, "", 401);
  await post("shopOrdersStatus", {}, "", 401);
  assert.deepEqual(await post("shopOrdersStatus", {}, owner), {configured:false,shop:""});
  await post("shopOrdersList", {}, owner, 409);
  const register = (phone) =>
    post("auth", {
      register: true,
      name: "Test",
      phone,
      password: "dummy-test-123",
    });
  const a = (await register("9000000001")).token,
    b = (await register("9000000002")).token;
  await post("dashboard", {}, a, 403);
  const { config, catalog } = await post("dashboard", {}, owner);
  let rev = config.rev;
  assert.equal((await post("app")).studio.shopPayment.provider,"shiprocket");
  await post("shopPaymentSettings",{provider:"razorpay",rev},a,403);
  await post("shopPaymentSettings",{provider:"invalid",rev},owner,400);
  await post("shopPaymentSettings",{provider:"razorpay",rev:rev++},owner);
  let shopState=(await post("app")).studio;
  assert.equal(shopState.shopPayment.provider,"razorpay");
  assert.equal(shopState.shopPayment.enabled,false);
  assert.equal(shopState.settings.enabled,false);
  assert.equal(shopState.consultationPayment.provider,"razorpay");
  await post("shopPaymentSettings",{provider:"shiprocket",rev:rev-1},owner,409);
  await post("shopPaymentSettings",{provider:"shiprocket",rev:rev++},owner);
  assert.equal((await post("app")).studio.settings.enabled,true);

  const iconBytes=fs.readFileSync(require('node:path').join(__dirname,'../Jeevaniti/assets/icon.png'));
  const icon=(await post('upload',{data:iconBytes.toString('base64')},owner)).url;
  await post('launcherIcon',{icon,rev},a,403);
  await post('launcherIcon',{icon:'https://example.com/icon.png',rev},owner,400);
  await post('launcherIcon',{icon:'/media/'+'0'.repeat(64),rev},owner,400);
  await post('launcherIcon',{icon,rev:rev++},owner);
  assert.equal((await post('app')).studio.brand.launcherIcon,icon);
  await post('studio',{section:'brand',logo:'',contact:'test@example.com',phone:'123',rev:rev++},owner);
  assert.equal((await post('app')).studio.brand.launcherIcon,icon);
  const assetDir=fs.mkdtempSync(os.tmpdir()+'/jn-icon-');
  try {
    const sync=require('./branding-icon.cjs').syncIcon;
    assert.equal(await sync('http://127.0.0.1:'+server.address().port,icon,assetDir),'./assets/launcher-custom.png');
    assert.deepEqual(fs.readFileSync(assetDir+'/launcher-custom.png'),iconBytes);
    await post('launcherIcon',{icon:'',rev:rev++},owner);
    assert.equal((await post('app')).studio.brand.launcherIcon,'');
    assert.equal(await sync('', '', assetDir),'./assets/icon.png');
  } finally {fs.rmSync(assetDir,{recursive:true,force:true});}
  assert.equal(config.studio.settings.start,10);
  assert.equal(config.studio.settings.end,20);
  await post(
    "visibility",
    { path: catalog[0].path, hidden: true, rev: rev++ },
    owner,
  );
  assert.ok((await post("app")).hidden.includes(catalog[0].path));
  await post("banner", { rev: 1, banner: "a", hi: "" }, owner, 409);
  const expert = config.people[0],
    slot = "2099-10-02T19:30";
  await post(
    "expert",
    {
      ...expert,
      tags: expert.tags.join(","),
      slots: [slot],
      fee: 600,
      rev: rev++,
    },
    owner,
  );
  const book = { path: expert.path, slot, topic: "career", fee: 600,mode:"Video call" };
  await post("reserve",book,a,409);
  await post("paymentStart",book,a,409);
  const settings={provider:"razorpay",keyId:"rzp_test_dummy123",secret:"dummysecret123",enabled:true,rev};
  await post("paymentSettings",settings,a,403);
  await post("paymentSettings",{...settings,keyId:"rzp_live_x"},owner,400);
  await post("paymentSettings",{...settings,provider:"shiprocket"},owner,409);
  await post("paymentSettings",settings,owner);rev++;
  const publicApp=await post("app");
  assert.equal(publicApp.studio.consultationPayment.enabled,true);
  assert.ok(!JSON.stringify(publicApp).includes(settings.secret));
  assert.ok(!JSON.stringify(await post("dashboard",{},owner)).includes(settings.secret));
  await post("paymentCheck",{},owner);
  await post("paymentStart",{...book,fee:1},a,409);
  const {id,orderId,amount}=await post("paymentStart",book,a);
  assert.equal(amount,60000);
  await post("paymentStart",book,b,409);
  assert.deepEqual((await post("app")).people[0].slots,[]);
  assert.equal((await post("mine",{},a)).bookings[0].status,"Payment pending");
  await post("status",{id,status:"Confirmed"},owner,409);
  await post("paymentVerify",{id},b,403);
  assert.equal((await post("paymentVerify",{id},a)).paid,false);
  assert.equal((await post("paymentResume",{id},a)).orderId,orderId);
  const signature=crypto.createHmac('sha256',settings.secret).update(orderId+'|pay_Test1').digest('hex');
  await post("paymentVerify",{id,paymentId:"pay_Test1",signature:"0".repeat(64)},a,400);
  orders.get(orderId).items=[{id:"pay_Test1",order_id:orderId,status:"captured",amount:1,currency:"INR"}];
  assert.equal((await post("paymentVerify",{id,paymentId:"pay_Test1",signature},a)).paid,false);
  orders.get(orderId).items=[{id:"pay_Test1",order_id:orderId,status:"authorized",amount,currency:"INR"}];
  assert.equal((await post("paymentVerify",{id},a)).paid,false);
  orders.get(orderId).items[0].status="captured";
  assert.equal((await post("paymentVerify",{id,paymentId:"pay_Test1",signature},a)).paid,true);
  assert.equal((await post("paymentVerify",{id},a)).paid,true);
  await post("message", { id, text: "Hello" }, a);
  await post("message", { id, text: "Private" }, b, 403);
  await post("message", { id, text: "Confirmed" }, owner);
  const mine = (await post("mine", {}, a)).bookings;
  assert.equal(mine[0].messages.length, 2);
  assert.equal(mine[0].status, "Confirmed");
  assert.equal(mine[0].payment.payment_id,"pay_Test1");
  assert.equal((await post("mine", {}, b)).bookings.length, 0);
  await post("status", { id, status: "Cancelled" }, a);
  assert.equal((await post("app")).people[0].slots[0], slot);
  await post("paymentSettings",{provider:"shiprocket",enabled:false,rev:rev++},owner);
  assert.equal((await post("app")).studio.consultationPayment.provider,"shiprocket");
  await post("paymentStart",book,b,409);
  await post("paymentSettings",{provider:"razorpay",enabled:true,rev:rev++},owner);
  const another=await post("paymentStart",book,b);
  await post("paymentSettings",{...settings,rev},owner,409);
  assert.equal((await post("paymentResume",{id:another.id},b)).orderId,another.orderId);
  await post("discardTestHold",{id:another.id},b,403);
  await post("discardTestHold",{id:another.id},owner);
  await post("paymentResume",{id:another.id},b,409);
  assert.equal((await post("app")).people[0].slots[0],slot);
  await post("logout", {}, a);
  await post("mine", {}, a, 401);
  await post(
    "reading",
    { sign: "aries", body: "Test reading", date: "2099-06-01", rev: rev++ },
    owner,
  );
  assert.ok((await post("app")).readings["2099-06-01/aries"]);

  await post("studio", { section: "settings", rev }, b, 403);
  await post("upload", {}, b, 403);
  await post(
    "expert",
    {
      ...expert,
      tags: expert.tags.join(","),
      slots: ["2099-10-02T22:30"],
      fee: 600,
      rev,
    },
    owner,
    400,
  );
  await post(
    "studio",
    {
      section: "settings",
      enabled: true,
      buy: true,
      start: 9,
      end: 18,
      minimum: 250,
      rev: rev++,
    },
    owner,
  );
  const png = fs.readFileSync(__dirname + "/public/icon.png");
  const { url } = await post("upload", { data: png.toString("base64") }, owner);
  const file = await fetch("http://127.0.0.1:" + server.address().port + url);
  assert.deepEqual(Buffer.from(await file.arrayBuffer()), png);
  await post(
    "studio",
    { section: "page", key: "home", photo: url, en: "Home test", rev: rev++ },
    owner,
  );
  await post(
    "studio",
    { section: "item", key: catalog[0].path, featured: true, rev: rev++ },
    owner,
  );
  const { studio } = await post("app");
  assert.equal(studio.pages.home.photo, url);
  assert.equal(studio.settings.minimum, 250);
  assert.ok(studio.products[catalog[0].path].featured);

  const deal = {
    section: "offer",
    code: "TEST10",
    enabled: true,
    start: "2020-01-01T00:00",
    end: "2099-01-01T00:00",
    en: "Test",
  };
  await post("studio", { ...deal, rev }, b, 403);
  await post("studio", { ...deal, rev: rev++ }, owner);
  const view = (await post("app")).studio;
  assert.equal(view.offer.code, "TEST10");
  assert.equal(view.offers, undefined);
  await post("studio", { ...deal, rev }, owner, 400);
  await post(
    "studio",
    { ...deal, key: view.offer.id, enabled: false, rev: rev++ },
    owner,
  );
  assert.equal((await post("app")).studio.offer, null);
  for (const [start, end] of [
    ["2098-01-01T00:00", "2099-01-01T00:00"],
    ["2020-01-01T00:00", "2021-01-01T00:00"],
  ]) {
    await post(
      "studio",
      { ...deal, key: view.offer.id, start, end, rev: rev++ },
      owner,
    );
    assert.equal((await post("app")).studio.offer, null);
  }
  await post(
    "studio",
    { section: "removeOffer", key: view.offer.id, rev: rev++ },
    owner,
  );
  assert.deepEqual(
    (await post("dashboard", {}, owner)).config.studio.offers,
    [],
  );

 const path=catalog[1].path;
 const draft={path,rating:5,body:"API test only"};
 await post("review",draft,"",401);
 await post("review",{...draft,rating:6},b,400);
 await post("review",draft,b);
 assert.equal((await post("reviews",{path})).total,0);
 const first=(await post("dashboard",{},owner)).feedback[0];
 await post("moderate",{id:first.id,status:"Approved"},b,403);
 await post("testimonial",{...draft,author:"Test"},b,403);
 await post("moderate",{id:first.id,status:"Approved"},owner);
 const pub=await post("reviews",{path});
 assert.equal(pub.total,1);
 assert.equal(pub.average,5);
 assert.ok(!("uid" in pub.rows[0])&&!JSON.stringify(pub).includes("9000000002"));
 assert.equal((await post("reviews",{path:catalog[2].path})).total,0);
 await post("review",{...draft,rating:4},b);
 assert.equal((await post("reviews",{path})).total,0);
 await post("moderate",{id:first.id,status:"Approved"},owner,409);
 await post("testimonial",{...draft,author:"Test"},owner);
{
 const id=(await post("reviews",{path})).rows[0].id;
 await post("testimonial",{...draft,author:"Test",rating:3,id},owner);
 assert.equal((await post("reviews",{path})).average,3);
 await post("moderate",{id,status:"Hidden"},owner);
 assert.equal((await post("reviews",{path})).total,0);
 await post("moderate",{id,status:"Delete"},owner);
}
 await post("studio",{section:"item",key:path,photo4:url,rev:rev++},owner);
 assert.equal((await post("app")).studio.products[path].gallery[2],url);
});
