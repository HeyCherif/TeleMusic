const fs=require('fs'),path=require('path'),d=path.resolve(__dirname,'../desktop');
let s=fs.readFileSync(path.join(d,'TeleMusic-CoreImport.cs'),'utf8').replaceAll('core-migrated-profile','core-anime-v092-qa-profile').replaceAll('launch-core-import.log','launch-core-anime-v092-qa.log');
s=s.replace('        SetupTray();','        ShowInTaskbar=false;Opacity=0;SetupTray();');
s=s.replace('window.__TELEMUSIC_DESKTOP__=true;', "window.__TELEMUSIC_DESKTOP__=true;Object.defineProperty(navigator,'onLine',{get:()=>false});");
s=s.replace('PublishState();Mark("revealed");','PublishState();Mark("revealed");web.CoreWebView2.IsMuted=true;web.CoreWebView2.ExecuteScriptAsync(File.ReadAllText(Path.Combine(root,@"core\\qa-anime-v092.js")));');
s=s.replace('                switch(cmd){','                if(cmd.StartsWith("qa:")){File.WriteAllText(Path.Combine(cache,"core-anime-v092-qa-result.json"),cmd.Substring(3));Close();return;}\n                switch(cmd){');
fs.writeFileSync(path.join(d,'TeleMusic-AnimeQA-v092.cs'),s);