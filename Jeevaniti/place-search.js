function norm(value){return String(value||"").normalize("NFKD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[\x00-\x2f\x3a-\x40\x5b-\x60\x7b-\x7f\u2000-\u206f]+/g," ").trim();}
function searchPlaces(rows,query,limit=40){
 const q=norm(query); if(!q)return rows.slice(0,limit);
 const buckets=[[],[],[]];
 for(const row of rows){const name=row[6]||norm(row[0]);let rank=-1;
 if(name===q)rank=0;else if(name.startsWith(q))rank=1;else if(name.includes(q))rank=2;
 const alias=row[6]?row[4]:norm(row[4]);
 if(rank!==0&&row[4]&&alias.includes(q))for(const alt of row[4].split(",")){const a=row[6]?alt:norm(alt);const r=a===q?0:a.startsWith(q)?1:a.includes(q)?2:-1;if(r>=0&&(rank<0||r<rank))rank=r;if(rank===0)break;}
 if(rank<0&&(row[7]||norm(row[3])).includes(q))rank=2;
 if(rank>=0&&buckets[rank].length<limit)buckets[rank].push(row);
 if(buckets[0].length>=limit)break;
 }
 return buckets.flat().slice(0,limit);
}
function placeLabel(row,state){return [...new Set([row[0],row[3],state].filter(Boolean))].join(", ");}
module.exports={norm,searchPlaces,placeLabel};
