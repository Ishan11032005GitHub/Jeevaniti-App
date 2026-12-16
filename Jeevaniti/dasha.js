// Vimshottari dasha from the Moon's sidereal longitude at birth (same method as the Drishti engine).
// Years are 365.2425 days. Returns the 9 mahadashas from birth (120 years) and the antardashas of each.
const LORDS = ["Ketu", "Venus", "Sun", "Moon", "Mars", "Rahu", "Jupiter", "Saturn", "Mercury"];
const YEARS = { Ketu: 7, Venus: 20, Sun: 6, Moon: 10, Mars: 7, Rahu: 18, Jupiter: 16, Saturn: 19, Mercury: 17 };
const HI = { Ketu: "केतु", Venus: "शुक्र", Sun: "सूर्य", Moon: "चंद्र", Mars: "मंगल", Rahu: "राहु", Jupiter: "गुरु", Saturn: "शनि", Mercury: "बुध" };
const YEAR_MS = 365.2425 * 86400000, SPAN = 360 / 27;

function vimshottari(moonLongitude, birthUtc) {
  const lon = ((Number(moonLongitude) % 360) + 360) % 360, birth = new Date(birthUtc).getTime();
  if (!Number.isFinite(lon) || !Number.isFinite(birth)) throw Error("Invalid dasha input");
  const star = Math.floor(lon / SPAN), first = star % 9;
  const elapsed = (lon - star * SPAN) / SPAN; // part of the first mahadasha already gone at birth
  let start = birth - elapsed * YEARS[LORDS[first]] * YEAR_MS;
  const periods = [];
  for (let k = 0; k < 9; k++) {
    const lord = LORDS[(first + k) % 9], years = YEARS[lord], end = start + years * YEAR_MS;
    const subs = [];
    let s = start;
    for (let j = 0; j < 9; j++) {
      const sub = LORDS[(first + k + j) % 9], len = (years * YEARS[sub] / 120) * YEAR_MS;
      subs.push({ lord: sub, start: new Date(s), end: new Date(s + len) });
      s += len;
    }
    periods.push({ lord, years, start: new Date(Math.max(start, birth)), end: new Date(end), subs });
    start = end;
  }
  return { periods, balance: { lord: LORDS[first], years: YEARS[LORDS[first]] * (1 - elapsed) } };
}

function current(dasha, at = new Date()) {
  const t = at.getTime();
  const md = dasha.periods.find((p) => p.start.getTime() <= t && t < p.end.getTime());
  if (!md) return null;
  const ad = md.subs.find((p) => p.start.getTime() <= t && t < p.end.getTime());
  return { md, ad };
}
module.exports = { vimshottari, current, LORDS, YEARS, HI };
