const studio = require("./studio");
const pay = require("./payments");
const secrets = require("./secrets");
const otpLib = require("./otp");
const pushLib = require("./push");
const feed = require("./people-feed");
const shopOrders = require("./shop-orders").createReader();
const http = require("node:http"),
  fs = require("node:fs"),
  os = require("node:os"),
  path = require("node:path"),
  crypto = require("node:crypto"),
  { DatabaseSync } = require("node:sqlite");
const { products } = require("./seed/core");
const rnd = () => crypto.randomBytes(24).toString("hex"),
  hash = (x) => crypto.createHash("sha256").update(x).digest("hex");
const dir = process.env.DATA_DIR || path.join(__dirname, "data");
fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
const keyFile = path.join(dir, "owner-key.txt");
if (!process.env.ADMIN_KEY && !fs.existsSync(keyFile))
  fs.writeFileSync(keyFile, rnd(), { mode: 0o600 });
const admin = process.env.ADMIN_KEY || fs.readFileSync(keyFile, "utf8").trim();
if (admin.length < 20) throw Error("Use a longer ADMIN_KEY");
const db = new DatabaseSync(path.join(dir, "jeevaniti.db"));
db.exec(`PRAGMA journal_mode=WAL;
CREATE TABLE IF NOT EXISTS feedback(id TEXT PRIMARY KEY,path TEXT,uid TEXT,author TEXT,rating INTEGER,body TEXT,status TEXT,created INTEGER,UNIQUE(path,uid));
CREATE INDEX IF NOT EXISTS feedback_product ON feedback(path,status,created);
CREATE TABLE IF NOT EXISTS media(id TEXT PRIMARY KEY,mime TEXT,bytes BLOB,created INTEGER);
CREATE TABLE IF NOT EXISTS records(k TEXT PRIMARY KEY,v TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY,name TEXT,phone TEXT UNIQUE,salt TEXT,pw TEXT,created INTEGER);
CREATE TABLE IF NOT EXISTS sessions(digest TEXT PRIMARY KEY,uid TEXT,expires INTEGER);
CREATE TABLE IF NOT EXISTS bookings(id TEXT PRIMARY KEY,uid TEXT,expert TEXT,name TEXT,slot TEXT,fee INTEGER,topic TEXT,status TEXT,created INTEGER);
CREATE UNIQUE INDEX IF NOT EXISTS one_slot ON bookings(expert,slot) WHERE status!='Cancelled';
CREATE TABLE IF NOT EXISTS consultation_payments(booking TEXT PRIMARY KEY,order_id TEXT UNIQUE,amount INTEGER NOT NULL,payment_id TEXT UNIQUE,mode TEXT NOT NULL,method TEXT,created INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS messages(id INTEGER PRIMARY KEY,booking TEXT,author TEXT,body TEXT,created INTEGER);
CREATE TABLE IF NOT EXISTS refunds(booking TEXT PRIMARY KEY,refund_id TEXT UNIQUE,amount INTEGER,status TEXT,created INTEGER);
CREATE TABLE IF NOT EXISTS client_errors(id INTEGER PRIMARY KEY,message TEXT,stack TEXT,version TEXT,platform TEXT,fatal INTEGER,created INTEGER);
`);
const otp = otpLib.create(db);
const push = pushLib.create(db);
const run = (sql, ...a) => db.prepare(sql).run(...a),
  all = (sql, ...a) => db.prepare(sql).all(...a),
  one = (sql, ...a) => db.prepare(sql).get(...a);
const put = (k, v) =>
    run("INSERT OR REPLACE INTO records VALUES(?,?)", k, JSON.stringify(v)),
  get = (k) =>
    JSON.parse(one("SELECT v FROM records WHERE k=?", k)?.v || "null");
if (!get("config"))
  put("config", {
    rev: 1,
    people: require("./seed/directory.json").map((p) => ({
      ...p,
      visible: true,
      fee: 0,
      slots: [],
    })),
    hidden: [],
    banner: "",
    hi: "",
    readings: {},
  });
