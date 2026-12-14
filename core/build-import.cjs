const fs=require('fs'),path=require('path'),d=path.resolve(__dirname,'../desktop');
function r(s,a,b){if(!s.includes(a))throw Error('Missing '+a.slice(0,90));return s.replace(a,()=>b);}
let js=fs.readFileSync(path.join(__dirname,'native-fetch.js'),'utf8');
js=r(js,"'profile','romaji'","'profile','romaji','playlist','download'");
js=r(js,'if(job)job.finish(msg);','if(job)job.finish(msg);else if(msg.data?.token)host.postMessage("core:release:"+msg.data.token);');
js=r(js,"pending.set(id,{finish:msg=>{cleanup();resolve(new Response",`pending.set(id,{finish:async msg=>{cleanup();
    if(kind==='download'&&msg.status===200){
     const data=msg.data,token=data?.token;
     try{
      if(!/^[a-f0-9]{32}$/.test(token)||!new RegExp('^/__audio/[a-f0-9]{32}/'+token+'/audio\\\\.(mp3|wav)$').test(data.url))throw Error('Invalid audio address');
      const response=await original(new URL(data.url,location.href),{cache:'no-store',signal});
      if(!response.ok)throw Error('Audio unavailable');
      const blob=await response.blob();
      if(blob.size!==data.size)throw Error('Incomplete audio');
      resolve(new Response(blob,{status:200,headers:{'Content-Type':data.url.endsWith('.wav')?'audio/wav':'audio/mpeg'}}));
     }catch(e){reject(e);}finally{if(token)host.postMessage('core:release:'+token);}
     return;
    }
    resolve(new Response`);
js=r(js,'timer=setTimeout(abort,70000);','timer=setTimeout(abort,kind==="download"?190000:kind==="playlist"?100000:70000);');
js=r(js,"host.postMessage('core:request:'+JSON.stringify", "host.postMessage((kind==='playlist'||kind==='download'?'core:import:':'core:request:')+JSON.stringify");
fs.writeFileSync(path.join(__dirname,'native-fetch-import.js'),js);
let s=fs.readFileSync(path.join(d,'TeleMusic-CoreMigrated.cs'),'utf8').replaceAll('core\\dist-services','core\\dist-import').replaceAll('launch-core-migrated.log','launch-core-import.log').replaceAll('core\\native-fetch.js','core\\native-fetch-import.js');
s=r(s,'                switch(cmd){','                if(cmd.StartsWith("core:import:")){HandleImport(cmd.Substring(12));return;}\n                if(cmd.StartsWith("core:release:")){ReleaseImport(cmd.Substring(13));return;}\n                switch(cmd){');
s=r(s,'closing=true;StopServices();','closing=true;StopImports();StopServices();');
fs.writeFileSync(path.join(d,'TeleMusic-CoreImport.cs'),s);
const config=fs.readFileSync(path.join(__dirname,'vite.services.config.mjs'),'utf8').replace("outDir:'dist-services'","outDir:'dist-import'");
fs.writeFileSync(path.join(__dirname,'vite.import.config.mjs'),config);
let qa=s.replaceAll('core-migrated-profile','core-import-qa-profile').replaceAll('launch-core-import.log','launch-core-import-qa.log').replace('        SetupTray();','        ShowInTaskbar=false;Opacity=0;SetupTray();');
qa=r(qa,'PublishState();Mark("revealed");','PublishState();Mark("revealed");web.CoreWebView2.IsMuted=true;web.CoreWebView2.ExecuteScriptAsync(File.ReadAllText(Path.Combine(root,@"core\\qa-import.js")));');
qa=r(qa,'                switch(cmd){','                if(cmd.StartsWith("qa:")){File.WriteAllText(Path.Combine(cache,"core-import-qa-result.json"),cmd.Substring(3));Close();return;}\n                switch(cmd){');
fs.writeFileSync(path.join(d,'TeleMusic-CoreImportQA.cs'),qa);
const qaImport=fs.readFileSync(path.join(__dirname,'CoreImport.cs'),'utf8').replace('core\\import-worker.cjs','core\\qa-import-worker.cjs');
fs.writeFileSync(path.join(__dirname,'CoreImportQA.cs'),qaImport);
