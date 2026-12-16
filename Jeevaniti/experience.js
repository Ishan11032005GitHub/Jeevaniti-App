// Shared pure helpers for date-sensitive customer screens. All booking dates use IST.
const signs = 'Aries Taurus Gemini Cancer Leo Virgo Libra Scorpio Sagittarius Capricorn Aquarius Pisces'.split(' ');
const hindi = 'मेष वृषभ मिथुन कर्क सिंह कन्या तुला वृश्चिक धनु मकर कुंभ मीन'.split(' ');
const glyphs = [...'♈♉♊♋♌♍♎♏♐♑♒♓'];
const istDate = (now=Date.now()) => new Date(Number(now)+19800000).toISOString().slice(0,10);
function futureSlots(slots,now=Date.now()) {
 return [...new Set(Array.isArray(slots)?slots:[])].filter(s=>typeof s==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(s)&&Number.isFinite(Date.parse(s+':00+05:30'))&&Date.parse(s+':00+05:30')>Number(now)&&new Date(Date.parse(s+':00+05:30')+19800000).toISOString().slice(0,16)===s).sort();
}
function calendarDays(slots,now=Date.now()) {
 const first=Date.parse(istDate(now)+'T00:00:00Z');
 return [...new Set([...Array.from({length:7},(_,i)=>new Date(first+i*86400000).toISOString().slice(0,10)),...futureSlots(slots,now).map(s=>s.slice(0,10))])].sort();
}
function timeLabel(s) {const [h,m]=s.slice(11).split(':').map(Number);return `${h%12||12}:${String(m).padStart(2,'0')} ${h<12?'AM':'PM'}`;}
// Display the standard business-day grid even before availability is published.
// Published custom times are retained; expired or unpublished times cannot be selected.
function consultationGrid(day,slots,now=Date.now()) {
 const published=new Set(futureSlots(slots,now).filter(s=>s.slice(0,10)===day));
 const standard=Array.from({length:20},(_,i)=>`${day}T${String(10+Math.floor(i/2)).padStart(2,'0')}:${i%2?'30':'00'}`);
 return [...new Set([...standard,...published])].sort().map(value=>({value,available:published.has(value)}));
}
function datedReading(data,date) {
 const value=require('./routes').reading(data);
 if(value.date!==date||value.sample)throw Error('No current published reading');
 return value;
}
module.exports={signs,hindi,glyphs,istDate,futureSlots,calendarDays,timeLabel,datedReading,consultationGrid};
