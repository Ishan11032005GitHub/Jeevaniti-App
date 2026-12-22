const test = require("node:test"),
  assert = require("node:assert/strict");
const { birth, cartPath, phase, experts } = require("./core");
test("dates and numerology", () => {
  assert.deepEqual(birth("24/08/1996"), { day: 6, path: 3 });
  assert.equal(birth("29/02/2023"), null);
  assert.ok(birth("29/02/2024"));
  assert.equal(birth("10/10/2099"), null);
});
test("variant quantities", () => {
  assert.equal(cartPath({ 123: 2, 567: 1 }), "/cart/123:2,567:1");
  for (const b of [{}, { x: 1 }, { 1: 0 }, { 1: 21 }])
    assert.throws(() => cartPath(b));
});
test("phase reference", () =>
  assert.deepEqual(phase(new Date("2000-01-06T18:14:00Z")), [0, 0]));
test("directory parser only accepts internal profile URLs", () => {
  const html =
    '<article class="jn-astro-card"><a href="/pages/astrologer-a">A</a></article>';
  assert.equal(experts(html + html).length, 1);
  assert.equal(
    experts(html.replace("/pages", "https://example.org/pages")).length,
    0,
  );
});
test("bundled routes", () => {
  for (const item of require("./directory.json"))
    assert.match(item.path, /^\/pages\/astrologer-/);
  for (const item of require("./catalog.json"))
    for (const v of item.variants) assert.ok(cartPath({ [v.id]: 1 }));
});
const { allowed, booking, reading } = require("./routes");
test("only approved HTTPS destinations inside app", () => {
  for (const u of [
    "tel:123",
    "upi://pay",
    "intent://a",
    "http://jeevaniti.com",
    "https://jeevaniti.com.example.org/",
    "https://shopify.com@other.com",
    "https://wa.me/1",
    "file:///a",
    "javascript:alert(1)",
  ])
    assert.equal(allowed(u), false);
  for (const u of [
    "https://accounts.shopify.com/",
    "https://jeevaniti.com/cart/123:1",
    "https://api.razorpay.com/",
    "https://drishti-2oe9.onrender.com/",
    "https://drishti-western.onrender.com/?mode=western",
  ])
    assert.ok(allowed(u));
  for (const u of ["https://evil.onrender.com/", "https://drishti-western.onrender.com.evil.com/"]) assert.equal(allowed(u), false);
  for (const p of require("./directory.json"))
    assert.ok(allowed(booking(p.path)));
});
test("horoscope only shows supplied text with date", () => {
  assert.throws(() => reading({}));
  assert.ok(
    reading({ date: "2026-12-14", sample: true, paragraphs: ["Test"] }).sample,
  );
});
test("Kundali · Delhi sidereal reference, date and offset checks", () => {
  const {calculate}=require("./chart");
  const details = {
    date: "1996-08-24",
    time: "11:45",
    lat: 28.61,
    lon: 77.21,
    offset: 5.5,
  };
  const v = calculate(details);
  const expected = [
    202.9217, 127.549, 244.9217, 85.6444, 154.6818, 254.1774, 81.8438, 342.5183,
    166.1153, 346.1153,
  ];
  expected.forEach((angle, i) =>
    assert.ok(Math.abs(angle - v.positions[i].longitude) < 0.03),
  );
  assert.equal(v.star, 18);
  assert.equal(v.pada, 2);
  assert.equal(v.positions[0].house, 1);
  assert.throws(() => calculate({ ...details, date: "2001-02-29" }));
  assert.throws(() => calculate({ ...details, time: "24:00" }));
  assert.throws(() => calculate({ ...details, lat: "" }));
  assert.throws(() => calculate({ ...details, offset: "15" }));
});

test("shop gallery, admin images and recommendation filtering",()=>{
 const {gallery,related,mergeItems}=require("./shopping");
 const items=require("./catalog.json");
 const cfg={hidden:[items[0].path],studio:{products:{[items[11].path]:{gallery:["","","/media/example"]}}}};
 const out=mergeItems(items,cfg,x=>x);
 assert.equal(out.length,items.length-1);
 assert.ok(items.every(p=>gallery(p).length>=4));
 assert.equal(gallery(items[11])[3].zoom>1,true);
 assert.equal(gallery(out.find(p=>p.path===items[11].path)).every(x=>x.zoom===1),true);
 assert.ok(related(out[0],out).every(x=>x.path!==out[0].path&&x.path!==items[0].path));
});

const {activeOffer,storefrontPath,checkoutUrl}=require("./checkout-flow");
test("browser handoff uses storefront and keeps quantities",()=>{
 assert.equal(checkoutUrl(storefrontPath({123:1,456:2},{code:"TEST 10",end:1000},500)),"https://jeevaniti.com/cart/123:1,456:2?storefront=true&discount=TEST%2010");
 assert.equal(storefrontPath({123:1},{code:"OLD",end:499},500),"/cart/123:1?storefront=true");
 assert.equal(activeOffer({code:"",end:1000},500),null);
 for(const p of ["https://example.com/cart/123:1","/cart/123:21?storefront=true","/cart/123:0?storefront=true","/cart/123:1,123:1?storefront=true","/cart/123:1?storefront=true&next=https://bad.example","/cart/123:1"])assert.throws(()=>checkoutUrl(p));
});
test("malformed products are excluded without crashing the catalog",()=>{
 const {mergeItems}=require("./shopping");
 assert.deepEqual(mergeItems([null,{name:"Bad",path:"/products/bad",variants:[]}],{hidden:[]},x=>x),[]);
});

