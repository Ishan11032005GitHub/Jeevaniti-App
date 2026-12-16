// Push notifications through Expo's push service (the app registers an Expo push token after sign-in).
// Android needs the project's FCM credentials uploaded to EAS once; iOS needs an APNs key in EAS.
// If EXPO_ACCESS_TOKEN is set (Expo "enhanced push security"), it is sent with every request.
function create(db) {
  db.exec(`CREATE TABLE IF NOT EXISTS push_tokens(token TEXT PRIMARY KEY,uid TEXT,platform TEXT,updated INTEGER);
CREATE INDEX IF NOT EXISTS push_uid ON push_tokens(uid);
CREATE TABLE IF NOT EXISTS reminders(booking TEXT PRIMARY KEY,sent INTEGER);`);
  const all = (sql, ...a) => db.prepare(sql).all(...a), run = (sql, ...a) => db.prepare(sql).run(...a);
  const valid = (t) => typeof t === "string" && /^(Exponent|Expo)PushToken\[[A-Za-z0-9_-]{10,}\]$/.test(t);

  async function sendTo(tokens, title, body, data = {}) {
    tokens = [...new Set(tokens)].filter(valid);
    if (!tokens.length) return { sent: 0 };
    let sent = 0;
    for (let i = 0; i < tokens.length; i += 100) {
      const chunk = tokens.slice(i, i + 100);
      try {
        const r = await fetch("https://exp.host/--/api/v2/push/send", {
          method: "POST",
          headers: {
            "Content-Type": "application/json", accept: "application/json",
            ...(process.env.EXPO_ACCESS_TOKEN ? { Authorization: "Bearer " + process.env.EXPO_ACCESS_TOKEN } : {}),
          },
          body: JSON.stringify(chunk.map((to) => ({ to, title, body, data, sound: "default", channelId: "default" }))),
          signal: AbortSignal.timeout(10000),
        });
        const out = await r.json().catch(() => ({}));
        (out.data || []).forEach((ticket, j) => {
          if (ticket.status === "ok") sent++;
          else if (ticket.details?.error === "DeviceNotRegistered") run("DELETE FROM push_tokens WHERE token=?", chunk[j]);
        });
      } catch {}
    }
    return { sent };
  }
  return {
    valid,
    register(uid, token, platform) {
      run("INSERT OR REPLACE INTO push_tokens VALUES(?,?,?,?)", token, uid, String(platform || "").slice(0, 10), Date.now());
    },
    forget(uid) { run("DELETE FROM push_tokens WHERE uid=?", uid); },
    count: () => db.prepare("SELECT count(*) n FROM push_tokens").get().n,
    toUser: (uid, title, body, data) => sendTo(all("SELECT token FROM push_tokens WHERE uid=?", uid).map((r) => r.token), title, body, data),
    toAll: (title, body, data) => sendTo(all("SELECT token FROM push_tokens").map((r) => r.token), title, body, data),
    sendTo,
  };
}
module.exports = { create };
