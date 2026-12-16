const fs=require('fs'),path=require('path'),crypto=require('crypto'),{spawnSync}=require('child_process');
const root=path.resolve(process.argv[2]||'');
if(!process.argv[2]||!fs.existsSync(root))throw Error('Pass a package directory');
const required=['desktop/TeleMusic.exe','desktop/WebView2Loader.dll','runtime/node.exe','core/dist-import/index.html','core/service-worker.cjs','core/import-worker.cjs','core/native-fetch-import.js','Lancer-TeleMusic.cmd','README.txt','licenses/AMLL-LICENSE.txt'];
for(const f of required)if(!fs.existsSync(path.join(root,f)))throw Error('Missing '+f);
const walk=(d)=>fs.readdirSync(d,{withFileTypes:true}).flatMap(x=>{const p=path.join(d,x.name);if(x.isSymbolicLink())throw Error('Symlink in package');return x.isDirectory()?walk(p):[p];});
const files=walk(root);for(const p of files){
 const rel=path.relative(root,p).replaceAll('\\','/');
 if(/\.woff2?$/i.test(rel)&&!/^core\/dist-import\/fonts\/[a-f0-9]+-s(?:\.p)?\.woff2$/.test(rel))throw Error('Unexpected font: '+rel);
 if(/(^|\/)(data|profile|__audio|\.git)(\/|$)|\.tmbackup$|\.lnk$|\.log$|(^|\/)storage-path\.txt$/i.test(rel))throw Error('Local data in package: '+rel);
}
const worker=spawnSync(path.join(root,'runtime','node.exe'),[path.join(root,'core','service-worker.cjs')],{cwd:root,input:JSON.stringify({kind:'romaji',method:'POST',body:{lines:['今日は晴れです']}}),encoding:'utf8',timeout:30000,windowsHide:true});
if(worker.status!==0||JSON.parse(worker.stdout).data?.lines?.[0]!=='kyō wa hare desu')throw Error('Bundled worker failed');
const manifest=files.filter(f=>path.basename(f)!=='SHA256SUMS.txt').sort().map(f=>crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex')+'  '+path.relative(root,f).replaceAll('\\','/')).join('\n')+'\n';
fs.writeFileSync(path.join(root,'SHA256SUMS.txt'),manifest);
console.log(JSON.stringify({ok:true,files:files.length,bytes:files.reduce((n,f)=>n+fs.statSync(f).size,0),romaji:true}));
