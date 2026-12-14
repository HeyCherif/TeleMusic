const fs=require('fs'),path=require('path');const root=path.resolve(__dirname,'..');
function edit(f,fn){const p=path.join(root,f),s=fs.readFileSync(p,'utf8').replace(/\r\n/g,'\n'),n=fn(s);if(n===s)throw Error('No changes '+f);if(!fs.existsSync(p+'.v513-backup'))fs.copyFileSync(p,p+'.v513-backup');fs.writeFileSync(p,n);console.log('Patched '+f);}
function r(s,a,b){if(!s.includes(a))throw Error('Missing '+a.slice(0,140));return s.replace(a,b);}
edit('components/CollectionViews.tsx',s=>{
const anchor='        {/* Liquid Glass & Playback Preferences */}';
if(!s.includes(anchor))throw Error('Settings anchor');
s=r(s,anchor,`          {/* Offline preferences */}
        <div className="glass-g1 rounded-2xl p-5 flex flex-col gap-4 lg:col-span-2">
          <div className="flex items-center justify-between gap-4">
            <div><h2 className="text-[15.5px] font-semibold text-white">Mode hors connexion</h2><p className="text-[12.5px] text-white/65 mt-1">Musiques, pochettes et paroles déjà enregistrées restent disponibles. Les recherches automatiques en ligne sont suspendues.</p></div>
            <input type="checkbox" aria-label="Mode hors connexion" checked={Boolean(settings.offlineMode)} onChange={e=>onUpdateSettings({offlineMode:e.target.checked})} className="w-5 h-5 shrink-0 accent-[rgb(var(--accent-r),var(--accent-g),var(--accent-b))]"/>
          </div>
          <p className="text-[12px] text-white/55">Les paroles et leurs timings sont conservés automatiquement, sans téléchargement supplémentaire à chaque écoute.</p>
        </div>
        `+anchor);
return s;});
const native=fs.readFileSync(path.join(__dirname,'TeleMusic-v513.cs'),'utf8').replaceAll('.next-v513','.next-v514').replaceAll('launch-v513.log','launch-v514.log');fs.writeFileSync(path.join(__dirname,'TeleMusic-v514.cs'),native);
