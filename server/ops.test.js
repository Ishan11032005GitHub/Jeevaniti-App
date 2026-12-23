const assert = require("node:assert/strict"), test = require("node:test"), os = require("node:os"), fs = require("node:fs"), crypto = require("node:crypto");
const temp = fs.mkdtempSync(os.tmpdir() + "/jn-ops-");
process.env.DATA_DIR = temp; process.env.ADMIN_KEY = "unit-test-" + crypto.randomUUID(); process.env.AUTOMATION_SECRET = "ops-secret";
const { server, db } = require("./server");
test("ops booking overview needs a fresh signature", async (t) => {
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  t.after(() => { server.close(); db.close(); fs.rmSync(temp, { recursive: true, force: true }); });
  const base = "http://127.0.0.1:" + server.address().port + "/ops/bookings";
  const body = JSON.stringify({ ts: Date.now() });
  const sig = "sha256=" + crypto.createHmac("sha256", "ops-secret").update(body).digest("hex");
  const ok = await fetch(base, { method: "POST", headers: { "X-Jeevaniti-Signature": sig }, body });
  assert.equal(ok.status, 200);
  assert.ok(Array.isArray((await ok.json()).bookings));
  const bad = await fetch(base, { method: "POST", headers: { "X-Jeevaniti-Signature": "sha256=00" }, body });
  assert.equal(bad.status, 401);
  const stale = JSON.stringify({ ts: Date.now() - 3600000 });
  const old = await fetch(base, { method: "POST", headers: { "X-Jeevaniti-Signature": "sha256=" + crypto.createHmac("sha256", "ops-secret").update(stale).digest("hex") }, body: stale });
  assert.equal(old.status, 401);
});
