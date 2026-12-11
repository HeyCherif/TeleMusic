const fs=require('fs'),path=require('path');
const project=path.resolve(__dirname,'..'),desktop=path.join(project,'desktop');
const out=path.resolve(process.argv[2]||path.join(project,'release','TeleMusic-0.9.2-win-x64'));
if(fs.existsSync(out))throw Error('Destination already exists; choose a new folder.');
const copy=(a,b)=>{fs.mkdirSync(path.dirname(b),{recursive:true});fs.cpSync(a,b,{recursive:true});};
const write=(f,s)=>{fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,s);};
const replace=(s,a,b)=>{if(!s.includes(a))throw Error('Missing '+a.slice(0,80));return s.replace(a,()=>b);};
const read=f=>fs.readFileSync(f,'utf8');
let host=read(path.join(desktop,'TeleMusic-CoreImport.cs'));
host=replace(host,'Application.Run(new MusicWindow());',`try {
            string data=PortablePaths.SelectData(Environment.GetCommandLineArgs());
            if(data==null)return;
            string key=PortablePaths.MutexKey(data);
            using(var mutex=new System.Threading.Mutex(false,key)){
                bool owned=false;try{try{owned=mutex.WaitOne(0);}catch(System.Threading.AbandonedMutexException){owned=true;}
                if(!owned){MessageBox.Show("TeleMusic utilise deja ce dossier.");return;}
                PortablePaths.Data=data;Application.Run(new MusicWindow());
                }finally{if(owned)mutex.ReleaseMutex();}
            }
        }catch(Exception ex){MessageBox.Show(ex.Message,"TeleMusic");}`);
