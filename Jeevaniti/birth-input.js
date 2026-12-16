const pad = n => String(n).padStart(2,'0');
const daysInMonth = (year,month) => new Date(Date.UTC(year,month,0)).getUTCDate();
function dateValue(year,month,day,now=new Date()) {
  if (![year,month,day].every(Number.isInteger)||year<1900||year>now.getFullYear()||month<1||month>12||day<1||day>daysInMonth(year,month)) throw Error('date');
  const iso=`${year}-${pad(month)}-${pad(day)}`;
  const today=`${now.getFullYear()}-${pad(now.getMonth()+1)}-${pad(now.getDate())}`;
  if(iso>today) throw Error('date');
  return iso;
}
function timeValue(hour,minute,period) {
  if(!Number.isInteger(hour)||hour<1||hour>12||!Number.isInteger(minute)||minute<0||minute>59||!['AM','PM'].includes(period)) throw Error('time');
  return `${pad(hour%12+(period==='PM'?12:0))}:${pad(minute)}`;
}
function dateLabel(iso){return iso.split('-').reverse().join('/');}
function timeLabel(time){const [h,m]=time.split(':').map(Number);return `${pad(h%12||12)}:${pad(m)} ${h>=12?'PM':'AM'}`;}
function matchCities(cities,query){const q=query.trim().toLowerCase(); const aliases={Bengaluru:'bangalore',Mumbai:'bombay',Kolkata:'calcutta',Chennai:'madras',Gurugram:'gurgaon',Kochi:'cochin',Varanasi:'banaras benares kashi',Delhi:'new delhi dilli',Visakhapatnam:'vizag'};return Object.keys(cities).sort().filter(name=>`${name} ${aliases[name]||''}`.toLowerCase().includes(q));}
module.exports={pad,daysInMonth,dateValue,timeValue,dateLabel,timeLabel,matchCities};
