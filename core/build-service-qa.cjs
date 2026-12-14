const fs=require('fs'),path=require('path');
const d=path.resolve(__dirname,'../desktop');
let s=fs.readFileSync(path.join(d,'TeleMusic-CoreServices.cs'),'utf8').replaceAll('core-prototype-profile','core-services-qa-profile').replaceAll('launch-core-services.log','launch-core-services-qa.log');
s=s.replace('        SetupTray();','        ShowInTaskbar=false;Opacity=0;SetupTray();');
s=s.replace('PublishState();Mark("revealed");','PublishState();Mark("revealed");web.CoreWebView2.IsMuted=true;web.CoreWebView2.ExecuteScriptAsync(File.ReadAllText(Path.Combine(root,@"core\\qa-services.js")));');
s=s.replace('                switch(cmd){','                if(cmd.StartsWith("qa:")){File.WriteAllText(Path.Combine(cache,"core-services-qa-result.json"),cmd.Substring(3));Close();return;}\n                switch(cmd){');
fs.writeFileSync(path.join(d,'TeleMusic-CoreServicesQA.cs'),s);
