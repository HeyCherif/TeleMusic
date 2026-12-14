const fs=require('fs'),path=require('path'),{execFileSync}=require('child_process');
const root=path.resolve(__dirname,'..'),git=(...args)=>execFileSync('git',args,{cwd:root,encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim();
const read=f=>fs.readFileSync(path.join(root,f),'utf8');
const write=(f,s)=>{const p=path.join(root,f);fs.mkdirSync(path.dirname(p),{recursive:true});fs.writeFileSync(p,s);};
if(fs.existsSync(path.join(root,'.git')))throw Error('Existing git repository: refusing to reinitialize');
const old=read('.gitignore');
write('.gitignore',old+'\n# TeleMusic local-only artifacts\n.next*/\nnode_modules/\nrelease/\ndata/\n*.tmbackup\n*.partial-*\n*.lnk\n*.exe\n*.dll\n*.woff\n*.woff2\n*.ttf\n*.otf\n*.mp3\n*.wav\n*.flac\n*.m4a\n*.ogg\n*.webm\n*.mp4\n*.v*-backup\n*.pre-desktop\n*.backup\nCAHIER-TELEMUSIC.md\npublic/covers/*.jpg\npublic/fonts/\nsrc/assets/\ncore/dist*/\ncore/portability/qa-synthetic.tmbackup\ncore/service-worker.cjs\ncore/import-worker.cjs\ncore/CoreServicesPortable.cs\ncore/CoreImportPortable.cs\ndesktop/TeleMusic-Portable.cs\n');
git('init','-b','main');git('config','user.name','TeleMusic Development');git('config','user.email','telemusic-dev@localhost');git('config','core.autocrlf','false');
const secret=/(?:gh[pousr]_[A-Za-z0-9]{25,}|github_pat_[A-Za-z0-9_]{30,}|AIza[0-9A-Za-z_-]{35}|sk-[A-Za-z0-9_-]{25,}|-----BEGIN [A-Z ]*PRIVATE KEY-----)/;
const redact=s=>s.replace(/D:(?:\\\\|\\)manhwa studio(?:\\\\|\\)Kaydop Recap Studio(?:\\\\|\\)bin/gi,'<FFMPEG_DIRECTORY>').replace(/E:(?:\\\\|\\)TeleMusic-v2 \(1\)(?:\\\\|\\)TeleMusic/gi,'<PROJECT_ROOT>').replace(/E:(?:\\\\|\\)TeleMusic-cache/gi,'<LOCAL_CACHE>').replace(/TeleMusic-20261211-\d{6}-[a-f0-9]{8}\.tmbackup/gi,'<LOCAL_BACKUP_FILE>');
const groups=new Map();
const add=(version,relative,src)=>{const s=redact(read(src));if(secret.test(s)){console.log('Skipped possible secret in '+src);return;}const a=groups.get(version)||[];a.push({relative,s});groups.set(version,a);};
function walk(dir){for(const e of fs.readdirSync(path.join(root,dir),{withFileTypes:true})){const f=dir+'/'+e.name;if(e.isDirectory())walk(f);else{const m=e.name.match(/\.(v\d+[a-z]?)-backup$/);if(m)add(m[1],f.replace(/\.v\d+[a-z]?-backup$/,''),f);else if(e.name.endsWith('.pre-desktop'))add('pre-desktop',f.replace(/\.pre-desktop$/,''),f);}}}
for(const dir of ['app','components','hooks','lib'])walk(dir);
for(const f of fs.readdirSync(root)){const m=f.match(/\.(v\d+[a-z]?)-backup$/);if(m)add(m[1],f.replace(/\.v\d+[a-z]?-backup$/,''),f);}
for(const f of fs.readdirSync(path.join(root,'desktop'))){const m=f.match(/^TeleMusic-(v\d+[a-z]?)\.cs$/);if(m)add(m[1],'desktop/'+f,'desktop/'+f);}
function stage(files){git('add','--',...files);}
function commit(message){git('commit','-m',message);console.log(message);}
stage(['.gitignore','GIT-HISTORY.md']);commit('chore: initialize repository and document recovery limits');
const key=v=>{if(v==='pre-desktop')return [0,0,0,''];const m=v.match(/^v(\d)(\d?)(\d*)([a-z]?)$/);return m?[+m[1],+(m[2]||0),+(m[3]||0),m[4]]:[99,0,0,v];};
const ordered=[...groups.keys()].sort((a,b)=>{const x=key(a),y=key(b);return x[0]-y[0]||x[1]-y[1]||x[2]-y[2]||x[3].localeCompare(y[3]);});
let count=0;
for(const version of ordered){
 const dir='history/recovered/'+version;
 for(const f of groups.get(version)){write(dir+'/'+f.relative,f.s);count++;}
 write(dir+'/README.md','Recovered source fragments named '+version+'. These are surviving backups and/or host source files, not a complete historical checkout. Machine paths redacted. Archived during initial Git setup.\n');
 stage([dir]);commit('archive: recover '+version+' source fragments');
}
const files=['app','components','hooks','lib','package.json','package-lock.json','tsconfig.json','next-env.d.ts','next.config.ts','postcss.config.mjs','eslint.config.mjs','.eslintrc.json','.env.example','metadata.json','public/covers/unknown.svg'];
for(const f of files)if(!fs.existsSync(path.join(root,f)))throw Error('Missing '+f);
stage(files);commit('feat: snapshot current music player and stable application source');
const coreFiles=['core/package.json','core/package-lock.json','core/index.html','core/main.jsx','core/image.jsx','core/dynamic.jsx','core/compiled-glass.css','core/vite.config.mjs','core/vite.services.config.mjs','core/vite.import.config.mjs','core/service-worker.ts','core/import-worker.ts','core/CoreServices.cs','core/CoreImport.cs','core/native-fetch.js','core/native-fetch-import.js','core/portability/format.mjs','core/portability/storage.mjs','core/portability/ui.mjs','core/portability/index.html','core/portability/local-server.cjs','core/portability/Portability.cs','core/portability/PortabilityMigrated.cs','desktop/TeleMusic-CoreImport.cs','desktop/TeleMusic-v70.cs','desktop/TeleMusic.manifest','desktop/TeleMusic.ico'];
stage(coreFiles);commit('feat: snapshot Core native services, import and data portability');
stage(['core/portable-build.cjs','core/PortablePaths.cs','core/PORTABLE-README.md','core/build-portable.ps1','core/prepare-demo-assets.ps1','README.md']);commit('feat: prepare portable Windows x64 candidate');
git('tag','-a','v0.9.0-local','-m','Local portable candidate, not public distribution');
const tracked=git('ls-files').split('\n');const excluded=tracked.filter(f=>/\.(exe|dll|lnk|tmbackup|woff2?|mp3|wav|flac|m4a)$/i.test(f)||f==='CAHIER-TELEMUSIC.md'||f.includes('node_modules/'));
if(excluded.length)throw Error('Unexpected tracked local artifact');
const flagged=[];for(const f of tracked){if(/\.(ico|png|jpg)$/i.test(f))continue;try{if(secret.test(read(f)))flagged.push(f);}catch{}}
console.log(JSON.stringify({commits:Number(git('rev-list','--count','HEAD')),recoveredVersions:ordered.length,recoveredFiles:count,trackedFiles:tracked.length,secretCandidates:flagged,head:git('rev-parse','--short','HEAD'),status:git('status','--porcelain','--untracked-files=no')}));
if(flagged.length)process.exitCode=2;
