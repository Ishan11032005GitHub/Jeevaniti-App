// V7.12: OTP sign-up / sign-in / reset, account deletion, push tokens, crash reports, encrypted payment keys,
// Razorpay webhook, refunds and the live astrologer feed merge.
const assert = require("node:assert/strict"), test = require("node:test"), os = require("node:os"), fs = require("node:fs"), crypto = require("node:crypto");
const temp = fs.mkdtempSync(os.tmpdir() + "/jn712-");
process.env.DATA_DIR = temp;
process.env.ADMIN_KEY = "unit-test-" + crypto.randomUUID();
process.env.OTP_DEV = "1";
process.env.RAZORPAY_WEBHOOK_SECRET = "whsec_test_123";
const { server, db, backupNow, sendReminders } = require("./server");
const pay = require("./payments"), feed = require("./people-feed");
const orders = new Map(); let seq = 0; const refunds = [];
const original = pay.gateway;
pay.gateway = async (cred, route, body) => {
  if (route === "payments?count=1") return { items: [] };
  if (route === "orders") { const id = "order_T" + (++seq); orders.set(id, { id, ...body, items: [] }); return { id, amount: body.amount, currency: body.currency }; }
  if (/^payments\/pay_[A-Za-z0-9]+\/refund$/.test(route)) { refunds.push(route); return { id: "rfnd_T1", amount: body.amount, status: "pending" }; }
  return { items: orders.get(route.split("/")[1])?.items || [] };
};

test("V7.12 server features", async (t) => {
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  t.after(() => { server.close(); db.close(); pay.gateway = original; fs.rmSync(temp, { recursive: true, force: true }); });
  const base = () => "http://127.0.0.1:" + server.address().port;
  const post = async (route, b = {}, token = "", expected = 200) => {
    const res = await fetch(base() + "/api/" + route, { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + token }, body: JSON.stringify(b) });
    const out = await res.json();
    assert.equal(res.status, expected, route + " " + JSON.stringify(out).slice(0, 200));
    return out;
  };

  // app config advertises OTP
  assert.equal((await post("app")).auth.otp, true);

  // registration needs a valid OTP
  await post("auth", { register: true, name: "Asha", phone: "9876500001", password: "secret-123" }, "", 401);
  const sent = await post("otpSend", { phone: "9876500001", purpose: "register" });
  assert.match(sent.devCode, /^\d{6}$/);
  await post("otpSend", { phone: "9876500001", purpose: "register" }, "", 429); // resend cooldown
  await post("auth", { register: true, name: "Asha", phone: "9876500001", password: "secret-123", otp: "000000" === sent.devCode ? "111111" : "000000" }, "", 401);
  const reg = await post("auth", { register: true, name: "Asha", phone: "9876500001", password: "secret-123", otp: sent.devCode });
  assert.ok(reg.token);
  await post("auth", { register: true, name: "Asha", phone: "9876500001", password: "secret-123", otp: sent.devCode }, "", 409);

  // unknown numbers get a silent "sent" (no enumeration) and no code
  assert.deepEqual(await post("otpSend", { phone: "9876500099", purpose: "login" }), { sent: true });

  // OTP sign-in
  const login = await post("otpSend", { phone: "9876500001", purpose: "login" });
  const viaOtp = await post("otpLogin", { phone: "9876500001", otp: login.devCode });
  assert.equal(viaOtp.name, "Asha");
  await post("otpLogin", { phone: "9876500001", otp: login.devCode }, "", 401); // single use

  // password reset signs out old sessions
  const reset = await post("otpSend", { phone: "9876500001", purpose: "reset" });
  const fresh = await post("resetPassword", { phone: "9876500001", otp: reset.devCode, password: "new-secret-456" });
  await post("mine", {}, reg.token, 401);
  await post("auth", { phone: "9876500001", password: "secret-123" }, "", 401);
  const pw = await post("auth", { phone: "9876500001", password: "new-secret-456" });

  // push token + crash report
  await post("pushToken", { token: "bad" }, pw.token, 400);
  await post("pushToken", { token: "ExponentPushToken[abcdefghijklmnop]", platform: "android" }, pw.token);
  await post("clientError", { message: "TypeError: x is undefined", stack: "at App", version: "1.6.0", platform: "android", fatal: true });

  const owner = (await post("owner", { key: process.env.ADMIN_KEY })).token;
  let dash = await post("dashboard", {}, owner);
  assert.equal(dash.clientErrors[0].message, "TypeError: x is undefined");
  assert.equal(dash.pushDevices, 1);
  assert.equal(dash.otpMode, "dev");

  // payment keys are stored encrypted
  const c0 = dash.config;
  await post("paymentSettings", { provider: "razorpay", enabled: true, keyId: "rzp_test_dummy123", secret: "dummysecret123", rev: c0.rev }, owner);
  const stored = JSON.parse(db.prepare("SELECT v FROM records WHERE k='razorpay_test_credentials'").get().v);
  assert.equal(stored.sealed, "v1");
  assert.ok(!JSON.stringify(stored).includes("dummysecret123"));

  // book + pay, confirmed through the webhook
  dash = await post("dashboard", {}, owner);
  const person = dash.config.people[0];
  const d = new Date(Date.now() + 2 * 86400000 + 19800000).toISOString().slice(0, 10);
  const slot = d + "T11:00";
  await post("expert", { ...person, tags: person.tags.join(","), fee: 500, slots: [slot], visible: true, rev: dash.config.rev }, owner);
  const order = await post("paymentStart", { path: person.path, slot, fee: 500, topic: "Career", mode: "Video call" }, pw.token);
  const payment = { id: "pay_W1", order_id: order.orderId, amount: 50000, currency: "INR", status: "captured" };
  const raw = JSON.stringify({ event: "payment.captured", payload: { payment: { entity: payment } } });
  const sig = (s) => crypto.createHmac("sha256", s).update(raw).digest("hex");
  let r = await fetch(base() + "/webhooks/razorpay", { method: "POST", headers: { "Content-Type": "application/json", "x-razorpay-signature": sig("wrong") }, body: raw });
  assert.equal(r.status, 401);
  r = await fetch(base() + "/webhooks/razorpay", { method: "POST", headers: { "Content-Type": "application/json", "x-razorpay-signature": sig(process.env.RAZORPAY_WEBHOOK_SECRET) }, body: raw });
  assert.equal(r.status, 200);
  let mine = await post("mine", {}, pw.token);
  assert.equal(mine.bookings[0].status, "Confirmed");

  // refund
  const refund = await post("refund", { id: order.id }, owner);
  assert.equal(refund.refundId, "rfnd_T1");
  await post("refund", { id: order.id }, owner, 409);
  mine = await post("mine", {}, pw.token);
  assert.equal(mine.bookings[0].status, "Refunded");

  // reminders + backup do not throw
  await sendReminders();
  assert.ok(fs.existsSync(backupNow()));
  const dl = await fetch(base() + "/backup/latest", { headers: { Authorization: "Bearer " + owner } });
  assert.equal(dl.status, 200);
  assert.ok((await dl.arrayBuffer()).byteLength > 1000);
  assert.equal((await fetch(base() + "/backup/latest", { headers: { Authorization: "Bearer " + pw.token } })).status, 401);

  // account deletion needs the password; paid booking is kept but anonymised
  await post("deleteAccount", { password: "wrong-one" }, pw.token, 401);
  assert.deepEqual(await post("deleteAccount", { password: "new-secret-456" }, pw.token), { deleted: true });
  await post("mine", {}, pw.token, 401);
  assert.equal(db.prepare("SELECT count(*) n FROM users WHERE phone='9876500001'").get().n, 0);
  assert.equal(db.prepare("SELECT uid FROM bookings WHERE id=?").get(order.id).uid, "deleted");
  assert.equal(db.prepare("SELECT count(*) n FROM push_tokens").get().n, 0);
});

