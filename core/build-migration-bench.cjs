const fs=require('fs'),path=require('path'),d=path.resolve(__dirname,'../desktop');
for(const [base,name,log] of [['TeleMusic-v70','TeleMusic-StableBench','launch-v70.log'],['TeleMusic-CoreMigrated','TeleMusic-CoreBench','launch-core-migrated.log']]){
 let s=fs.readFileSync(path.join(d,base+'.cs'),'utf8').replaceAll(log,'launch-'+name+'.log');
 const anchor='window.__TELEMUSIC_DESKTOP__=true;';
 if(!s.includes(anchor))throw Error('Missing injection');
 s=s.replace(anchor,anchor+"Object.defineProperty(navigator,'onLine',{get:()=>false});");
 fs.writeFileSync(path.join(d,name+'.cs'),s);
}
