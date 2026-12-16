const root = "https://jeevaniti.com";
function clean(s = "") {
  return s
    .replace(/<[^>]*>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}
function experts(html) {
  const profiles = new Map();
  for (const [, card] of html.matchAll(
    /<article class="jn-astro-card">([\s\S]*?)<\/article>/g,
  )) {
    const m = card.match(/href="(\/pages\/astrologer-[a-z0-9-]+)">([^<]+)/);
    if (!m) continue;
    const get = (k) =>
      clean(
        card.match(
          new RegExp('class="jn-astro-' + k + '">([\\s\\S]*?)</p>'),
        )?.[1],
      );
    const src = card.match(/src="(\/\/jeevaniti\.com\/cdn\/[^"]+)"/)?.[1];
    profiles.set(m[1], {
      path: m[1],
      name: clean(m[2]),
      bio: get("intro"),
      facts: get("facts"),
      tags: [...card.matchAll(/<li>(.*?)<\/li>/g)].map((a) => clean(a[1])),
      photo: src ? "https:" + clean(src) : null,
    });
  }
  return [...profiles.values()].sort(
    (a, b) => Number(!!b.photo) - Number(!!a.photo),
  );
}
function products(list) {
  return list
    .filter((p) => /^[a-z0-9-]+$/.test(p.handle) && p.variants?.length)
    .map((p) => ({
      path: "/products/" + p.handle,
      name: p.title,
      description: clean(p.body_html || ""),
      photo: p.images?.[0]?.src,
      images: [...new Set((p.images||[]).map(i=>i.src).filter(x=>x?.startsWith("https://")))].slice(0,12),
      variants: p.variants.map((v) => ({
        id: String(v.id),
        title: v.title,
        price: Number(v.price),
        available: v.available,
      })),
    }));
}
function cartPath(bag) {
  const rows = Object.entries(bag);
  if (
    !rows.length ||
    rows.some(
      ([id, q]) => !/^\d+$/.test(id) || !Number.isInteger(q) || q < 1 || q > 20,
    )
  )
    throw Error("Invalid cart");
  return "/cart/" + rows.map((r) => r.join(":")).join(",");
}
function birth(s) {
  if (!/^\d{2}\/\d{2}\/\d{4}$/.test(s)) return null;
  let [d, m, y] = s.split("/").map(Number),
    a = new Date(y, m - 1, d);
  if (y < 1900 || a > new Date() || a.getMonth() != m - 1 || a.getDate() != d)
    return null;
  let n = s
    .replaceAll("/", "")
    .split("")
    .reduce((a, v) => a + Number(v), 0);
  return { day: 1 + ((d - 1) % 9), path: 1 + ((n - 1) % 9) };
}
function phase(date) {
  let age =
    ((((date - Date.UTC(2000, 0, 6, 18, 14)) / 86400000 / 29.530588853) % 1) +
      1) %
    1;
  return [
    Math.round(age * 8) % 8,
    Math.round(50 * (1 - Math.cos(age * Math.PI * 2))),
  ];
}
module.exports = { root, experts, products, birth, cartPath, phase };
