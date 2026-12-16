const sections = {
  welcome: "Language selection",
  home: "Home",
  experts: "Astrologer list",
  expert: "Astrologer profile",
  bookings: "Consultations & messages",
  numbers: "Numerology",
  kundali: "Kundali",
  horoscope: "Daily horoscope",
  shop: "Shop",
  detail: "Product details",
  bag: "Shopping bag",
  checkout: "Checkout introduction",
  profile: "My profile",
  support: "Support",
  privacy: "Privacy introduction",
};
let dictionary = [];
function picture(title, name, value = "") {
  return `<div class="pic"><label>${title}<input type="file" class="upload" accept="image/png,image/jpeg,image/webp"></label><small>Public image · JPG, PNG or WebP up to 2 MB. Upload or paste an HTTPS URL below.</small>
 <img alt="" ${value ? 'src="' + esc(value) + '"' : "hidden"}><input type="text" name="${name}" value="${esc(value)}" placeholder="https://…"><small class="result"></small></div>`;
}
document.addEventListener("change", async (e) => {
  if (!e.target.matches(".upload")) return;
  const file = e.target.files[0],
    wrap = e.target.closest(".pic"),
    state = wrap.querySelector(".result");
  if (!file) return;
  const submit = wrap
    .closest("form")
    .querySelector("button:not([type=button])");
  try {
    if (file.size > 2097152) throw Error("Select an image under 2 MB");
    state.textContent = "Uploading…";
    submit.disabled = true;
    const data = await new Promise((resolve, reject) => {
      let r = new FileReader();
      r.onload = () => resolve(r.result.split(",")[1]);
      r.onerror = reject;
      r.readAsDataURL(file);
    });
    const response = await api("upload", { data });
    const img = wrap.querySelector("img");
    img.src = response.url;
    img.hidden = false;
    wrap.querySelector("[type=text]").value = response.url;
    state.textContent = "Uploaded. Save to apply.";
  } catch (err) {
    state.textContent = err.message;
  } finally {
    submit.disabled = false;
  }
});
function section(k, id = "") {
  return `<input type="hidden" name="section" value="${k}"><input type="hidden" name="key" value="${esc(id)}">`;
}
function toggle(name, label, v) {
  return `<label><input type="checkbox" name="${name}" ${v ? "checked" : ""}> ${label}</label>`;
}
function renderEditor(i, body) {
  const d = c.studio,
    b = d.brand,
    s = d.settings;
  if (i === 12) {
    body.innerHTML = `<div class="split"><form id="launcherIcon" class="card"><h2>Phone home screen · App icon</h2><p class="muted">Upload a square 1024 × 1024 PNG, maximum 2 MB. Saved icons are applied at the next Build-Android run. Install the new APK to see the change.</p><img style="width:112px;height:112px;border-radius:22px;object-fit:contain" src="${esc(b.launcherIcon || "/icon.png")}" alt="Saved launcher icon">${picture("Upload launcher icon (PNG)", "icon", b.launcherIcon)}<small>Clear the icon field and save to restore the original. External URLs are not supported for launcher icons.</small><br><button>Save app icon</button></form><form id="studio" class="card">${section("brand")}<h2>Inside app · Header logo</h2><p class="muted">Changes after the app refreshes its server content. No APK rebuild required for the header logo.</p>${picture("Header logo", "logo", b.logo)}${input("Support email", "contact", b.contact, "email", "required")}${input("Support phone", "phone", b.phone, "tel", "required")}<button>Save brand</button></form></div>`;
    const form = $("launcherIcon");
    form.querySelector(".upload").accept="image/png";
    form.elements.icon.placeholder="Upload PNG above; blank restores default";
    form.insertAdjacentHTML("beforeend",btn("Restore original icon","resetLauncher"));
    return;
  }
  if (i === 10) return reviewsPage(body);
  if (i === 9) return offerList(body, d.offers);
  if (i === 6) {
    body.innerHTML = `<div class="split"><div class="card"><h2>Screen content</h2><p class="muted">Choose a screen to edit the introduction and banner in the app. Use App text for individual labels.</p>
 ${Object.entries(sections)
   .map(
     ([k, n]) =>
       `<div class="line">${d.pages[k]?.photo ? photo({ photo: d.pages[k].photo }) : ""}${text(n, d.pages[k]?.en || "Default layout")}${btn("Edit", "page", k)}</div>`,
   )
   .join("")}</div>
 <form id="studio" class="card">${section("brand")}<h2>Brand & support</h2><img class="wordmark" src="${esc(b.logo || "/wordmark.png")}" alt="जीवननीति">${picture("Header logo", "logo", b.logo)}${input("Support email", "contact", b.contact, "email", "required")}${input("Support phone", "phone", b.phone, "tel", "required")}<button>Save brand</button></form></div>`;
  } else if (i === 11) {
    const pay=data.paymentSettings||{provider:"razorpay",mode:"test",enabled:false,configured:false};
    const paymentForm=`<form id="paymentSettings" class="card"><h2>Consultation payment gateway</h2><p class="muted">Independent from the product checkout. Test keys (rzp_test_…) always work. Live keys (rzp_live_…) are accepted only when the server runs with ALLOW_LIVE_PAYMENTS=1 over HTTPS, with the Razorpay webhook set up. Keys are stored encrypted. Shiprocket is a saved future preference, not an active integration.</p><label>Payment gateway<select name="provider"><option value="razorpay" ${pay.provider==='razorpay'?'selected':''}>Razorpay</option><option value="shiprocket" ${pay.provider==='shiprocket'?'selected':''}>Shiprocket Checkout (not connected)</option></select></label><p>${pill(pay.enabled?(pay.mode==='live'?'LIVE enabled':'Test enabled'):pay.configured?'Keys saved':'Not configured')}</p>${input("Razorpay Key ID", "keyId", "", "text", 'autocomplete="off" placeholder="rzp_test_… or rzp_live_…"')}${input("Razorpay Key Secret", "secret", "", "password", 'autocomplete="new-password" placeholder="Leave blank to retain saved keys"')}<small>${data.testKeyId?'Saved test Key ID: '+esc(data.testKeyId):'No test keys saved'}. Enter both fields only to add or replace keys. Secret is never displayed.</small>${toggle("enabled","Enable Razorpay payments",pay.enabled)}<button>Save payment settings</button>${pay.configured?btn("Test connection","paymentCheck"):''}<p class="muted">Use only dummy customer data on this local server. Real payments are disabled. Future provider changes do not migrate outstanding payment orders.</p></form>`;

    const shop=data.shopPaymentSettings||{provider:"shiprocket",enabled:false};
    const shopForm=`<form id="shopPaymentSettings" class="card"><h2>Shop &amp; product payments</h2><p class="muted">Choose the product checkout route independently of consultations.</p><label>Payment gateway<select name="provider"><option value="shiprocket" ${shop.provider==='shiprocket'?'selected':''}>Shopify / existing Shiprocket checkout</option><option value="razorpay" ${shop.provider==='razorpay'?'selected':''}>Razorpay (shop integration pending)</option></select></label><p>${pill(shop.provider==='razorpay'?'Checkout paused — integration pending':shop.enabled?'Store checkout enabled':'Store checkout paused')}</p><p class="muted">The existing route opens the store checkout; the payment methods are managed by Shopify/Shiprocket. Selecting Razorpay pauses product checkout until secure shop order and payment integration is installed. It does not charge customers or change the gateway configured in Shopify.</p><button>Save shop gateway</button><p>${btn("Checkout controls", "tab", 7)} <a href="https://admin.shopify.com/" rel="noopener" target="_blank">Shopify admin ↗</a></p></form>`;
    body.innerHTML=`<div class="hero"><small>PAYMENT MANAGEMENT</small><h2>Shop &amp; consultations</h2><p>Independent gateway settings. Test payments only for consultations.</p></div><br><div class="split">${shopForm}${paymentForm}</div>`;
  } else if (i === 7) {
    body.innerHTML = `<div class="split"><form id="studio" class="card">${section("settings")}<h2>Shopify checkout</h2>${toggle("enabled", "Allow checkout in the app", s.enabled)}${toggle("buy", "Show Buy now on product pages", s.buy)}
 ${input("Minimum product subtotal · ₹", "minimum", s.minimum, "number", 'min="0" max="100000" required')}
 <p class="muted">Applies to the app. Product prices, discounts, shipping, payment methods, taxes and order fulfilment remain in Shopify.</p>
 <h2>Daytime consultations</h2><p>30-minute sessions, India time. Existing bookings stay unchanged. Choose available days for each astrologer under Astrologers.</p>
 ${input("Opening hour · 06–19", "start", s.start, "number", 'min="6" max="19" required')}${input("Closing hour · 07–20", "end", s.end, "number", 'min="7" max="20" required')}
 <button>Save controls</button></form><div><div class="card"><h2>Payment gateways</h2><p>Manage shop and consultation settings in the Payments tab.</p>${btn("Manage payments", "tab", 11)}</div><br><div class="hero"><small>BOOKING WINDOW · IST</small><h2>${s.start}:00 – ${s.end}:00</h2><p>Night-time sessions are disabled. Customers can request available daytime slots at any hour.</p>${btn("Manage availability", "tab", 2)}</div><br><div class="card"><h2>Shopify settings</h2><p>Use your store owner account to change gateways and checkout fields.</p><a href="https://admin.shopify.com/" rel="noopener" target="_blank">Open Shopify admin ↗</a></div></div></div>`;
  } else {
    body.innerHTML = `<div class="card"><h2>English & हिन्दी</h2><p>Modify the app labels below. Clear both fields to restore the original text.</p><input id="labelsearch" placeholder="Find text or a button"><div id="labels"></div></div>`;
    fetch("/labels.json")
      .then((r) => r.json())
      .then((d) => {
        dictionary = d;
        drawLabels();
      })
      .catch(() => notify("Unable to load labels"));
  }
}
function drawLabels() {
  if (!$("labels")) return;
  const q = $("labelsearch").value.toLowerCase();
  $("labels").innerHTML = dictionary
    .map(([en, hi], i) => {
      const saved = c.studio.labels[en];
      return [en, hi, saved?.en, saved?.hi].join(" ").toLowerCase().includes(q)
        ? `<div class="line">${text(saved?.en || en, saved?.hi || hi)}${saved ? pill("Edited") : ""}${btn("Edit", "label", i)}</div>`
        : "";
    })
    .join("");
}
document.addEventListener("input", (e) => {
  if (e.target.id === "labelsearch") drawLabels();
});
function bulkControls() {
  const s = c.studio.settings;
  return `<div class="generator"><b>Generate daytime slots</b>
 <p class="muted">From ${s.start}:00 to ${s.end}:00 IST, every 30 minutes. Select only days the astrologer has confirmed.</p>
 <label>First date<input id="first" type="date" min="${today()}" value="${today()}"></label>
 <label>Calendar days<input id="days" type="number" min="1" max="14" value="7"></label>
 <div class="week">${"Sun Mon Tue Wed Thu Fri Sat"
   .split(" ")
   .map(
     (v, i) =>
       `<label><input type="checkbox" class="weekday" value="${i}"> ${v}</label>`,
   )
   .join("")}</div>
 ${btn("Generate slots", "generate")}<p class="muted" id="generated"></p></div>`;
}
async function editorAction(a, i) {
  const d = c.studio;
  if(a==="resetLauncher"){if(confirm("Restore the original icon for the next APK build?")) await save("launcherIcon",{icon:""});return true}
  if(a==="newQuote"||a==="editQuote"){quoteForm(data.feedback.find(x=>x.id===i));return true}
  if(["Approved","Hidden","Delete"].includes(a)){
    if(a!=="Delete"||confirm("Permanently delete this review?"))await save("moderate",{id:i,status:a});
    return true
  }
  if (a === "offer") {
    offerForm(d.offers.find((o) => o.id === i));
    return true;
  }
  if (a === "pauseOffer") {
    const o = d.offers.find((o) => o.id === i);
    await save("studio", {
      ...o,
      key: i,
      section: "offer",
      start: localIST(o.start),
      end: localIST(o.end),
      enabled: !o.enabled,
    });
    return true;
  }
  if (a === "removeOffer") {
    if (
      confirm("Remove this offer from the app? Shopify will keep its discount.")
    )
      await save("studio", { key: i, section: a });
    return true;
  }
  if (a === "page") {
    const p = d.pages[i] || {};
    dialog(
      sections[i],
      `<form id="studio">${section("page", i)}${picture("Banner image", "photo", p.photo)}${input("Heading", "en", p.en)}${input("शीर्षक", "hi", p.hi)}${area("English copy", "text", p.text)}${area("हिन्दी विवरण", "hindi", p.hindi)}<button>Save screen</button></form>`,
    );
  } else if (a === "label") {
    const [en, hi] = dictionary[i],
      p = d.labels[en] || {};
    dialog(
      "Edit app text",
      `<form id="studio">${section("label", en)}${text(en, hi)}${area("English", "en", p.en, 500)}${area("हिन्दी", "hi", p.hi, 500)}<button>Save text</button></form>`,
    );
  } else if (a === "item") {
    const product = data.catalog[i],
      p = d.products[product.path] || {};
    dialog(
      "Product display",
      `<form id="studio">${section("item", product.path)}<p>${esc(product.name)}</p><small>Blank values use Shopify content. This changes the app listing only.</small>${picture("Cover image", "photo", p.photo)}${[2,3,4].map(n=>picture("Gallery photo "+n,"photo"+n,p.gallery?.[n-2])).join("")}<small>Additional Shopify photos are kept after your uploaded images.</small>${input("Display name", "name", p.name)}${area("Description", "description", p.description, 5000)}${toggle("featured", "Pin to top of shop", p.featured)}<button>Save product</button></form>`,
    );
  } else if (a === "generate") {
    const first = $("first").value,
      n = Number($("days").value),
      s = d.settings,
      week = Array.from(document.querySelectorAll(".weekday:checked")).map(
        (x) => Number(x.value),
      );
    if (
      !first ||
      first < today() ||
      !Number.isInteger(n) ||
      n < 1 ||
      n > 14 ||
      !week.length
    )
      throw Error(
        "Choose a starting date, 1–14 calendar days and at least one weekday.",
      );
    const field = $("expert").elements.slots;
    const items = new Set(
      field.value
        .split(/\s+/)
        .filter((x) => x && Date.parse(x + ":00+05:30") > Date.now()),
    );
    for (let j = 0; j < n; j++) {
      const day = new Date(Date.parse(first + "T00:00:00Z") + 86400000 * j);
      if (!week.includes(day.getUTCDay())) continue;
      for (let h = s.start; h < s.end; h++)
        for (const min of ["00", "30"]) {
          const slot =
            day.toISOString().slice(0, 10) +
            "T" +
            String(h).padStart(2, "0") +
            ":" +
            min;
          if (Date.parse(slot + ":00+05:30") > Date.now()) items.add(slot);
        }
    }
    if (items.size > 500) throw Error("Maximum 500 slots. Choose fewer days.");
    field.value = [...items].sort().join("\n");
    $("generated").textContent =
      items.size + " future slots in the list. Review and save below.";
  } else return false;
  return true;
}
const localIST = (ms) => new Date(ms + 19800000).toISOString().slice(0, 16);
function offerList(body, offers) {
  const now = Date.now();
  body.innerHTML = `<div class="hero"><small>SHOPIFY · APP PROMOTIONS</small><h2>Schedule a shop offer</h2><p>Create your discount in Shopify first. Match its code, dates and eligibility here. Only one offer can run at a time.</p>${btn("New offer", "offer")}</div>
 <div class="card" style="margin-top:18px"><h2>Offer calendar · IST</h2>${offers.map((o) => `<div class="row spread" style="padding:18px 0;border-top:1px solid #eee;flex-wrap:wrap;overflow-wrap:anywhere"><div style="min-width:0">${pill(!o.enabled ? "Paused" : o.end <= now ? "Ended" : o.start > now ? "Scheduled" : "Active")} <b>${esc(o.en || o.hi)}</b><p>${esc(o.code)} · ${localIST(o.start).replace("T", " ")} to ${localIST(o.end).replace("T", " ")}</p></div><div class="row">${btn("Edit", "offer", o.id)}${btn(o.enabled ? "Pause" : "Enable", "pauseOffer", o.id)}${btn("Remove", "removeOffer", o.id)}</div></div>`).join("") || "<p>No offers yet. Your first active offer will appear on Home, Shop and Bag.</p>"}</div>`;
}
function offerForm(o = {}) {
  dialog(
    o.id ? "Edit offer" : "New offer",
    `<form id="studio">${section("offer", o.id)}${input("Existing Shopify discount code", "code", o.code, "text", 'required maxlength="64"')}${input("Offer title", "en", o.en, "text", 'maxlength="100"')}${input("हिन्दी शीर्षक", "hi", o.hi, "text", 'maxlength="100"')}${area("Terms & eligibility", "text", o.text, 400)}${area("हिन्दी शर्तें", "hindi", o.hindi, 400)}${picture("Optional banner", "photo", o.photo)}${input("Starts · IST", "start", localIST(o.start || Date.now()), "datetime-local", "required")}${input("Ends · IST", "end", localIST(o.end || Date.now() + 86400000), "datetime-local", "required")}${toggle("enabled", "Enable during this period", o.enabled ?? true)}<p>Pausing stops app promotion only. Manage the discount itself in Shopify.</p><button>Save offer</button></form>`,
  );
}

