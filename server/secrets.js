// Encrypts payment credentials before they are written to SQLite (AES-256-GCM).
// Key: SECRETS_KEY (recommended, 32+ random characters, keep it in the host's secret manager) or, if unset,
// a key derived from ADMIN_KEY. Rotating the key means re-entering the payment keys in admin.
const crypto = require("node:crypto");
let cached;
function key(adminKey) {
  const source = process.env.SECRETS_KEY || adminKey;
  if (!cached || cached.source !== source)
    cached = { source, key: crypto.scryptSync(source, "jeevaniti-secrets-v1", 32) };
  return cached.key;
}
function seal(value, adminKey) {
  const iv = crypto.randomBytes(12), c = crypto.createCipheriv("aes-256-gcm", key(adminKey), iv);
  const data = Buffer.concat([c.update(JSON.stringify(value), "utf8"), c.final()]);
  return { sealed: "v1", iv: iv.toString("base64"), tag: c.getAuthTag().toString("base64"), data: data.toString("base64") };
}
// Accepts sealed objects and, for older databases, plain ones (re-sealed on the next save).
function open(stored, adminKey) {
  if (!stored) return null;
  if (stored.sealed !== "v1") return stored;
  const d = crypto.createDecipheriv("aes-256-gcm", key(adminKey), Buffer.from(stored.iv, "base64"));
  d.setAuthTag(Buffer.from(stored.tag, "base64"));
  try {
    return JSON.parse(Buffer.concat([d.update(Buffer.from(stored.data, "base64")), d.final()]).toString("utf8"));
  } catch {
    throw Object.assign(Error("Saved payment keys cannot be decrypted. Re-enter them in admin."), { status: 409 });
  }
}
module.exports = { seal, open };