host=replace(host,'readonly string cache=@"E:\\TeleMusic-cache";','readonly string cache=PortablePaths.Data;');
host=host.replaceAll('core-migrated-profile','profile').replaceAll('launch-core-import.log','launch.log').replace('TeleMusic Core | Bibliothèque migrée','TeleMusic | Sound in Glass').replace('TeleMusic Core (migration)','TeleMusic');
host=replace(host,'            var env=await CoreWebView2Environment.CreateAsync','            var runtime=CoreWebView2Environment.GetAvailableBrowserVersionString();if(String.IsNullOrWhiteSpace(runtime))throw new Exception("WebView2 Runtime requis : https://developer.microsoft.com/microsoft-edge/webview2/");\n            var env=await CoreWebView2Environment.CreateAsync');
host=replace(host,'splash.SetError(ex.Message);Mark("startup_error");','splash.SetError("Demarrage impossible. Voir diagnostic.log.");try{File.AppendAllText(Path.Combine(cache,"diagnostic.log"),DateTime.Now.ToString("s")+" "+ex.ToString()+Environment.NewLine);}catch{}Mark("startup_error");');
const nodeLine='var node=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles),"nodejs","node.exe");';
function patchNative(name){
 let s=read(path.join(__dirname,name));
 s=replace(s,nodeLine,'var node=Path.Combine(root,@"runtime\\node.exe");');
 s=replace(s,'using(var proc=new Process{StartInfo=psi})','PortablePaths.Configure(psi,root,cache);\n   using(var proc=new Process{StartInfo=psi})');
 return s;
}
write(path.join(desktop,'TeleMusic-Portable.cs'),host);
write(path.join(__dirname,'CoreServicesPortable.cs'),patchNative('CoreServices.cs'));
write(path.join(__dirname,'CoreImportPortable.cs'),patchNative('CoreImport.cs'));
for(const name of ['native-fetch-import.js','service-worker.cjs','import-worker.cjs'])copy(path.join(__dirname,name),path.join(out,'core',name));
const dist=path.join(__dirname,'dist-import');
for(const name of ['assets','index.html'])copy(path.join(dist,name),path.join(out,'core','dist-import',name));
const neutral=process.argv[3];if(!neutral)throw Error('Neutral covers directory required');
copy(neutral,path.join(out,'core','dist-import','covers'));
copy(path.join(dist,'covers','unknown.svg'),path.join(out,'core','dist-import','covers','unknown.svg'));
// System fonts instead of packaging unidentified font assets.
for(const f of fs.readdirSync(path.join(out,'core','dist-import','assets')).filter(n=>n.endsWith('.css'))){
 const full=path.join(out,'core','dist-import','assets',f);
 write(full,read(full).replace(/@font-face\s*\{[^{}]*\}/g,'').replace(/font-family:var\(--font-[\w-]+\)/g,'font-family:"Segoe UI",sans-serif'));
}
for(const f of ['Microsoft.Web.WebView2.Core.dll','Microsoft.Web.WebView2.WinForms.dll','WebView2Loader.dll','TeleMusic.ico'])copy(path.join(desktop,f),path.join(out,'desktop',f));
const node=process.execPath;copy(node,path.join(out,'runtime','node.exe'));
const sdkNotices=path.join(desktop,'sdk-notices');if(fs.existsSync(sdkNotices))copy(sdkNotices,path.join(out,'licenses','WebView2'));
const nodeLicense=path.join(project,'release','NODE-LICENSE.txt');if(fs.existsSync(nodeLicense))copy(nodeLicense,path.join(out,'licenses','NODE-LICENSE.txt'));
const lock=JSON.parse(read(path.join(project,'package-lock.json')));
const inventory=[];
for(const [loc,meta] of Object.entries(lock.packages||{})){
 if(!loc||meta.dev===true)continue;
 const pkgPath=path.join(project,loc,'package.json');if(!fs.existsSync(pkgPath))continue;
 const pkg=JSON.parse(read(pkgPath)),dir=path.dirname(pkgPath);
 inventory.push({name:pkg.name,version:pkg.version,license:pkg.license??'UNSPECIFIED'});
 for(const f of fs.readdirSync(dir,{withFileTypes:true}).filter(x=>x.isFile()&&/^(license|licence|copying|notice|third.party)/i.test(x.name))){
  copy(path.join(dir,f.name),path.join(out,'licenses','npm',loc.replaceAll('/','_'),f.name));
 }
}
write(path.join(out,'licenses','npm-inventory.json'),JSON.stringify({scope:'Production dependency inventory; not an exact bundle SBOM or legal approval',packages:inventory},null,2));
// Only the dependency closure needed by the local romanization worker.
const visited=new Set();
function install(name,from){
 const found=require.resolve(name+'/package.json',{paths:[from]});
 const dir=path.dirname(found);if(visited.has(name))return;visited.add(name);
 const pkg=JSON.parse(read(found));copy(dir,path.join(out,'node_modules',name));
 for(const dep of Object.keys(pkg.dependencies||{}))install(dep,dir);
}
for(const name of ['kuroshiro','kuroshiro-analyzer-kuromoji'])install(name,project);
const amll=path.join(project,'node_modules','@applemusic-like-lyrics','react','LICENSE');if(fs.existsSync(amll))copy(amll,path.join(out,'licenses','AMLL-LICENSE.txt'));
write(path.join(out,'Lancer-TeleMusic.cmd'),'@echo off\r\nstart "" "%~dp0desktop\\TeleMusic.exe"\r\n');
write(path.join(out,'Choisir-le-stockage.cmd'),'@echo off\r\nstart "" "%~dp0desktop\\TeleMusic.exe" --choose-data\r\n');
write(path.join(out,'README.txt'),read(path.join(__dirname,'PORTABLE-README.md')));
fs.mkdirSync(path.join(out,'tools'),{recursive:true});
write(path.join(out,'tools','README.txt'),'Optional authorized import: install yt-dlp.exe, ffmpeg.exe and ffprobe.exe here from their official releases. See README.txt.\n');
console.log(JSON.stringify({out,romanizationPackages:[...visited]}));
