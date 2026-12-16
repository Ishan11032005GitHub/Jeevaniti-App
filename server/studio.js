const crypto = require("node:crypto");
const pages = [
  "welcome",
  "home",
  "experts",
  "numbers",
  "shop",
  "profile",
  "bag",
  "kundali",
  "horoscope",
  "bookings",
  "support",
  "privacy",
  "checkout",
  "detail",
  "expert",
];
function ok(v, msg = "Invalid field") {
  if (!v) throw Object.assign(Error(msg), { status: 400 });
}
function clean(v = "", n = 500) {
  ok(typeof v === "string" && v.length <= n, "Text too long");
  return v.trim();
}
function image(v) {
  v = clean(v, 650);
  ok(
    !v ||
      /^\/media\/[a-f0-9]{64}$/.test(v) ||
      /^https:\/\/[a-z0-9.-]+\/[^<>"\s]*$/i.test(v),
    "Upload a photo or use an HTTPS URL",
  );
  return v;
}
function ready(c) {
  c.studio ??= {
    brand: {
      logo: "",
      contact: "customercare@jeevaniti.com",
      phone: "+91 8800007115",
    },
    pages: {},
    products: {},
    labels: {},
    settings: { enabled: true, buy: true, minimum: 0, start: 10, end: 20 },
  };
  c.studio.offers ??= [];
  c.studio.brand.launcherIcon ??= "";
  return c;
}
function daytime(s, c) {
  const { start, end } = c.studio.settings;
  const h = Number(s.slice(11, 13)),
    m = Number(s.slice(14));
  return h >= start && h < end && (m === 0 || m === 30);
}
function upload(b, run) {
  ok(typeof b.data === "string" && b.data.length < 2850000, "Maximum 2 MB");
  const bytes = Buffer.from(b.data, "base64");
  ok(bytes.length > 24 && bytes.length <= 2097152, "Maximum 2 MB");
  let mime =
    bytes.subarray(0, 8).toString("hex") === "89504e470d0a1a0a"
      ? "image/png"
      : bytes.subarray(0, 3).toString("hex") === "ffd8ff"
        ? "image/jpeg"
        : bytes.toString("ascii", 0, 4) === "RIFF" &&
            bytes.toString("ascii", 8, 12) === "WEBP"
          ? "image/webp"
          : "";
  ok(mime, "Choose JPG, PNG or WebP");
  const id = crypto.createHash("sha256").update(bytes).digest("hex");
  run(
    "INSERT OR IGNORE INTO media VALUES(?,?,?,?)",
    id,
    mime,
    bytes,
    Date.now(),
  );
  return { url: "/media/" + id };
}
function apply(c, b, catalog) {
  const d = c.studio;
  switch (b.section) {
    case "removeOffer":
      ok(d.offers.some((o) => o.id === b.key));
      d.offers = d.offers.filter((o) => o.id !== b.key);
      break;
    case "offer": {
      const id = b.key || crypto.randomUUID();
      const index = d.offers.findIndex((o) => o.id === id);
      ok(
        b.key ? index >= 0 : d.offers.length < 100,
        "Check offer or remove old offers",
      );
      const ist = (v) => {
        ok(/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(v), "Choose date and time");
        const ms = Date.parse(v + ":00+05:30");
        ok(
          Number.isFinite(ms) &&
            new Date(ms + 19800000).toISOString().slice(0, 16) === v,
          "Invalid date",
        );
        return ms;
      };
      const o = {
        id,
        en: clean(b.en, 100),
        hi: clean(b.hi, 100),
        text: clean(b.text, 400),
        hindi: clean(b.hindi, 400),
        photo: image(b.photo),
        code: clean(b.code, 64),
        start: ist(b.start),
        end: ist(b.end),
        enabled: b.enabled === true,
      };
      ok(o.en || o.hi, "Enter an offer title");
      ok(
        /^[A-Za-z0-9_-]+$/.test(o.code),
        "Use letters, numbers, hyphen or underscore in the Shopify code",
      );
      ok(o.start < o.end, "End must be after start");
      ok(
        !o.enabled ||
          !d.offers.some(
            (x) =>
              x.id !== id && x.enabled && x.start < o.end && o.start < x.end,
          ),
        "Another offer overlaps. Pause it or change the dates.",
      );
      if (index < 0) d.offers.push(o);
      else d.offers[index] = o;
      d.offers.sort((a, b) => b.start - a.start);
      break;
    }
    case "brand":
      d.brand = {
        ...d.brand,
        logo: image(b.logo),
        contact: clean(b.contact, 90),
        phone: clean(b.phone, 40),
      };
      break;
    case "settings": {
      const [minimum, start, end] = [b.minimum, b.start, b.end].map(Number);
      ok(
        [minimum, start, end].every(Number.isInteger) &&
          minimum >= 0 &&
          minimum <= 100000 &&
          start >= 6 &&
          end <= 20 &&
          end > start,
        "Hours must be between 06:00 and 20:00 IST",
      );
      d.settings = { minimum, start, end, enabled: !!b.enabled, buy: !!b.buy };
      break;
    }
    case "page": {
      ok(pages.includes(b.key));
      d.pages[b.key] = {
        en: clean(b.en, 90),
        hi: clean(b.hi, 90),
        text: clean(b.text, 3000),
        hindi: clean(b.hindi, 3000),
        photo: image(b.photo),
      };
      break;
    }
    case "item": {
      ok(catalog.some((x) => x.path === b.key));
      d.products[b.key] = {
        name: clean(b.name, 150),
        gallery:[b.photo2,b.photo3,b.photo4].map(x=>image(x||"")),
        description: clean(b.description, 5000),
        photo: image(b.photo),
        featured: !!b.featured,
      };
      break;
    }
    case "label": {
      const k = clean(b.key, 500);
      ok(k && !Object.hasOwn(Object.prototype, k));
      if (!b.en && !b.hi) delete d.labels[k];
      else d.labels[k] = { en: clean(b.en), hi: clean(b.hi) };
      break;
    }
    default:
      ok(false);
  }
}
module.exports = { ready, apply, daytime, upload, image, pages };
