const A = require("astronomy-engine");
const norm = (d) => ((d % 360) + 360) % 360;
const deg = Math.PI / 180;
const bodies = ["Sun", "Moon", "Mars", "Mercury", "Jupiter", "Venus", "Saturn"];
function calculate({ date, time, lat, lon, offset }) {
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
    !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)
  )
    throw Error("Invalid birth date or time");
  const wall = new Date(date + "T" + time + ":00Z");
  if (
    !Number.isFinite(+wall) ||
    wall.toISOString().slice(0, 10) !== date ||
    wall.getUTCFullYear() < 1900
  )
    throw Error("Invalid date");
  if (
    [lat, lon, offset].some(
      (x) => !String(x).trim() || !Number.isFinite(Number(x)),
    ) ||
    Math.abs(+lat) > 66 ||
    Math.abs(+lon) > 180 ||
    +offset > 14 ||
    +offset < -12 ||
    !Number.isInteger(+offset * 60)
  )
    throw Error("Invalid coordinates or UTC offset");
  const utc = new Date(+wall - Number(offset) * 3600000);
  if (+utc > Date.now()) throw Error("Future date");
  const t = A.MakeTime(utc),
    T = t.tt / 36525,
    tilt = A.e_tilt(t);
  const ayan =
    23.857092 + (5028.796195 * T + 1.1054348 * T * T + tilt.dpsi) / 3600;
  const theta = (A.SiderealTime(t) * 15 + Number(lon)) * deg,
    e = tilt.tobl * deg;
  const rising =
    Math.atan2(
      Math.cos(theta),
      -Math.sin(theta) * Math.cos(e) -
        Math.tan(Number(lat) * deg) * Math.sin(e),
    ) / deg;
  const node =
    125.0445479 -
    1934.1362891 * T +
    0.0020754 * T * T +
    (T * T * T) / 467441 +
    tilt.dpsi / 3600;
  const planets = [
    rising,
    ...bodies.map((b) => A.Ecliptic(A.GeoVector(b, t, true)).elon),
    node,
    node + 180,
  ].map((v) => norm(v - ayan));
  const lagna = Math.floor(planets[0] / 30);
  const positions = planets.map((v, i) => ({
    body: ["Ascendant", ...bodies, "Rahu", "Ketu"][i],
    longitude: v,
    sign: Math.floor(v / 30),
    house: ((12 + Math.floor(v / 30) - lagna) % 12) + 1,
  }));
  return {
    positions,
    ayan,
    utc: utc.toISOString(),
    star: Math.floor((planets[2] * 27) / 360),
    pada: 1 + (Math.floor((planets[2] * 108) / 360) % 4),
  };
}
module.exports = { calculate };