const {istDate,futureSlots,calendarDays,timeLabel,datedReading}=require('./experience');
test('booking calendar uses IST, filters invalid, duplicate and elapsed slots',()=>{
 const now=Date.parse('2026-12-15T10:00:00Z');
 const slots=['2026-12-15T15:00','2026-12-15T15:30','2026-12-15T16:00','2026-12-15T16:00','2026-12-18T09:00','2026-02-30T20:00','2026-12-99T20:00',null];
 assert.deepEqual(futureSlots(slots,now),['2026-12-15T16:00','2026-12-18T09:00']);
 assert.equal(istDate(Date.parse('2026-12-15T18:30:00Z')),'2026-12-16');
 assert.equal(calendarDays([],now).length,7);
 assert.ok(calendarDays(['2027-01-01T10:00'],now).includes('2027-01-01'));
 assert.equal(timeLabel('2026-12-15T16:30'),'4:30 PM');
 assert.equal(timeLabel('2026-12-15T00:00'),'12:00 AM');
});
test('horoscope rejects stale and sample readings',()=>{
 const date='2026-12-15';
 assert.deepEqual(datedReading({date,paragraphs:['Today']},date).paragraphs,['Today']);
 assert.throws(()=>datedReading({date:'2026-12-14',paragraphs:['Yesterday']},date));
 assert.throws(()=>datedReading({date,sample:true,paragraphs:['Sample']},date));
});

 test('consultation grid shows all 20 half-hour times and never enables unpublished or past slots',()=>{
 const {consultationGrid}=require('./experience');
 const day='2026-12-15',now=Date.parse(day+'T12:00:00+05:30');
 const rows=consultationGrid(day,[day+'T10:00',day+'T19:30','2026-12-16T15:00'],now);
 assert.equal(rows.length,20);
 assert.equal(rows[0].value,day+'T10:00');
 assert.equal(rows[19].value,day+'T19:30');
 assert.deepEqual(rows.filter(x=>x.available).map(x=>x.value),[day+'T19:30']);
 assert.ok(consultationGrid(day,[],now).every(x=>!x.available));
 });

test("embedded checkout uses validated direct permalink, without storefront redirect",()=>{
 const {embeddedCheckoutUrl}=require('./checkout-flow');
 assert.equal(embeddedCheckoutUrl('/cart/123:2?storefront=true'),'https://jeevaniti.com/cart/123:2?attributes%5Bjeevaniti_order_source%5D=mobile_app');
 assert.equal(embeddedCheckoutUrl('/cart/123:2?storefront=true&discount=TEST%2010'),'https://jeevaniti.com/cart/123:2?discount=TEST%2010&attributes%5Bjeevaniti_order_source%5D=mobile_app');
 assert.throws(()=>embeddedCheckoutUrl('/cart/123:0?storefront=true'));
 assert.throws(()=>embeddedCheckoutUrl('/cart/123:1?storefront=true&next=https://evil.test'));
});

const birthInput=require('./birth-input');
test('birth date picker converts selection to canonical ISO and validates dates',()=>{
 const now=new Date(2026,11,15);
 assert.equal(birthInput.dateValue(2004,6,25,now),'2004-06-25');
 assert.equal(birthInput.dateLabel('2004-06-25'),'25/06/2004');
 assert.equal(birthInput.daysInMonth(2004,2),29);
 assert.equal(birthInput.daysInMonth(2003,2),28);
 assert.throws(()=>birthInput.dateValue(2003,2,29,now));
 assert.throws(()=>birthInput.dateValue(2026,12,16,now));
 assert.throws(()=>birthInput.dateValue(1899,1,1,now));
});
test('birth time picker uses exact minutes and correct AM PM conversion',()=>{
 assert.equal(birthInput.timeValue(7,27,'AM'),'07:27');
 assert.equal(birthInput.timeValue(7,27,'PM'),'19:27');
 assert.equal(birthInput.timeValue(12,0,'AM'),'00:00');
 assert.equal(birthInput.timeValue(12,0,'PM'),'12:00');
 assert.equal(birthInput.timeLabel('07:27'),'07:27 AM');
 assert.throws(()=>birthInput.timeValue(12,60,'PM'));
});
test('offline birthplace search supports common aliases without guessing a match',()=>{
 const cities={Delhi:[28,77],Mumbai:[19,72],Bengaluru:[12,77]};
 assert.deepEqual(birthInput.matchCities(cities,' new delhi '),['Delhi']);
 assert.deepEqual(birthInput.matchCities(cities,'Bangalore'),['Bengaluru']);
 assert.deepEqual(birthInput.matchCities(cities,'missing'),[]);
});

test("Vimshottari dasha: balance, order, antardasha lengths", () => {
  const { vimshottari, current } = require("./dasha");
  const a = vimshottari(0, "2000-01-01T00:00:00Z");
  assert.equal(a.periods[0].lord, "Ketu");
  assert.equal(a.periods[1].lord, "Venus");
  assert.equal(a.periods[0].end.toISOString().slice(0, 10), "2006-12-31");
  const b = vimshottari(46.6666667, "2000-01-01T00:00:00Z");
  assert.equal(b.balance.lord, "Moon");
  assert.ok(Math.abs(b.balance.years - 5) < 1e-6);
  const total = b.periods[0].subs.reduce((s, x) => s + (x.end - x.start), 0) / (365.2425 * 86400000);
  assert.ok(Math.abs(total - 10) < 1e-9);
  const c = current(b, new Date("2030-06-01"));
  assert.equal(c.md.lord, "Jupiter");
});
