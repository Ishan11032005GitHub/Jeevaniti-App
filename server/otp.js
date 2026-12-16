// One-time passwords for registration, password reset and OTP sign-in.
// Provider: MSG91 (set MSG91_AUTH_KEY and MSG91_TEMPLATE_ID). For local testing only, OTP_DEV=1 returns the code
// in the API response instead of sending an SMS. With neither set, OTP is "not configured" and the old
// password-only flow keeps working, so existing test builds are not broken.
const crypto = require("node:crypto");
const TTL = 5 * 60000, RESEND = 30000, MAX_TRIES = 5, MAX_PER_HOUR = 5;
const err = (message, status = 400) => Object.assign(Error(message), { status });

function mode() {
  if (process.env.MSG91_AUTH_KEY && process.env.MSG91_TEMPLATE_ID) return "msg91";
  if (process.env.OTP_DEV === "1") return "dev";
  return "off";
}
const digest = (phone, purpose, code) =>
  crypto.createHmac("sha256", process.env.OTP_PEPPER || "jeevaniti-otp").update(phone + "|" + purpose + "|" + code).digest("hex");

function create(db) {
  db.exec(`CREATE TABLE IF NOT EXISTS otps(phone TEXT,purpose TEXT,digest TEXT,expires INTEGER,tries INTEGER,sent INTEGER,PRIMARY KEY(phone,purpose));
CREATE TABLE IF NOT EXISTS otp_log(phone TEXT,sent INTEGER);`);
  const one = (sql, ...a) => db.prepare(sql).get(...a), run = (sql, ...a) => db.prepare(sql).run(...a);

  async function deliver(phone, code) {
    const m = mode();
    if (m === "dev") return { devCode: code };
    if (m !== "msg91") throw err("SMS verification is not configured on the server", 503);
    let r;
    try {
      r = await fetch("https://control.msg91.com/api/v5/flow", {
        method: "POST",
        headers: { authkey: process.env.MSG91_AUTH_KEY, "Content-Type": "application/json", accept: "application/json" },
        body: JSON.stringify({ template_id: process.env.MSG91_TEMPLATE_ID, short_url: "0", recipients: [{ mobiles: "91" + phone, otp: code }] }),
        signal: AbortSignal.timeout(10000),
      });
    } catch { throw err("Could not send SMS. Retry in a minute.", 502); }
    if (!r.ok) throw err("Could not send SMS. Retry in a minute.", 502);
    return {};
  }

  return {
    mode,
    enabled: () => mode() !== "off",
    async send(phone, purpose) {
      const now = Date.now();
      const prev = one("SELECT sent FROM otps WHERE phone=? AND purpose=?", phone, purpose);
      if (prev && now - prev.sent < RESEND) throw err("Wait 30 seconds before asking for another code", 429);
      run("DELETE FROM otp_log WHERE sent<?", now - 3600000);
      if (one("SELECT count(*) n FROM otp_log WHERE phone=?", phone).n >= MAX_PER_HOUR) throw err("Too many codes requested. Try again in an hour.", 429);
      const code = String(crypto.randomInt(0, 1000000)).padStart(6, "0");
      const out = await deliver(phone, code);
      run("INSERT OR REPLACE INTO otps VALUES(?,?,?,?,0,?)", phone, purpose, digest(phone, purpose, code), now + TTL, now);
      run("INSERT INTO otp_log VALUES(?,?)", phone, now);
      return { sent: true, ...out };
    },
    // Throws unless the code matches. A code works once.
    verify(phone, purpose, code) {
      const row = one("SELECT * FROM otps WHERE phone=? AND purpose=?", phone, purpose);
      if (!row || row.expires < Date.now()) throw err("Code expired. Ask for a new one.", 401);
      if (row.tries >= MAX_TRIES) throw err("Too many wrong codes. Ask for a new one.", 429);
      const ok = typeof code === "string" && /^\d{6}$/.test(code) &&
        crypto.timingSafeEqual(Buffer.from(digest(phone, purpose, code)), Buffer.from(row.digest));
      if (!ok) { run("UPDATE otps SET tries=tries+1 WHERE phone=? AND purpose=?", phone, purpose); throw err("Wrong code", 401); }
      run("DELETE FROM otps WHERE phone=? AND purpose=?", phone, purpose);
      return true;
    },
  };
}
module.exports = { create, mode };