if (!get("catalog")) put("catalog", require("./seed/catalog.json"));
// Payment keys are stored encrypted. Older databases kept them in plain text: seal them now.
{
  const stored = get("razorpay_test_credentials");
  if (stored && stored.sealed !== "v1") put("razorpay_test_credentials", secrets.seal(stored, admin));
}
const readCredentials = () => secrets.open(get("razorpay_test_credentials"), admin);
// Confirms a booking once its payment is captured (shared by app verification and the Razorpay webhook).
function confirmPaid(bookingId, paymentId) {
  db.exec("BEGIN IMMEDIATE");
  let confirmed = false;
  try {
    const b = one("SELECT status FROM bookings WHERE id=?", bookingId);
    const p = one("SELECT payment_id FROM consultation_payments WHERE booking=?", bookingId);
    check(b?.status === "Payment pending" || p?.payment_id === paymentId, "Test hold is closed", 409);
    run("UPDATE consultation_payments SET payment_id=? WHERE booking=? AND payment_id IS NULL", paymentId, bookingId);
    confirmed = run("UPDATE bookings SET status='Confirmed' WHERE id=? AND status='Payment pending'", bookingId).changes > 0;
    db.exec("COMMIT");
  } catch (e) { db.exec("ROLLBACK"); throw e; }
  if (confirmed) { notifyBooking(bookingId, "Booking confirmed", "Your consultation with {name} on {when} is confirmed."); waBooking(bookingId, "confirmed"); }
}
function whenLabel(slot) {
  const d = new Date(time(slot));
  return d.toLocaleString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
}
// WhatsApp booking messages are sent by the Drishti server (one WhatsApp number for the whole business).
// Signed with AUTOMATION_SECRET; does nothing until that secret is set.
function waBooking(id, event) {
  const secret = process.env.AUTOMATION_SECRET;
  if (!secret) return;
  const b = one("SELECT b.id,b.name,b.slot,u.name customer,u.phone FROM bookings b JOIN users u ON u.id=b.uid WHERE b.id=?", id);
  if (!b?.phone) return;
  const body = JSON.stringify({ event, id: b.id, phone: b.phone, customer: b.customer || "", expert: b.name, when: whenLabel(b.slot), ts: Date.now() });
  const sig = "sha256=" + require("crypto").createHmac("sha256", secret).update(body).digest("hex");
  fetch(process.env.DRISHTI_AUTOMATION_URL || "https://drishti-2oe9.onrender.com/api/automation/booking", { method: "POST", headers: { "Content-Type": "application/json", "X-Jeevaniti-Signature": sig }, body, signal: AbortSignal.timeout(90000) })
    .then((r) => { if (!r.ok) console.warn("[whatsapp] booking", event, r.status); }).catch((e) => console.warn("[whatsapp] booking", event, e.message));
}
function notifyBooking(id, title, text) {
  const b = one("SELECT uid,name,slot FROM bookings WHERE id=?", id);
  if (b?.uid) push.toUser(b.uid, title, text.replace("{name}", b.name).replace("{when}", whenLabel(b.slot)), { screen: "bookings", open: "/my-bookings", id }).catch(() => {});
}
function check(ok, msg = "Invalid input", status = 400) {
  if (!ok) throw Object.assign(Error(msg), { status });
}
function str(x, n, min = 0) {
  check(typeof x === "string" && x.trim().length >= min && x.length <= n);
  return x.trim();
}
const time = (s) => Date.parse(s + ":00+05:30");
function slotOK(s) {
  return (
    typeof s === "string" &&
    /^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(s) &&
    Number.isFinite(time(s)) &&
    new Date(time(s) + 19800000).toISOString().slice(0, 16) === s
  );
}
function free(p, c) {
  const taken = new Set(
    all(
      "SELECT slot FROM bookings WHERE expert=? AND status!='Cancelled'",
      p.path,
    ).map((x) => x.slot),
  );
  return {
    ...p,
    slots: p.slots.filter(
      (s) => studio.daytime(s, c) && time(s) > Date.now() && !taken.has(s),
    ),
  };
}
function peopleView(c) {
  return c.people.filter((p) => p.visible).map((p) => free(p, c));
}
function issue(uid) {
  let token = rnd();
  run("DELETE FROM sessions WHERE expires<?", Date.now());
  run(
    "INSERT INTO sessions VALUES(?,?,?)",
    hash(token),
    uid,
    Date.now() + (uid === "owner" ? 8 : 720) * 3600000,
  );
  return { token };
}
const limit = new Map();
function throttle(ip) {
  if (limit.size > 1000) for (const [key, entry] of limit) if (entry.until < Date.now()) limit.delete(key);
  let a = limit.get(ip);
  if (!a || a.until < Date.now())
    limit.set(ip, (a = { count: 0, until: Date.now() + 60000 }));
  check(++a.count <= 18, "Please wait one minute", 429);
}
const derive = (pw, salt) =>
  new Promise((resolve, reject) =>
    crypto.scrypt(pw, salt, 64, (err, out) =>
      err ? reject(err) : resolve(out.toString("hex")),
    ),
  );
