const { root } = require("./core");
function allowed(url) {
  if (typeof url !== "string" || /[\s\\]/.test(url)) return false;
  const m = url.match(/^https:\/\/([a-z0-9.-]+)(?::443)?(?:[/?#]|$)/i);
  if (!m) return false;
  const host = m[1].toLowerCase();
  return [
    "jeevaniti.com",
    "shopify.com",
    "shop.app",
    "shopifysvc.com",
    "razorpay.com",
    "cashfree.com",
    "payu.in",
    "paytm.in",
    "phonepe.com",
    "stripe.com",
  ].some((s) => host === s || host.endsWith("." + s));
}
function booking(path) {
  const slug = path.match(/^\/pages\/astrologer-([a-z0-9-]+)$/)?.[1];
  if (!slug) throw Error("Invalid profile");
  return "https://services.jeevaniti.com/shopify-booking/" + slug;
}
function reading(data) {
  if (
    !/^\d{4}-\d\d-\d\d$/.test(data?.date) ||
    !Array.isArray(data.paragraphs) ||
    !data.paragraphs.some((p) => typeof p === "string" && p.trim())
  )
    throw Error("No reading");
  return {
    date: data.date,
    sample: !!data.sample,
    paragraphs: data.paragraphs.filter(
      (p) => typeof p === "string" && p.trim(),
    ),
  };
}
module.exports = { allowed, booking, reading };
