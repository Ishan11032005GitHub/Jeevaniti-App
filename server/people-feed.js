// Live astrologer profiles from the Jeevaniti website (the same feed the Shopify astrologer pages use).
// Profile text, photos and specialities follow the website; fees and slots stay as set in admin
// (a website price is only copied in when the admin fee is still 0).
const FEED = process.env.ASTROLOGER_FEED || "https://jeevaniti.com/apps/jeevan-niti/astrologers";
const clean = (s, n) => (typeof s === "string" ? s.replace(/\s+/g, " ").trim().slice(0, n) : "");
const list = (x) => (Array.isArray(x) ? x : typeof x === "string" ? x.split(",") : []).map((v) => clean(String(v), 60)).filter(Boolean);
const key = (s) => clean(s, 120).toLowerCase().replace(/^(acharya|pandit|dr\.?)\s+/, "").replace(/[^a-z]/g, "");

function toProfile(p) {
  const slug = clean(p.slug, 80).toLowerCase();
  if (!/^[a-z0-9-]{2,80}$/.test(slug) || !clean(p.name, 90)) return null;
  const years = Number(p.yearsExperience), langs = list(p.languages);
  const facts = [years > 0 ? years + " years of experience" : "", langs.length ? "Speaks " + langs.join(", ") : ""].filter(Boolean).join(" · ");
  const photo = typeof p.portraitUrl === "string" && /^\/apps\/jeevan-niti\/astrologer-portrait\/[A-Za-z0-9/_-]+$/.test(p.portraitUrl)
    ? "https://jeevaniti.com" + p.portraitUrl
    : typeof p.portraitUrl === "string" && /^https:\/\/[a-z0-9.-]+\//i.test(p.portraitUrl) ? p.portraitUrl : null;
  return {
    slug, name: clean(p.name, 90), bio: clean(p.shortIntro || p.detailedExperience, 3000), facts: facts.slice(0, 180),
    tags: list(p.specialities).slice(0, 12), photo, price: Number.isInteger(p.pricePaise) && p.pricePaise > 0 ? Math.round(p.pricePaise / 100) : 0,
  };
}

async function fetchProfiles() {
  const r = await fetch(FEED, { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(15000) });
  if (!r.ok) throw Object.assign(Error("Astrologer feed unavailable"), { status: 502 });
  const data = await r.json();
  const out = (Array.isArray(data?.profiles) ? data.profiles : []).map(toProfile).filter(Boolean);
  if (!out.length) throw Object.assign(Error("Astrologer feed is empty"), { status: 502 });
  return out;
}

// Merges feed profiles into config.people in place. Returns counts.
function merge(config, profiles) {
  let updated = 0, added = 0;
  for (const f of profiles) {
    const path = "/pages/astrologer-" + f.slug;
    const old = config.people.find((p) => p.path === path) || config.people.find((p) => key(p.name) === key(f.name));
    if (old) {
      Object.assign(old, { name: f.name, bio: f.bio || old.bio, facts: f.facts || old.facts, tags: f.tags.length ? f.tags : old.tags });
      if (f.photo) old.photo = f.photo;
      if (!old.fee && f.price) old.fee = f.price;
      updated++;
    } else {
      config.people.push({ path, name: f.name, bio: f.bio, facts: f.facts, tags: f.tags, photo: f.photo, visible: true, fee: f.price, slots: [] });
      added++;
    }
  }
  return { updated, added };
}
module.exports = { fetchProfiles, merge, toProfile };