function bookings(uid) {
  const rows = uid
    ? all("SELECT * FROM bookings WHERE uid=? ORDER BY created DESC", uid)
    : all(
        "SELECT b.*,u.name customer,u.phone FROM bookings b JOIN users u ON u.id=b.uid ORDER BY b.created DESC",
      );
  return rows.map((b) => ({
    ...b,
    payment: one("SELECT order_id,amount,payment_id,mode,method FROM consultation_payments WHERE booking=?", b.id) || null,
    messages: all(
      "SELECT author,body,created FROM messages WHERE booking=? ORDER BY id",
      b.id,
    ),
  }));
}
let updating;
function refreshCatalog(){
  if(!updating)updating=(async()=>{
    let list = [];
    for (let page = 1; page <= 20; page++) {
      const r = await fetch(
        "https://jeevaniti.com/products.json?limit=250&page=" + page,
        { signal: AbortSignal.timeout(15000) },
      );
      check(r.ok, "Shopify unavailable", 502);
      const items = (await r.json()).products;
      list.push(...products(items));
      if (items.length < 250) break;
    }
    check(list.length, "Empty catalog", 502);
    put("catalog", list);
    put("synced", Date.now());

  })().finally(()=>{updating=null});
  return updating;
}
async function api(route, b, token, ip) {
  if(route==="/stock"){
    if(Date.now()-(get("synced")||0)>60000) await refreshCatalog();
    const hidden=get("config").hidden;
    return {products:get("catalog").filter(p=>!hidden.includes(p.path))};
  }
  if (["/auth", "/owner", "/otpSend", "/otpLogin", "/resetPassword", "/clientError"].includes(route)) throttle(ip);
  if (route === "/clientError") {
    const message = str(String(b.message || "").slice(0, 500), 500, 1);
    run("INSERT INTO client_errors(message,stack,version,platform,fatal,created) VALUES(?,?,?,?,?,?)", message,
      String(b.stack || "").slice(0, 4000), String(b.version || "").slice(0, 20), String(b.platform || "").slice(0, 20), b.fatal ? 1 : 0, Date.now());
    run("DELETE FROM client_errors WHERE id NOT IN (SELECT id FROM client_errors ORDER BY id DESC LIMIT 500)");
    return { ok: true };
  }
  const mobile = (x) => { const p = str(x, 10, 10); check(/^[6-9]\d{9}$/.test(p), "Enter an Indian mobile number"); return p; };
  if (route === "/otpSend") {
    check(otp.enabled(), "SMS verification is not configured on the server", 503);
    const phone = mobile(b.phone), purpose = b.purpose;
    check(["register", "reset", "login"].includes(purpose), "Invalid request");
    const known = !!one("SELECT id FROM users WHERE phone=?", phone);
    if (purpose === "register") check(!known, "Mobile already registered. Sign in instead.", 409);
    else if (!known) return { sent: true }; // do not reveal which numbers are registered
    return otp.send(phone, purpose);
  }
  if (route === "/otpLogin") {
    const phone = mobile(b.phone);
    otp.verify(phone, "login", b.otp);
    const user = one("SELECT * FROM users WHERE phone=?", phone);
    check(user, "Check mobile or code", 401);
    return { ...issue(user.id), name: user.name, phone };
  }
  if (route === "/resetPassword") {
    const phone = mobile(b.phone), pw = str(b.password, 100, 8);
    otp.verify(phone, "reset", b.otp);
    const user = one("SELECT * FROM users WHERE phone=?", phone);
    check(user, "Check mobile or code", 401);
    const salt = rnd();
    run("UPDATE users SET salt=?,pw=? WHERE id=?", salt, await derive(pw, salt), user.id);
    run("DELETE FROM sessions WHERE uid=?", user.id);
    return { ...issue(user.id), name: user.name, phone };
  }
  if (route === "/owner") {
    check(
      crypto.timingSafeEqual(
        Buffer.from(hash(str(b.key, 256))),
        Buffer.from(hash(admin)),
      ),
      "Invalid owner key",
      401,
    );
    return issue("owner");
  }
  if (route === "/auth") {
    let name = str(b.name || "", 60),
      phone = str(b.phone, 10, 10),
      pw = str(b.password, 100, 8);
    check(/^[6-9]\d{9}$/.test(phone), "Enter an Indian mobile number");
    let user = one("SELECT * FROM users WHERE phone=?", phone);
    if (b.register === true) {
      check(name.length >= 2, "Enter name");
      check(!user, "Mobile already registered", 409);
      if (otp.enabled()) otp.verify(phone, "register", b.otp);
      const salt = rnd(),
        id = rnd(),
        pass = await derive(pw, salt);
      check(!one("SELECT id FROM users WHERE phone=?", phone), "Mobile already registered", 409);
      run(
        "INSERT INTO users VALUES(?,?,?,?,?,?)",
        id,
        name,
        phone,
        salt,
        pass,
        Date.now(),
      );
      return { ...issue(id), name, phone };
    }
    const pass = await derive(pw, user?.salt || rnd());
    check(
      user && crypto.timingSafeEqual(Buffer.from(pass), Buffer.from(user.pw)),
      "Check mobile or password",
      401,
    );
    return { ...issue(user.id), name: user.name, phone };
  }
  const c = studio.ready(get("config"));
  const paymentConfig = get("payment_config") || {provider:"razorpay",enabled:false};
  const credentials = readCredentials();
  const paymentSettings = pay.publicSettings(paymentConfig, credentials);
  const shopProvider = get("shop_payment_provider") === "razorpay" ? "razorpay" : "shiprocket";
  const shopPaymentSettings = {provider:shopProvider, enabled:shopProvider==="shiprocket" && c.studio.settings.enabled, integration:shopProvider==="shiprocket"?"store_hosted":"not_connected"};
  if (route === "/reviews"){
    const path=str(b.path,350,1);
    check(!c.hidden.includes(path),"Unavailable",404);
    const offset=Number(b.offset||0);
    check(Number.isSafeInteger(offset)&&offset>=0);
    return {...one("SELECT count(*) AS total, round(avg(rating),1) AS average FROM feedback WHERE path=? AND status='Approved'",path),
      rows:all("SELECT id,author,rating,body,created,uid IS NULL AS curated FROM feedback WHERE path=? AND status='Approved' ORDER BY created DESC,id LIMIT 10 OFFSET ?",path,offset)};
  }
  if (route === "/app")
    return {
      catalog:get("catalog").filter(x=>!c.hidden.includes(x.path)),
      people: peopleView(c),
      studio: {
        ...c.studio,
        consultationPayment: paymentSettings,
        auth: { otp: otp.enabled() },
        shopPayment: shopPaymentSettings,
        settings: {...c.studio.settings,enabled:shopPaymentSettings.enabled},
        offers: undefined,
        offer:
          c.studio.offers.find(
            (o) => o.enabled && o.start <= Date.now() && Date.now() < o.end,
          ) || null,
      },
      hidden: c.hidden,
      auth: { otp: otp.enabled() },
      banner: c.banner,
      hi: c.hi,
      readings: c.readings,
      rev: c.rev,
    };
  const uid = one(
    "SELECT uid FROM sessions WHERE digest=? AND expires>?",
    hash(token),
    Date.now(),
  )?.uid;
  check(uid, "Sign in again", 401);
  if (route === "/logout") {
    run("DELETE FROM sessions WHERE digest=?", hash(token));
    return { ok: true };
  }
  const owner = uid === "owner";
  if (!owner && route === "/pushToken") {
    check(push.valid(b.token), "Invalid push token");
    push.register(uid, b.token, b.platform);
    return { ok: true };
  }
  if (!owner && route === "/deleteAccount") {
    const user = one("SELECT * FROM users WHERE id=?", uid);
    const pass = await derive(str(b.password, 100, 1), user.salt);
    check(crypto.timingSafeEqual(Buffer.from(pass), Buffer.from(user.pw)), "Password is wrong", 401);
    db.exec("BEGIN IMMEDIATE");
    try {
      // Unpaid future requests are cancelled. Paid bookings stay (anonymised) for accounts and refunds.
      run("UPDATE bookings SET status='Cancelled' WHERE uid=? AND status IN ('Pending','Payment pending')", uid);
      run("UPDATE bookings SET uid='deleted' WHERE uid=?", uid);
      run("DELETE FROM feedback WHERE uid=? AND status!='Approved'", uid);
      run("UPDATE feedback SET uid=?,author='Former customer' WHERE uid=?", "deleted:" + rnd().slice(0, 12), uid);
      run("DELETE FROM sessions WHERE uid=?", uid);
      run("DELETE FROM users WHERE id=?", uid);
      db.exec("COMMIT");
    } catch (e) { db.exec("ROLLBACK"); throw e; }
    push.forget(uid);
    return { deleted: true };
  }
  if(route==="/shopPaymentSettings"){
    check(owner,"Access denied",403);
    check(["shiprocket","razorpay"].includes(b.provider),"Choose a gateway");
    check(b.rev===c.rev,"Another edit was saved. Refresh first.",409);
    put("shop_payment_provider",b.provider);
    c.rev++;put("config",c);return {ok:true};
  }
  if(route==="/paymentSettings"){
    check(owner,"Access denied",403);
    check(["127.0.0.1","::1","::ffff:127.0.0.1"].includes(ip)||process.env.ALLOW_REMOTE_PAYMENT_ADMIN==="1","Open admin on this computer at 127.0.0.1 to configure payments (or set ALLOW_REMOTE_PAYMENT_ADMIN=1 on an HTTPS server)",403);
    check(["razorpay","shiprocket"].includes(b.provider),"Choose a gateway");
    check(b.rev===c.rev,"Another edit was saved. Refresh first.",409);
    let next=credentials;
    if(b.keyId||b.secret){
      check(!one("SELECT p.booking FROM consultation_payments p JOIN bookings b ON b.id=p.booking WHERE p.payment_id IS NULL AND b.status='Payment pending'"),"Resolve outstanding test payments before changing keys",409);
      next=pay.validateCredentials(b.keyId,b.secret);
      await pay.gateway(next,"payments?count=1");
    }
    check(b.enabled!==true||b.provider==="razorpay","Shiprocket consultation integration is not installed",409);
    check(b.enabled!==true||!!next,"Configure test keys first",409);
    check(get("config").rev===c.rev,"Another edit was saved. Refresh first.",409);
    if(next!==credentials){
      check(!one("SELECT p.booking FROM consultation_payments p JOIN bookings b ON b.id=p.booking WHERE p.payment_id IS NULL AND b.status='Payment pending'"),"Resolve outstanding test payments before changing keys",409);
      put("razorpay_test_credentials",secrets.seal(next,admin));
    }
    put("payment_config",{provider:b.provider,enabled:b.enabled===true});
    c.rev++;put("config",c);return {ok:true};
  }
  if(route==="/paymentCheck"){
    check(owner,"Access denied",403);await pay.gateway(credentials,"payments?count=1");return {ok:true};
  }
  if(route==="/paymentStart"){
    check(!owner,"Access denied",403);
    check(paymentSettings.enabled,"Consultation payments are not configured",409);
    const p=c.people.find(x=>x.visible&&x.path===b.path);
    check(p&&slotOK(b.slot)&&free(p,c).slots.includes(b.slot),"Slot unavailable. Refresh.",409);
    check(p.fee>0&&p.fee===b.fee,"Fee changed or not configured. Refresh.",409);
    check(["Video call","Audio call"].includes(b.mode),"Select consultation mode");
    const topic=str(b.topic,400,2),id=rnd().slice(0,14),amount=p.fee*100;
    // Hold slot before awaiting the gateway. No unpaid confirmation.
    db.exec("BEGIN IMMEDIATE");
    try{
      run("INSERT INTO bookings VALUES(?,?,?,?,?,?,?,?,?)",id,uid,p.path,p.name,b.slot,p.fee,topic,"Payment pending",Date.now());
      run("INSERT INTO consultation_payments VALUES(?,NULL,?,NULL,?,?,?)",id,amount,pay.modeOf(credentials.keyId),b.mode,Date.now());
      db.exec("COMMIT");
    }catch(e){db.exec("ROLLBACK");throw e;}
    try{
      const order=await pay.gateway(credentials,"orders",{amount,currency:"INR",receipt:id,notes:{booking:id}});
      check(/^order_[A-Za-z0-9]+$/.test(order.id||"")&&order.amount===amount&&order.currency==="INR","Unexpected Razorpay order",502);
      run("UPDATE consultation_payments SET order_id=? WHERE booking=?",order.id,id);
      return {id,key:credentials.keyId,orderId:order.id,amount};
    }catch(e){
      // No checkout details have been released, so no customer can pay this order.
      db.exec("BEGIN IMMEDIATE");try{run("DELETE FROM consultation_payments WHERE booking=? AND order_id IS NULL",id);run("DELETE FROM bookings WHERE id=? AND NOT EXISTS(SELECT 1 FROM consultation_payments WHERE booking=?)",id,id);db.exec("COMMIT");}catch(x){db.exec("ROLLBACK");throw x;}throw e;
    }
  }
  if(route==="/discardTestHold"){
    check(owner,"Access denied",403);
    const id=str(b.id,64,1), attempt=one("SELECT * FROM consultation_payments WHERE booking=?",id);
    check(["test","live"].includes(attempt?.mode)&&!attempt.payment_id&&one("SELECT status FROM bookings WHERE id=?",id)?.status==="Payment pending","No open test hold",409);
    if(attempt.order_id){
      const result=await pay.gateway(credentials,"orders/"+attempt.order_id+"/payments");
      check(!result.items?.some(x=>x.status==='captured'||x.status==='authorized'),"Payment may have succeeded. Check payment first.",409);
    }else check(Date.now()-attempt.created>60000,"Order creation in progress. Retry after a minute.",409);
    check(run("UPDATE bookings SET status='Cancelled' WHERE id=? AND status='Payment pending' AND NOT EXISTS(SELECT 1 FROM consultation_payments WHERE booking=? AND payment_id IS NOT NULL)",id,id).changes,"Status changed. Refresh.",409);
    return {ok:true};
  }
  if(route==="/paymentVerify"||route==="/paymentResume"){
    const booking=one("SELECT * FROM bookings WHERE id=?",str(b.id,64,1));
    check(booking&&(owner||booking.uid===uid),"Access denied",403);
    const attempt=one("SELECT * FROM consultation_payments WHERE booking=?",booking.id);
    check(attempt?.order_id,"No payment order",409);
    if(attempt.payment_id)return {paid:true,id:booking.id};
    check(booking.status==="Payment pending","Test hold is closed",409);
    if(b.paymentId||b.signature){
      check(!owner&&/^pay_[A-Za-z0-9]+$/.test(b.paymentId||"")&&pay.signatureOK(credentials?.secret||"",attempt.order_id,b.paymentId,b.signature),"Payment signature invalid",400);
    }
    const result=await pay.gateway(credentials,"orders/"+attempt.order_id+"/payments");
    const captured=result.items?.find(x=>pay.verifiedPayment(x,attempt));
    if(captured){
      confirmPaid(booking.id,captured.id);return {paid:true,id:booking.id};
    }
    if(route==="/paymentResume"){
      check(!owner&&booking.status==="Payment pending"&&paymentSettings.enabled&&time(booking.slot)>Date.now(),"Payment unavailable; contact support",409);
      return {paid:false,id:booking.id,key:credentials.keyId,orderId:attempt.order_id,amount:attempt.amount};
    }
    return {paid:false,id:booking.id};
  }
  if(route==="/review"||route==="/testimonial"){
    const curated=route==="/testimonial";
    check(owner===curated,"Access denied",403);
    const path=str(b.path,350,1),rating=Number(b.rating),body=str(b.body,800,3);
    check(Number.isInteger(rating)&&rating>=1&&rating<=5,"Select 1–5 stars");
    check(get("catalog").some(x=>x.path===path)&&(owner||!c.hidden.includes(path)),"Product unavailable. Sync Shopify in admin.",404);
    if(curated){
      const author=str(b.author,60,1);
      if(b.id){
        check(run("UPDATE feedback SET author=?,rating=?,body=?,path=? WHERE id=? AND uid IS NULL",author,rating,body,path,str(b.id,64)).changes,"No testimonial",404);
      }else run("INSERT INTO feedback VALUES(?,?,NULL,?,?,?,'Approved',?)",rnd(),path,author,rating,body,Date.now());
    }else{
      const name=one("SELECT name FROM users WHERE id=?",uid).name.split(/\s+/)[0];
      run("INSERT INTO feedback VALUES(?,?,?,?,?,?,'Pending',?) ON CONFLICT(path,uid) DO UPDATE SET body=excluded.body,rating=excluded.rating,status='Pending',created=excluded.created,id=excluded.id",rnd(),path,uid,name,rating,body,Date.now());
    }
    return {ok:true};
  }
  if(route==="/moderate"){
    check(owner,"Access denied",403);
    const id=str(b.id,64,1);
    check(["Approved","Hidden","Delete"].includes(b.status));
    const result=b.status==="Delete"?run("DELETE FROM feedback WHERE id=?",id):run("UPDATE feedback SET status=? WHERE id=?",b.status,id);
    check(result.changes,"Review changed. Refresh.",409);
    return {ok:true};
  }
  if (route === "/message") {
    const item = one("SELECT * FROM bookings WHERE id=?", str(b.id, 64));
    check(item && (owner || item.uid === uid), "Access denied", 403);
    check(["Pending", "Confirmed"].includes(item.status), "Booking closed");
    run(
      "INSERT INTO messages(booking,author,body,created) VALUES(?,?,?,?)",
      item.id,
      owner ? "Team" : "Customer",
      str(b.text, 1000, 1),
      Date.now(),
    );
    if (owner) notifyBooking(item.id, "New message from Jeevaniti", "The team replied about your consultation with {name}.");
    return { ok: true };
  }
  if (route === "/status") {
    const item = one("SELECT * FROM bookings WHERE id=?", str(b.id, 64));
    check(
      item &&
        (owner ||
          (item.uid === uid &&
            b.status === "Cancelled" &&
            time(item.slot) > Date.now())),
      "Access denied",
      403,
    );
    check(
      {
        Pending: ["Confirmed", "Cancelled"],
        Confirmed: ["Completed", "Cancelled"],
      }[item.status]?.includes(b.status),
      "Status changed. Refresh.",
      409,
    );
    run("UPDATE bookings SET status=? WHERE id=?", b.status, item.id);
    if (owner) notifyBooking(item.id, "Booking " + b.status.toLowerCase(), "Your consultation with {name} on {when} is now " + b.status.toLowerCase() + ".");
    if (owner && (b.status === "Confirmed" || b.status === "Cancelled")) waBooking(item.id, b.status.toLowerCase());
    return { ok: true };
  }
  if (!owner) {
    if (route === "/mine")
      return {
        bookings: bookings(uid),
        user: one("SELECT name,phone FROM users WHERE id=?", uid),
      };
    if (route === "/reserve") check(false,"Update the app to use consultation payment checkout",409);
    check(false, "Access denied", 403);
  }
  if (route.startsWith("/shopOrders")) {
    check(["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(ip), "Open admin using http://127.0.0.1:4317 on this computer", 403);
    if (route === "/shopOrdersStatus") return shopOrders.status();
    if (route === "/shopOrdersConnect") return shopOrders.connect(b);
    if (route === "/shopOrdersList") return shopOrders.list(b.after ?? null);
    if (route === "/shopOrdersDisconnect") return shopOrders.disconnect();
    check(false, "Unknown action", 404);
  }
  if (route === "/refund") {
    const id = str(b.id, 64, 1), attempt = one("SELECT * FROM consultation_payments WHERE booking=?", id);
    check(attempt?.payment_id, "No captured payment for this booking", 409);
    check(!one("SELECT 1 FROM refunds WHERE booking=?", id), "Already refunded", 409);
    const r = await pay.gateway(credentials, "payments/" + attempt.payment_id + "/refund", { amount: attempt.amount, speed: "normal", notes: { booking: id } });
    check(/^rfnd_[A-Za-z0-9]+$/.test(r.id || ""), "Unexpected Razorpay refund", 502);
    run("INSERT INTO refunds VALUES(?,?,?,?,?)", id, r.id, r.amount, r.status || "pending", Date.now());
    run("UPDATE bookings SET status='Refunded' WHERE id=?", id);
    notifyBooking(id, "Refund started", "Your payment for the consultation with {name} is being refunded.");
    return { ok: true, refundId: r.id, status: r.status };
  }
  if (route === "/broadcast") {
    const title = str(b.title, 65, 2), text = str(b.body, 180, 2);
    return push.toAll(title, text, { screen: "home" });
  }
  if (route === "/clearClientErrors") { run("DELETE FROM client_errors"); return { ok: true }; }
  if (route === "/syncPeople") {
    const profiles = await feed.fetchProfiles();
    const fresh = studio.ready(get("config"));
    const counts = feed.merge(fresh, profiles);
    fresh.rev++; put("config", fresh);
    return { ok: true, ...counts };
  }
  if (route === "/dashboard")
    return {
      clientErrors: all("SELECT id,message,stack,version,platform,fatal,created FROM client_errors ORDER BY id DESC LIMIT 100"),
      pushDevices: push.count(),
      otpMode: otp.mode(),
      refunds: all("SELECT * FROM refunds ORDER BY created DESC"),
      feedback:all("SELECT id,path,author,rating,body,status,created,uid IS NULL AS curated FROM feedback ORDER BY (status='Pending') DESC,created DESC"),
      config: c,
      paymentSettings,
      shopPaymentSettings,
      testKeyId: credentials?.keyId || "",
      catalog: get("catalog"),
      synced: get("synced"),
      bookings: bookings(),
      users: all(
        "SELECT id,name,phone,created FROM users ORDER BY created DESC",
      ),
    };
  if (route === "/upload") return studio.upload(b, run);
  if (route === "/sync") {
    await refreshCatalog();
    return { ok: true };
  }
  check(b.rev === c.rev, "Another edit was saved. Refresh first.", 409);
  if (route === "/launcherIcon") {
    const url = b.icon || "";
    check(typeof url === "string" && (!url || /^\/media\/[a-f0-9]{64}$/.test(url)), "Upload a local PNG icon");
    if (url) {
      const row = one("SELECT mime,bytes FROM media WHERE id=?", url.slice(7));
      check(row && row.mime === "image/png" && require("./branding-icon.cjs").validIcon(Buffer.from(row.bytes)), "Choose a 1024 × 1024 PNG icon under 2 MB");
    }
    c.studio.brand.launcherIcon = url;
  } else if (route === "/studio") {
    studio.apply(c, b, get("catalog"));
  } else if (route === "/visibility") {
    check(get("catalog").some((x) => x.path === b.path));
    c.hidden = c.hidden.filter((x) => x !== b.path);
    if (b.hidden) c.hidden.push(b.path);
  } else if (route === "/expert") {
    const old = c.people.find((x) => x.path === b.path);
    check(!b.path || old);
    const photo = studio.image(b.photo || "");
    check(
      Number.isInteger(b.fee) && b.fee >= 0 && b.fee <= 100000,
      "Check fee",
    );
    check(
      Array.isArray(b.slots) &&
        b.slots.length <= 500 &&
        b.slots.every(
          (s) => slotOK(s) && (studio.daytime(s, c) || old?.slots.includes(s)),
        ),
      "Use daytime slots at :00 or :30 within the configured hours",
    );
    const p = {
      path: old?.path || "/pages/astrologer-" + rnd().slice(0, 12),
      name: str(b.name, 90, 2),
      facts: str(b.facts, 180),
      bio: str(b.bio, 3000),
      tags: [
        ...new Set(
          str(b.tags, 300)
            .split(",")
            .map((x) => x.trim())
            .filter(Boolean),
        ),
      ],
      photo,
      visible: !!b.visible,
      fee: b.fee,
      slots: [...new Set(b.slots)].sort(),
    };
    if (old) Object.assign(old, p);
    else c.people.unshift(p);
  } else if (route === "/banner") {
    c.banner = str(b.banner, 200);
    c.hi = str(b.hi, 200);
  } else if (route === "/reading") {
    check(
      /^(aries|taurus|gemini|cancer|leo|virgo|libra|scorpio|sagittarius|capricorn|aquarius|pisces)$/.test(
        b.sign,
      ) && slotOK(b.date + "T00:00"),
    );
    const k = b.date + "/" + b.sign;
    if (b.body.trim()) c.readings[k] = str(b.body, 3000);
    else delete c.readings[k];
    const today = new Date(Date.now() + 19800000).toISOString().slice(0, 10);
    for (const key in c.readings)
      if (key.slice(0, 10) < today) delete c.readings[key];
  } else check(false, "Unknown action", 404);
  c.rev++;
  put("config", c);
  return { ok: true };
}
const files = {
  "/editor.js": ["editor.js", "application/javascript"],
  "/labels.json": ["labels.json", "application/json"],
  "/wordmark.png": ["wordmark.png", "image/png"],
  "/admin": ["index.html", "text/html"],
  "/admin.js": ["admin.js", "application/javascript"],
  "/style.css": ["style.css", "text/css"],
  "/icon.png": ["icon.png", "image/png"],
};
// Daily backups: a consistent copy of the database in DATA_DIR/backups, the newest 7 kept.
function backupNow() {
  const folder = path.join(dir, "backups");
  fs.mkdirSync(folder, { recursive: true, mode: 0o700 });
  const file = path.join(folder, "jeevaniti-" + new Date().toISOString().slice(0, 10) + ".db");
  if (!fs.existsSync(file)) db.exec("VACUUM INTO '" + file.replace(/'/g, "''") + "'");
  const old = fs.readdirSync(folder).filter((f) => /^jeevaniti-\d{4}-\d\d-\d\d\.db$/.test(f)).sort().slice(0, -7);
  for (const f of old) fs.rmSync(path.join(folder, f), { force: true });
  return file;
}
// Reminder about one hour before a confirmed consultation.
async function sendReminders() {
  const soon = all("SELECT id,slot FROM bookings WHERE status='Confirmed' AND id NOT IN (SELECT booking FROM reminders)")
    .filter((b) => { const t = time(b.slot) - Date.now(); return t > 0 && t <= 65 * 60000; });
  for (const b of soon) {
    run("INSERT OR IGNORE INTO reminders VALUES(?,?)", b.id, Date.now());
    notifyBooking(b.id, "Consultation in about an hour", "Your consultation with {name} starts at {when}.");
    waBooking(b.id, "reminder");
  }
}
async function syncPeopleQuietly() {
  try {
    const profiles = await feed.fetchProfiles(), c = studio.ready(get("config"));
    feed.merge(c, profiles); c.rev++; put("config", c);
  } catch {}
}
function startTimers() {
  const every = (ms, fn) => { const t = setInterval(() => Promise.resolve().then(fn).catch(() => {}), ms); t.unref(); };
  every(5 * 60000, sendReminders);
  every(6 * 3600000, () => backupNow());
  if (process.env.ASTROLOGER_FEED_SYNC !== "0") { setTimeout(syncPeopleQuietly, 15000).unref(); every(6 * 3600000, syncPeopleQuietly); }
}
const server = http.createServer(async (req, res) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Cache-Control", "no-store");
  res.setHeader(
    "Content-Security-Policy",
    "default-src 'self'; img-src https: 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
  );
  function send(code, v) {
    res.writeHead(code, { "Content-Type": "application/json; charset=utf-8" });
    res.end(JSON.stringify(v));
  }
  try {
    const url = req.url.split("?")[0];
    if (req.method === "GET" && /^\/media\/[a-f0-9]{64}$/.test(url)) {
      const img = one("SELECT mime,bytes FROM media WHERE id=?", url.slice(7));
      check(img, "Missing image", 404);
      res.writeHead(200, {
        "Content-Type": img.mime,
        "Cache-Control": "public, max-age=86400",
      });
      return res.end(img.bytes);
    }
    if (req.method === "GET" && url === "/") { res.writeHead(200, {"Content-Type":"text/html; charset=utf-8"}); return res.end("<!doctype html><html lang=\"en\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><title>Jeevaniti Demo</title><link rel=\"stylesheet\" href=\"/style.css\"><script defer src=\"/demo.js\"></script></head><body><main><img src=\"/wordmark.png\" alt=\"Jeevaniti\" width=\"160\"><h1>Jeevaniti — testing dashboard</h1><p>Demo only. All records are fictional. Changes stay in this browser session; no real payments or customer records are accessed.</p><nav><button data-tab=\"bookings\">Bookings</button> <button data-tab=\"astrologers\">Astrologers</button> <button data-tab=\"products\">Products</button> <button data-tab=\"payments\">Payments</button></nav><section id=\"demo\" class=\"card\" aria-live=\"polite\"></section><p><a href=\"/admin\">Protected real admin dashboard</a></p></main></body></html>"); }
    if (req.method === "GET" && url === "/demo.js") { res.writeHead(200, {"Content-Type":"application/javascript; charset=utf-8"}); return res.end("\"use strict\";const rows={bookings:[[\"Demo customer\",\"Career consultation\",\"Pending\"],[\"Sample customer\",\"Kundli reading\",\"Confirmed\"]],astrologers:[[\"Demo astrologer\",\"Vedic astrology\",\"Available\"]],products:[[\"Sample gemstone\",\"₹499\",\"In stock\"]],payments:[[\"DEMO-001\",\"₹499\",\"Simulated paid\"]]};let tab=\"bookings\";function render(){const root=document.querySelector(\"#demo\");root.replaceChildren();const h=document.createElement(\"h2\");h.textContent=tab[0].toUpperCase()+tab.slice(1);root.append(h);for(const row of rows[tab]){const p=document.createElement(\"p\");p.textContent=row.join(\" · \");if(tab===\"bookings\"){for(const status of [\"Confirmed\",\"Cancelled\",\"Completed\"]){const b=document.createElement(\"button\");b.textContent=status;b.addEventListener(\"click\",()=>{row[2]=status;render()});p.append(\" \",b)}}if(tab===\"payments\"){const b=document.createElement(\"button\");b.textContent=\"Simulate refund\";b.addEventListener(\"click\",()=>{row[2]=\"Simulated refunded\";render()});p.append(\" \",b)}root.append(p)}}document.querySelectorAll(\"[data-tab]\").forEach(b=>b.addEventListener(\"click\",()=>{tab=b.dataset.tab;render()}));render();"); }
    if (req.method === "GET" && Object.hasOwn(files, url)) {
      const [name, mime] = files[url];
      res.writeHead(200, { "Content-Type": mime });
      return res.end(fs.readFileSync(path.join(__dirname, "public", name)));
    }
    if (url === "/health") return send(200, { ok: true });
    // Razorpay webhook (Dashboard > Webhooks: URL https://<server>/webhooks/razorpay, events payment.captured,
    // order.paid, refund.processed; secret = RAZORPAY_WEBHOOK_SECRET). Confirms bookings even if the app closes.
    if (req.method === "POST" && url === "/webhooks/razorpay") {
      let raw = "";
      req.setEncoding("utf8");
      for await (const piece of req) { raw += piece; check(raw.length < 200000, "Request too large", 413); }
      check(pay.webhookOK(process.env.RAZORPAY_WEBHOOK_SECRET, raw, req.headers["x-razorpay-signature"]), "Bad signature", 401);
      const event = JSON.parse(raw), p = event?.payload?.payment?.entity, rf = event?.payload?.refund?.entity;
      if ((event.event === "payment.captured" || event.event === "order.paid") && p?.order_id) {
        const attempt = one("SELECT * FROM consultation_payments WHERE order_id=?", p.order_id);
        if (attempt && pay.verifiedPayment(p, attempt)) { try { confirmPaid(attempt.booking, p.id); } catch {} }
      }
      if (event.event === "refund.processed" && rf?.id) run("UPDATE refunds SET status='processed' WHERE refund_id=?", rf.id);
      return send(200, { ok: true });
    }
    // Read-only booking overview for the Jeevaniti ops assistant (Drishti server), signed with AUTOMATION_SECRET.
    if (req.method === "POST" && url === "/ops/bookings") {
      const secret = process.env.AUTOMATION_SECRET;
      let raw = "";
      req.setEncoding("utf8");
      for await (const piece of req) { raw += piece; check(raw.length < 4000, "Request too large", 413); }
      const want = secret ? "sha256=" + crypto.createHmac("sha256", secret).update(raw).digest("hex") : "";
      const got = String(req.headers["x-jeevaniti-signature"] || "");
      check(secret && got.length === want.length && crypto.timingSafeEqual(Buffer.from(got), Buffer.from(want)), "Access denied", 401);
      const b = JSON.parse(raw || "{}");
      check(Math.abs(Date.now() - Number(b.ts || 0)) < 600000, "Access denied", 401);
      const rows = all("SELECT b.id,b.name expert,b.slot,b.fee,b.topic,b.status,b.created,u.name customer,u.phone FROM bookings b LEFT JOIN users u ON u.id=b.uid ORDER BY b.slot");
      const from = Date.now() - 7 * 86400000, to = Date.now() + 30 * 86400000;
      return send(200, { ok: true, bookings: rows.filter((r) => { const t = time(r.slot); return t >= from && t <= to; })
        .map((r) => ({ ...r, when: whenLabel(r.slot), phone: r.phone ? String(r.phone).replace(/^(.*)(\d{4})$/, (m, a, z) => a.replace(/\d/g, "•") + z) : "" })) });
    }
    // Owner-only download of the newest daily backup (Authorization: Bearer <owner session token>).
    if (req.method === "GET" && url === "/backup/latest") {
      const token = (req.headers.authorization || "").replace(/^Bearer /, "");
      check(one("SELECT uid FROM sessions WHERE digest=? AND expires>?", hash(token), Date.now())?.uid === "owner", "Sign in again", 401);
      const file = backupNow();
      res.writeHead(200, { "Content-Type": "application/octet-stream", "Content-Disposition": 'attachment; filename="' + path.basename(file) + '"' });
      return fs.createReadStream(file).pipe(res);
    }
    check(
      req.method === "POST" &&
        url.startsWith("/api/") &&
        req.headers["content-type"]?.startsWith("application/json"),
      "Request rejected",
      400,
    );
    if (req.headers.origin)
      check(
        new URL(req.headers.origin).host === req.headers.host,
        "Origin rejected",
        403,
      );
    let raw = "";
    req.setEncoding("utf8");
    for await (const piece of req) {
      raw += piece;
      check(
        raw.length < (url === "/api/upload" ? 2850100 : 40000),
        "Request too large",
        413,
      );
    }
    let body;
    try { body = JSON.parse(raw); } catch { check(false, "Invalid JSON", 400); }
    check(body && typeof body === "object" && !Array.isArray(body));
    send(
      200,
      await api(
        url.slice(4),
        body,
        (req.headers.authorization || "").replace(/^Bearer /, ""),
        req.socket.remoteAddress,
      ),
    );
  } catch (e) {
    send(e.status || 500, {
      error: e.status ? e.message : "Could not complete request",
    });
  }
});
if (require.main === module) {
  const port = Number(process.env.PORT || 4317);
  startTimers();
  server.listen(port, process.env.HOST || "127.0.0.1", () => {
    console.log("Admin panel: http://127.0.0.1:" + port + "/admin");
    if (!process.env.ADMIN_KEY)
      console.log("Private admin key (do not share): " + admin);
    let addresses = {};
    try {
      addresses = os.networkInterfaces();
    } catch {}
    if (process.env.HOST === "0.0.0.0" && !process.env.ADMIN_KEY)
      for (const a of Object.values(addresses).flat())
        if (a.family === "IPv4" && !a.internal)
          console.log("LAN test: http://" + a.address + ":" + port);
    if (process.env.OPEN_ADMIN === "1" && process.platform === "win32")
      require("child_process").spawn("cmd.exe", [
        "/c",
        "start",
        "",
        "http://127.0.0.1:" + port + "/admin",
      ]);
  });
}
module.exports = { server, db, backupNow, sendReminders };
