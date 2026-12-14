const fs=require('fs'),path=require('path');
const d=path.resolve(__dirname,'../desktop');
let s=fs.readFileSync(path.join(d,'TeleMusic-Core.cs'),'utf8');
function r(a,b){if(!s.includes(a))throw Error('Missing '+a.slice(0,80));s=s.replace(a,b);}
r('class MusicWindow : Form','partial class MusicWindow : Form');
s=s.replaceAll('core\\dist','core\\dist-services').replaceAll('launch-core.log','launch-core-services.log');
r('            web.CoreWebView2.WebMessageReceived+=','            await web.CoreWebView2.AddScriptToExecuteOnDocumentCreatedAsync(File.ReadAllText(Path.Combine(root,@"core\\native-fetch.js")));\n            web.CoreWebView2.WebMessageReceived+=');
r('                switch(cmd){','                if(cmd.StartsWith("core:request:")){HandleService(cmd.Substring(13));return;}\n                switch(cmd){');
r('closing=true;if(tray!=null)','closing=true;StopServices();if(tray!=null)');
fs.writeFileSync(path.join(d,'TeleMusic-CoreServices.cs'),s);
const config=fs.readFileSync(path.join(__dirname,'vite.config.mjs'),'utf8');
const a=config.indexOf(' plugins:'),b=config.indexOf(' build:',a);
if(a<0||b<0)throw Error('Plugin anchor');
fs.writeFileSync(path.join(__dirname,'vite.services.config.mjs'),(config.slice(0,a)+config.slice(b)).replace("outDir:'dist'","outDir:'dist-services'"));