function productOptions(selected){
 return data.catalog.map(p=>`<option value="${esc(p.path)}" ${p.path===selected?'selected':''}>${esc(p.name)}</option>`).join("");
}
function quoteForm(q={}){
 dialog(q.id?"Edit testimonial":"Add testimonial",`<form id="testimonial"><p>Publish only genuine feedback you have permission to share. This appears as a store testimonial.</p>
 <input type="hidden" name="id" value="${esc(q.id)}">
 <label>Product<select name="path" required>${productOptions(q.path)}</select></label>
 ${input("Public name","author",q.author,"text",'required maxlength="60"')}
 ${input("Rating out of 5","rating",q.rating,"number",'required min="1" max="5"')}
 ${area("Testimonial","body",q.body,800)}<button>Save testimonial</button></form>`);
}
function reviewsPage(target){
 target.innerHTML=`<div class="hero"><small>PRODUCT FEEDBACK</small><h2>Reviews & testimonials</h2><p>${data.feedback.filter(x=>x.status==="Pending").length} pending · Only approved feedback appears in the app. Check for personal details before approval.</p>${btn("Add testimonial","newQuote")}</div>
 <div class="card" style="margin-top:16px"><label>Product<select id="reviewProduct"><option value="">All products</option>${productOptions()}</select></label>
 <label>Status<select id="reviewStatus"><option value="">All statuses</option><option>Pending</option><option>Approved</option><option>Hidden</option></select></label><div id="reviews"></div></div>`;
 function draw(){
  $("reviews").innerHTML=data.feedback.filter(x=>(!$("reviewProduct").value||$("reviewProduct").value===x.path)&&(!$("reviewStatus").value||$("reviewStatus").value===x.status)).map(x=>`
    <article style="border-top:1px solid #eee;padding:18px 0;overflow-wrap:anywhere">
     <small>${esc(data.catalog.find(p=>p.path===x.path)?.name||x.path)} · ${new Date(x.created).toLocaleDateString("en-IN")}</small>
     <h3>${esc(x.author)} · ${x.rating}/5</h3>${pill(x.status)} · ${x.curated?"Store testimonial":"Customer review"}
     <p>${esc(x.body)}</p><div class="row" style="flex-wrap:wrap">
     ${x.status!=="Approved"?btn("Approve","Approved",x.id):""}
     ${x.status!=="Hidden"?btn("Hide","Hidden",x.id):""}
     ${x.curated?btn("Edit","editQuote",x.id):""}
     ${btn("Delete","Delete",x.id)}</div></article>`).join("")||"<p>No reviews here yet.</p>";
 }
 $("reviewProduct").onchange=$("reviewStatus").onchange=draw;draw();
}