test("astrologer feed maps and merges without touching fees or slots", () => {
  const c = { people: [{ path: "/pages/astrologer-manish-mishra", name: "Manish Mishra", bio: "", facts: "", tags: [], photo: null, visible: true, fee: 700, slots: ["2030-01-01T10:00"] }] };
  const profiles = [
    { slug: "manish-mishra", name: "Manish Mishra", shortIntro: "Vedic astrologer", yearsExperience: 14, languages: ["Hindi", "English"], specialities: ["Vedic Astrology"], portraitUrl: "/apps/jeevan-niti/astrologer-portrait/manish-mishra/abc-123", pricePaise: 49900 },
    { slug: "acharya-dhanush", name: "Acharya Dhanush Mishra", shortIntro: "Vastu and numerology", yearsExperience: 12, pricePaise: 59900 },
    { slug: "bad slug!", name: "x" },
  ].map(feed.toProfile).filter(Boolean);
  assert.equal(profiles.length, 2);
  assert.deepEqual(feed.merge(c, profiles), { updated: 1, added: 1 });
  assert.equal(c.people[0].fee, 700);
  assert.deepEqual(c.people[0].slots, ["2030-01-01T10:00"]);
  assert.equal(c.people[0].photo, "https://jeevaniti.com/apps/jeevan-niti/astrologer-portrait/manish-mishra/abc-123");
  assert.equal(c.people[0].facts, "14 years of experience · Speaks Hindi, English");
  assert.equal(c.people[1].fee, 599);
});
