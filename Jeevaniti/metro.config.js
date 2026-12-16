const {getDefaultConfig}=require("expo/metro-config");
const config=getDefaultConfig(__dirname);
if(!config.resolver.assetExts.includes("txt"))config.resolver.assetExts.push("txt");
config.resolver.sourceExts=config.resolver.sourceExts.filter(x=>x!=="txt");
module.exports=config;
