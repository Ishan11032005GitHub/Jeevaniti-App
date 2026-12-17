const $ = (id) => document.getElementById(id),
  app = $("app"),
  modal = $("dialog");
const tabs = [
    "Overview",
    "Bookings",
    "Astrologers",
    "Products",
    "Customers",
    "Content",
    "Pages",
    "Checkout & hours",
    "App text",
    "Offers",
    "Reviews",
    "Payments",
    "Branding",
    "Product Orders",
  ],
  signs =
    "Aries Taurus Gemini Cancer Leo Virgo Libra Scorpio Sagittarius Capricorn Aquarius Pisces".split(
      " ",
    );
// Remembered admin key: stored on this browser only. Open /#key=YOUR_KEY once to sign in a new device.
(() => { const m = location.hash.match(/key=([^&]+)/); if (m) { try { localStorage.setItem("ownerKey", decodeURIComponent(m[1])); } catch {} history.replaceState(null, "", location.pathname + location.search); } })();
let autoTried = false;
async function autoSignIn() {
  let key = null; try { key = localStorage.getItem("ownerKey"); } catch {}
  if (!key || autoTried) return;
  autoTried = true;
  try {
    token = (await api("owner", { key })).token;
    sessionStorage.setItem("owner", token);
    autoTried = false; page = 0;
    await refresh();
  } catch { try { localStorage.removeItem("ownerKey"); } catch {} }
}
let token = sessionStorage.getItem("owner"),
  data,
  c,
  page = 0,
  query = "",
  filter = "",
  timer;
const esc = (v) =>
  String(v ?? "").replace(
    /[&<>"']/g,
    (k) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        k
      ],
  );
const today = () => new Date(Date.now() + 19800000).toISOString().slice(0, 10);
const pill = (x) => `<span class="pill ${esc(x)}">${esc(x)}</span>`;
const btn = (label, action, i = "", cls = "lite") =>
  `<button type="button" class="${cls}" data-do="${action}" data-i="${i}">${label}</button>`;
const input = (label, name, value = "", type = "text", attr = "") =>
  `<label>${label}<input type="${type}" name="${name}" value="${esc(value)}" ${attr}></label>`;
const area = (label, name, v = "", n = 3000) =>
  `<label>${label}<textarea name="${name}" maxlength="${n}">${esc(v)}</textarea></label>`;
const photo = (p) =>
  p.photo
    ? `<img loading="lazy" alt="" referrerpolicy="no-referrer" src="${esc(p.photo)}">`
    : `<span class="avatar">${esc(p.name[0])}</span>`;
const text = (a, b) =>
  `<div class="fill"><b>${esc(a)}</b><br><small>${esc(b)}</small></div>`;
