const states=require("./india-states.json");
const manifest=require("./assets/india-places/manifest.json");
const loaders={
  "01":()=>require("./assets/india-places/01.txt"),
  "02":()=>require("./assets/india-places/02.txt"),
  "30":()=>require("./assets/india-places/30.txt"),
  "03":()=>require("./assets/india-places/03.txt"),
  "34":()=>require("./assets/india-places/34.txt"),
  "37":()=>require("./assets/india-places/37.txt"),
  "05":()=>require("./assets/india-places/05.txt"),
  "52":()=>require("./assets/india-places/52.txt"),
  "07":()=>require("./assets/india-places/07.txt"),
  "33":()=>require("./assets/india-places/33.txt"),
  "09":()=>require("./assets/india-places/09.txt"),
  "11":()=>require("./assets/india-places/11.txt"),
  "10":()=>require("./assets/india-places/10.txt"),
  "38":()=>require("./assets/india-places/38.txt"),
  "12":()=>require("./assets/india-places/12.txt"),
  "19":()=>require("./assets/india-places/19.txt"),
  "13":()=>require("./assets/india-places/13.txt"),
  "41":()=>require("./assets/india-places/41.txt"),
  "14":()=>require("./assets/india-places/14.txt"),
  "16":()=>require("./assets/india-places/16.txt"),
  "18":()=>require("./assets/india-places/18.txt"),
  "17":()=>require("./assets/india-places/17.txt"),
  "35":()=>require("./assets/india-places/35.txt"),
  "31":()=>require("./assets/india-places/31.txt"),
  "20":()=>require("./assets/india-places/20.txt"),
  "21":()=>require("./assets/india-places/21.txt"),
  "23":()=>require("./assets/india-places/23.txt"),
  "22":()=>require("./assets/india-places/22.txt"),
  "24":()=>require("./assets/india-places/24.txt"),
  "29":()=>require("./assets/india-places/29.txt"),
  "25":()=>require("./assets/india-places/25.txt"),
  "26":()=>require("./assets/india-places/26.txt"),
  "40":()=>require("./assets/india-places/40.txt"),
  "39":()=>require("./assets/india-places/39.txt"),
  "36":()=>require("./assets/india-places/36.txt"),
  "28":()=>require("./assets/india-places/28.txt"),
};
// Keep full location data out of Hermes bytecode. Only the selected state's
// local text asset is opened and decoded, after the picker is displayed.
async function loadPlaces(code){
  if(!loaders[code])return [];
  const {Asset}=require("expo-asset");
  const {readAsStringAsync}=require("expo-file-system/legacy");
  const asset=Asset.fromModule(loaders[code]());
  await asset.downloadAsync();
  if(!asset.localUri)throw new Error("Location asset is unavailable");
  const rows=JSON.parse(await readAsStringAsync(asset.localUri));
  if(!Array.isArray(rows)||rows.length!==manifest.counts[code])throw new Error("Location data is incomplete");
  return rows;
}
module.exports={states,manifest,loadPlaces};
