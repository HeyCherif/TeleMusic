export const APP_VERSION='1.10.0';
export const RELEASES_API='https://api.github.com/repos/HeyCherif/TeleMusic/releases?per_page=30';
export type UpdateInfo={version:string;name:string;sha256:string;size:number;url:string};
function version(s:unknown):number[]|null{if(typeof s!=='string'||!/^v?\d{1,5}\.\d{1,5}\.\d{1,5}$/.test(s))return null;return s.replace(/^v/,'').split('.').map(Number);}
export function compareVersions(a:string,b:string){const x=version(a),y=version(b);if(!x||!y)return null;for(let i=0;i<3;i++)if(x[i]!==y[i])return Math.sign(x[i]-y[i]);return 0;}
export function selectUpdate(rows:unknown,current=APP_VERSION,preview=true):UpdateInfo|null{
 if(!Array.isArray(rows))return null;
 const found:UpdateInfo[]=[];
 for(const r of rows){
  if(!r||r.draft||(!preview&&r.prerelease)||typeof r.tag_name!=='string'||!/^v\d{1,5}\.\d{1,5}\.\d{1,5}$/.test(r.tag_name)||compareVersions(r.tag_name,current)!==1)continue;
  const v=r.tag_name.slice(1),name='TeleMusic-'+v+'-Portable.zip',url='https://github.com/HeyCherif/TeleMusic/releases/download/'+r.tag_name+'/'+name;
  const a=Array.isArray(r.assets)&&r.assets.find((a:any)=>a.name===name&&a.state==='uploaded'&&a.browser_download_url===url&&Number.isSafeInteger(a.size)&&a.size>0&&a.size<=1024*1024*1024&&/^sha256:[a-f0-9]{64}$/i.test(a.digest||''));
  const signed=a&&r.assets.some((item:any)=>item.name===name+'.sig'&&item.state==='uploaded'&&item.size===384&&item.browser_download_url===url+'.sig');
  if(signed)found.push({version:v,name,url,sha256:a.digest.slice(7).toLowerCase(),size:a.size});
 }
 return found.sort((a,b)=>compareVersions(b.version,a.version)??0)[0]??null;
}