const empty = (label) => `<p class="empty">${label}</p>`;
function notify(s) {
  clearTimeout(timer);
  $("toast").hidden = false;
  $("toast").textContent = s;
  timer = setTimeout(() => ($("toast").hidden = true), 4500);
}
function login() {
  modal.close();
  sessionStorage.removeItem("owner");
  token = null;
  data = c = null;
  orderState = null;
  orderSourceFilter = "all";
  app.innerHTML = `<form class="login" id="login"><img src="/wordmark.png" alt="जीवननीति"><h1>Jeevaniti Admin</h1><p class="muted">Enter your admin key once. This browser will remember it.</p>${input("Admin key", "key", "", "password", 'required autocomplete="current-password"')}<button>Sign in →</button></form>`;
  autoSignIn();
}
async function api(route, body = {}) {
  const r = await fetch("/api/" + route, {
    method: "POST",
    headers: {
      Authorization: "Bearer " + (token || ""),
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
  const v = await r.json();
  if (r.status === 401) login();
  if (!r.ok) throw Error(v.error);
  return v;
}
async function refresh() {
  data = await api("dashboard");
  c = data.config;
  render();
}
function booking(b, i) {
  return `<div class="line">${text(b.customer, b.name + " · " + b.slot.replace("T", " ") + " IST" + (b.payment ? " · Test payment: " + (b.payment.payment_id ? "Verified" : "Pending") + " · ₹" + b.payment.amount/100 : " · No verified payment"))}${pill(b.status)}${btn("Review" + (b.messages.length ? " · " + b.messages.length : ""), "review", i)}</div>`;
}
function render() {
  const visible = data.catalog.filter((p) => !c.hidden.includes(p.path)).length;
  app.innerHTML = `<header><div class="brand"><img src="${esc(c.studio.brand.logo || '/wordmark.png')}" alt="जीवननीति"> <small> / Admin</small></div><div class="row">${btn("Refresh", "refresh", "", "ghost")}${btn("Sign out", "logout", "", "ghost")}</div></header><nav>${tabs.map((x, i) => btn(x, "tab", i, page === i ? "active" : "")).join("")}</nav><main><div class="row spread"><h1>${tabs[page]}</h1><span class="date">${today()} · IST</span></div><section id="body"></section></main>`;
  const body = $("body");
  if (page === 13) return renderShopOrders(body);
  if (page >= 6) return renderEditor(page, body);
  if (page === 0) {
    const stats = [
      [
        "Pending requests",
        data.bookings.filter((b) => b.status === "Pending").length,
        1,
      ],
      ["Visible astrologers", c.people.filter((p) => p.visible).length, 2],
      ["Visible products", visible, 3],
      ["Registered users", data.users.length, 4],
    ];
    body.innerHTML = `<div class="stats">${stats.map(([name, count, i]) => `<div class="card"><small>${name}</small><b>${count}</b>${btn("View →", "tab", i, "lite mini")}</div>`).join("")}</div>
 <div class="split"><div class="card"><div class="row spread"><h2>Latest bookings</h2>${btn("See all", "tab", 1)}</div>${data.bookings.slice(0, 5).map(booking).join("") || empty("New consultation requests will appear here.")}</div>
 <div class="hero"><small>APP HOME</small><h2>${esc(c.banner || "Your announcement")}</h2><p>${esc(c.hi || "Add an update for your customers.")}</p>${btn("Edit content", "tab", 5)}</div></div>
 <div class="card"><div class="row spread"><h2>Consultation availability</h2>${btn("Manage slots", "tab", 2)}</div><p class="muted">${c.people.filter((p) => p.visible && p.slots.some((s) => Date.parse(s + ":00+05:30") > Date.now() && !data.bookings.some((b) => b.expert === p.path && b.slot === s && b.status !== "Cancelled"))).length} astrologers have open slots. Add times under Astrologers to enable requests.</p></div>
 <div class="split"><div class="card"><div class="row spread"><h2>App crash reports</h2>${(data.clientErrors||[]).length ? btn("Clear", "clearClientErrors", "", "lite mini") : ""}</div>${(data.clientErrors||[]).slice(0, 8).map((x) => `<details class="msg"><summary>${x.fatal ? "<b>Crash</b> · " : ""}${esc(x.message)} <small>· ${esc(x.platform)} ${esc(x.version)} · ${new Date(x.created).toLocaleString()}</small></summary><pre style="white-space:pre-wrap;font-size:11px">${esc(x.stack || "")}</pre></details>`).join("") || empty("No crashes reported by the app.")}<p class="muted">Sign-in codes: ${esc({ msg91: "SMS via MSG91", dev: "TEST MODE (codes shown in the app)", off: "not configured (password only)" }[data.otpMode] || data.otpMode)}. ${btn("Download backup", "backup", "", "lite mini")}</p></div>
 <form class="card" id="broadcast"><h2>Send a notification</h2><p class="muted">Goes to all ${data.pushDevices || 0} phones with notifications on.</p>${input("Title", "title", "", "text", 'required maxlength="65"')}${area("Message", "body", "", 180)}<button>Send to all</button></form></div>`;
    return;
  }
  if (page === 5) {
    body.innerHTML = `<div class="split"><form class="card" id="banner"><h2>Home announcement</h2>${area("English", "banner", c.banner, 200)}${area("हिन्दी", "hi", c.hi, 200)}<button>Save announcement</button></form><form id="reading" class="card"><h2>Daily horoscope</h2>${input("Date · India", "date", today(), "date", 'required min="' + today() + '"')}<label>Moon sign<select name="sign">${signs.map((x) => `<option value="${x.toLowerCase()}">${x}</option>`).join("")}</select></label>${area("Reading · clear to remove", "body")}<button>Save reading</button></form></div>`;
    fillReading();
    return;
  }
  body.innerHTML = `${page === 3 ? `<p>Visibility applies to the app catalog only. Manage pricing, stock and orders in Shopify.</p><small>${data.synced ? "Last sync " + new Date(data.synced).toLocaleString() : "Initial catalog snapshot · Sync to retrieve current products"}</small>` : ""}
 <div class="tools"><input id="search" placeholder="Search ${tabs[page].toLowerCase()}" value="${esc(query)}">${page === 1 ? `<select id="filter"><option value="">All statuses</option>${["Payment pending", "Pending", "Confirmed", "Completed", "Cancelled", "Refunded"].map((x) => `<option ${x === filter ? "selected" : ""}>${x}</option>`).join("")}</select>` : ""}${page === 2 ? btn("+ Add astrologer", "edit", -1, "") + btn("Sync from website", "syncPeople", "", "lite") : page === 3 ? btn("Sync Shopify", "sync", "", "") + '<a class="lite" target="_blank" rel="noopener" href="https://admin.shopify.com/">Shopify admin ↗</a>' : ""}</div><div id="list" class="card"></div>`;
  rows();
}
function fillReading() {
  const f = $("reading").elements;
  f.body.value = c.readings[f.date.value + "/" + f.sign.value] || "";
}
function rows() {
  const records = [null, data.bookings, c.people, data.catalog, data.users][
    page
  ];
  $("list").innerHTML =
    records
      .map((x, i) => {
        if (!JSON.stringify(x).toLowerCase().includes(query.toLowerCase()))
          return "";
        if (page === 1)
          return !filter || x.status === filter ? booking(x, i) : "";
        if (page === 4)
          return `<div class="line">${text(x.name, x.phone + " · Self-reported")}<small>${data.bookings.filter((b) => b.uid === x.id).length} bookings</small>${btn("History", "history", i)}</div>`;
        let astro = page === 2,
          visible = astro ? x.visible : !c.hidden.includes(x.path);
        return `<div class="line">${photo(x)}${text(x.name, astro ? x.tags.join(" · ") + " | " + (x.fee ? "₹" + x.fee : "Fee on request") + " | " + x.slots.length + " slots" : x.variants.length + " variant(s) · ₹" + Math.min(...x.variants.map((v) => v.price)))}${pill(visible ? "Visible" : "Hidden")}${btn(visible ? "Hide" : "Show", "toggle", i)}${astro ? btn("Edit", "edit", i, "") : btn("Edit display", "item", i, "")}</div>`;
      })
      .join("") || empty("No matching records.");
}
function dialog(title, html) {
  modal.innerHTML = `<div class="row spread"><h2>${title}</h2>${btn("Close", "close")}</div>${html}<p class="warn" id="warn"></p>`;
  modal.showModal();
}
function edit(i) {
  const p = c.people[i] || { slots: [], tags: [], fee: 0 };
  dialog(
    "Astrologer details",
    `<form id="expert" data-i="${i}">${input("Full name", "name", p.name, "text", 'required maxlength="90"')}${input("Experience and languages", "facts", p.facts)}${input("Specialities · comma separated", "tags", p.tags.join(", "))}${area("Biography", "bio", p.bio)}${picture("Portrait", "photo", p.photo)}${input("Fee in ₹ · 0 means on request", "fee", p.fee, "number", 'min="0" required')}<label><input type="checkbox" name="visible" ${p.visible ? "checked" : ""}> Show in app</label>
 <h3>Consultation slots · IST</h3>${bulkControls()}<div class="tools"><input id="slot" type="datetime-local">${btn("Add time", "slot")}</div>${area("One per line · remove a line to withdraw an unbooked time", "slots", p.slots.join("\n"), 9000)}<small>Changing slots keeps existing bookings. Confirm or cancel those in Bookings.</small><br><button>Save astrologer</button></form>`,
  );
}
function review(i) {
  const b = data.bookings[i],
    actions =
      {
        Pending: ["Confirmed", "Cancelled"],
        Confirmed: ["Completed", "Cancelled"],
      }[b.status] || [];
  dialog(
    "Consultation · " + esc(b.id),
    `<p>${pill(b.status)}</p>${b.payment?`<p class="msg">Razorpay · ${b.payment.mode==="live"?"LIVE":"Test mode"} · ₹${b.payment.amount/100}<br>Order: ${esc(b.payment.order_id||"Creating")}<br>Payment: ${esc(b.payment.payment_id||"Not verified")}<br>Mode: ${esc(b.payment.method||"")}</p>${b.status==="Payment pending"&&b.payment.order_id?btn("Check payment","verifyPayment",i):""}${b.status==="Payment pending"?btn("Discard unpaid test hold","discardTestHold",i):""}${b.payment.payment_id&&b.status!=="Refunded"&&!(data.refunds||[]).some(r=>r.booking===b.id)?btn("Refund full amount","refund",i,"lite"):""}${(data.refunds||[]).filter(r=>r.booking===b.id).map(r=>`<p class="msg">Refund ${esc(r.refund_id)} · ₹${r.amount/100} · ${esc(r.status)}</p>`).join("")}`:"<p>No verified payment.</p>"}${text(b.customer, b.phone + " · Unverified number")}<br>${text(b.name, b.slot.replace("T", " ") + " IST · " + (b.fee ? "₹" + b.fee : "Fee on request"))}<p class="msg">${esc(b.topic)}</p><div class="tools">${actions.map((x) => btn({ Confirmed: "Confirm", Cancelled: "Cancel booking", Completed: "Mark completed" }[x], "status", x, x === "Cancelled" ? "lite" : "")).join("")}</div><h3>Conversation</h3>${b.messages.map((m) => `<p class="msg"><b>${esc(m.author)}</b><br>${esc(m.body)}</p>`).join("")}${actions.length ? `<form id="message">${area("Reply to customer", "text", "", 1000)}<button>Send reply</button></form>` : ""}`,
  );
  modal.dataset.id = b.id;
}
async function save(action, body) {
  await api(action, { ...body, rev: c.rev });
  modal.close();
  await refresh();
  notify("Saved");
  if (action === "message")
    review(data.bookings.findIndex((b) => b.id === body.id));
}
async function handle(fn, el) {
  if (el) el.disabled = true;
  try {
    await fn();
  } catch (e) {
    if (modal.open) $("warn").textContent = e.message;
    else notify(e.message);
  } finally {
    if (el) el.disabled = false;
  }
}
document.addEventListener("click", (e) => {
  const el = e.target.closest("[data-do]");
  if (!el) return;
  const { do: a, i } = el.dataset;
  handle(async () => {
    if (a.startsWith("shopOrders")) return orderAction(a);
    if (await editorAction(a, i)) return;
    if (a === "close") return modal.close();
    if (a === "tab") {
      page = +i;
      query = filter = "";
      render();
      return;
    }
    if (a === "refresh") {if(page===13)return orderAction("shopOrdersRefresh");return refresh();}
    if (a === "clearClientErrors") {await api("clearClientErrors");await refresh();return notify("Crash reports cleared");}
    if (a === "syncPeople") {const r=await api("syncPeople");await refresh();return notify("Astrologers synced · "+r.updated+" updated, "+r.added+" added");}
    if (a === "refund" && confirm("Refund the full amount of this consultation through Razorpay? This cannot be undone.")) {const r=await api("refund",{id:data.bookings[+i].id});modal.close();await refresh();return notify("Refund "+r.refundId+" started");}
    if (a === "backup") {const r=await fetch("/backup/latest",{headers:{Authorization:"Bearer "+token}});if(!r.ok)throw Error("Backup failed");const url=URL.createObjectURL(await r.blob());const l=document.createElement("a");l.href=url;l.download="jeevaniti-backup.db";l.click();URL.revokeObjectURL(url);return notify("Backup downloaded");}
    if (a === "paymentCheck") {await api("paymentCheck");return notify("Razorpay test credentials verified");}
    if (a === "discardTestHold" && confirm("Discard this unpaid TEST hold? Close the checkout on the phone first. This is only for sandbox testing.")) {await api("discardTestHold",{id:data.bookings[+i].id});modal.close();await refresh();return notify("Test hold released");}
    if (a === "verifyPayment") {const r=await api("paymentVerify",{id:data.bookings[+i].id});modal.close();await refresh();return notify(r.paid?"Test payment verified":"Payment not captured yet");}
    if (a === "logout") {
      await api("shopOrdersDisconnect").catch(()=>{});
      await api("logout");
      try { localStorage.removeItem("ownerKey"); } catch {}
      return login();
    }
    if (a === "edit") return edit(+i);
    if (a === "review") return review(+i);
    if (a === "history") {
      page = 1;
      filter = "";
      query = data.users[i].id;
      return render();
    }
    if (a === "slot") {
      const f = $("expert").elements.slots;
      if ($("slot").value)
        f.value = [
          ...new Set([...f.value.split("\n"), $("slot").value].filter(Boolean)),
        ]
          .sort()
          .join("\n");
      return;
    }
    if (a === "sync") return save("sync", {});
    if (a === "status" && confirm("Set booking to " + i + "?"))
      return save("status", { id: modal.dataset.id, status: i });
    if (a === "toggle") {
      if (page === 2) {
        let p = c.people[i];
        return save("expert", {
          ...p,
          tags: p.tags.join(","),
          visible: !p.visible,
          photo: p.photo || "",
        });
      }
      let p = data.catalog[i];
      return save("visibility", {
        path: p.path,
        hidden: !c.hidden.includes(p.path),
      });
    }
  }, el);
});
document.addEventListener("submit", (e) => {
  e.preventDefault();
  const f = e.target,
    b = Object.fromEntries(new FormData(f));
  handle(async () => {
    if (f.id === "shopOrdersConnect") {
      const v=await api("shopOrdersConnect",b);f.reset();orderState={...v,history:[null],cursor:null};render();return notify("Shopify order access verified");
    }
    if (f.getAttribute("id") === "login") {
      token = (await api("owner", b)).token;
      sessionStorage.setItem("owner", token);
      try { localStorage.setItem("ownerKey", b.key); } catch {}
      page = 0;
      return refresh();
    }
    if (f.getAttribute("id") === "studio") {
      for (const k of ["enabled", "buy", "featured"]) b[k] = !!b[k];
    }
    if (f.id === "paymentSettings") b.enabled = !!b.enabled;
    if (f.id === "broadcast") {if(!confirm("Send this notification to every phone?"))return;const r=await api("broadcast",b);f.reset();return notify("Sent to "+r.sent+" phones");}
    if (f.getAttribute("id") === "expert") {
      b.path = c.people[f.dataset.i]?.path;
      b.visible = !!b.visible;
      b.fee = Number(b.fee);
      b.slots = b.slots.split(/\s+/).filter(Boolean);
    }
    if (f.getAttribute("id") === "message") b.id = modal.dataset.id;
    await save(f.getAttribute("id"), b);
  }, e.submitter);
});
document.addEventListener("input", (e) => {
  if (e.target.id === "search") {
    query = e.target.value;
    rows();
  }
});
document.addEventListener("change", (e) => {
  if(e.target.id === "orderSourceFilter"){orderSourceFilter=e.target.value;render();return;}
  if (e.target.id === "filter") {
    filter = e.target.value;
    rows();
  }
  if (e.target.form?.id === "reading" && e.target.name !== "body")
    fillReading();
});
let orderState=null, orderSourceFilter='all';
const orderSourceLabels={app:'App',web_untagged:'Website / untagged',other:'Other channel',unknown:'Unknown'};
function renderShopOrders(body){
  if(!orderState){body.innerHTML='<div class="card">'+btn("Load Shopify orders","shopOrdersRefresh","","")+'<p>Connect your Shopify store to view product orders.</p></div>';return;}
  const s=orderState;
  const info='<p class="muted">Read-only Shopify orders. App source is identified by the mobile checkout marker. Website / untagged may include older app orders or checkouts where the marker was lost. Other and unknown sources are not guessed. Recent 60 days by default. No customer addresses or phone numbers are imported.</p>';
  if(!s.configured){body.innerHTML=`<div class="split"><form class="card" id="shopOrdersConnect"><h2>Connect Shopify</h2>${info}${input("Store domain (myshopify.com)","shop","","text",'required placeholder="your-store.myshopify.com"')}${input("Client ID","clientId","","text",'autocomplete="off"')}${input("Client Secret","clientSecret","","password",'autocomplete="new-password"')}<p class="muted">Or use an existing legacy Admin API token instead of the two fields above.</p>${input("Admin API access token (optional)","token","","password",'autocomplete="new-password"')}<button>Connect & load orders</button><small>Credentials are held only in this server's memory until restart/disconnect. Use localhost and a development/test store for now.</small></form><div class="card"><h2>Setup</h2><p>Install a Shopify app in your own organization's store with read_orders access. Use its Client ID and Client Secret. Existing compatible Admin API tokens are also supported.</p><a href="https://dev.shopify.com/dashboard" target="_blank" rel="noopener">Shopify Dev Dashboard ↗</a></div></div>`;return;}
  const visible=s.rows.filter(o=>orderSourceFilter==='all'||o.source===orderSourceFilter);
  const sourceOptions=[['all','All sources'],...Object.entries(orderSourceLabels)].map(([v,label])=>`<option value="${esc(v)}" ${v===orderSourceFilter?'selected':''}>${esc(label)}</option>`).join('');
  body.innerHTML=`<div class="card"><div class="row spread"><h2>${esc(s.shop)}</h2>${btn("Refresh orders","shopOrdersRefresh","","")}${btn("Disconnect","shopOrdersDisconnect")}</div>${info}<label>Order source (current page)<select id="orderSourceFilter">${sourceOptions}</select></label><small>${visible.length} of ${s.rows.length} orders on this page</small></div><div class="card">${visible.map(o=>`<div class="line"><div class="fill"><b>${esc(o.name)}</b> ${pill(orderSourceLabels[o.source]||"Unknown")}<br><small>${esc(new Date(o.createdAt).toLocaleString("en-IN",{timeZone:"Asia/Kolkata"}))} IST</small><p>${o.items.map(x=>esc(x.name)+" × "+esc(x.quantity)).join("<br>")}${o.moreItems?"<br>More items in Shopify":""}</p></div><div><b>${esc(o.currency||"")} ${esc(o.amount??"—")}</b><br><small>Payment: ${esc(o.financial||"Unknown")}<br>Fulfillment: ${esc(o.fulfillment||"Unknown")}${o.cancelled?"<br>Cancelled":""}</small></div></div>`).join("")||empty("No matching orders on this page. Try another source or page.")}</div><div class="row">${s.history.length>1?btn("Previous","shopOrdersPrev"):""}${s.next?btn("Next page","shopOrdersNext"):""}</div>`;
}
async function orderAction(a){
  if(a==="shopOrdersDisconnect"){await api(a);orderState={configured:false};render();return;}
  if(a==="shopOrdersRefresh"){
    const st=await api("shopOrdersStatus");
    orderState=st.configured?{...st,...await api("shopOrdersList"),history:[null],cursor:null}:st;
  }else if(a==="shopOrdersNext"||a==="shopOrdersPrev"){
    const history=orderState.history.slice();
    if(a==="shopOrdersNext"&&orderState.next)history.push(orderState.next);else if(a==="shopOrdersPrev"&&history.length>1)history.pop();else return;
    const cursor=history.at(-1), v=await api("shopOrdersList",{after:cursor});orderState={...orderState,...v,history,cursor};
  }
  if(page===13)render();
}
if (token) handle(refresh);
else login();
