import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {mkdtemp,readFile,rm,stat,mkdir} from 'node:fs/promises';
import path from 'node:path';
import {parseYouTubePlaylistUrl} from '../library-utils';
const exec=promisify(execFile);
const tool=process.env.TELEMUSIC_YTDLP||'E:\\TeleMusic-cache\\tools\\yt-dlp.exe';
const ffmpeg=process.env.TELEMUSIC_FFMPEG||'D:\\manhwa studio\\Kaydop Recap Studio\\bin';
const temp=process.env.TELEMUSIC_DOWNLOAD_TEMP||'E:\\TeleMusic-cache\\temp';
const common=['--ignore-config','--no-warnings','--no-progress','--socket-timeout','20','--retries','2','--no-cache-dir','--js-runtimes','node'];
let busy=false;
export type AudioFormat='mp3'|'wav';
export class PlaylistInputError extends Error{}
export function canonicalYouTube(input:string){
 const parsed=parseYouTubePlaylistUrl(input);
 if(parsed.playlistId&&parsed.playlistId.length<=128){
  const list=parsed.playlistId;
  if(list.startsWith('RD')){
   const seed=parsed.videoId&&/^[\w-]{11}$/.test(parsed.videoId)?parsed.videoId:/^RD[\w-]{11}$/.test(list)?list.slice(2):null;
   if(!seed)throw new PlaylistInputError("Ouvrez un titre du Mix dans YouTube, puis copiez son lien de lecture.");
   return 'https://www.youtube.com/watch?v='+seed+'&list='+list;
  }
  return 'https://www.youtube.com/playlist?list='+list;
 }
 if(parsed.videoId&&/^[\w-]{11}$/.test(parsed.videoId))return 'https://www.youtube.com/watch?v='+parsed.videoId;
 throw new PlaylistInputError('Lien YouTube non valide.');
}
export function localRequest(req:Request){
 const origin=req.headers.get('origin');
 const host=req.headers.get('host');
 return (host==='127.0.0.1:3000'||host==='localhost:3000')&&origin==='http://'+host;
}
async function run(args:string[],timeout:number){
 return exec(tool,[...common,...args],{windowsHide:true,timeout,maxBuffer:8*1024*1024,encoding:'utf8'});
}
export async function previewPlaylist(input:string){
 const url=canonicalYouTube(input);
 const isMix=parseYouTubePlaylistUrl(input).playlistId?.startsWith('RD')??false;
 const limit=isMix?50:200;
 const {stdout}=await run(['--flat-playlist','--playlist-end',String(limit),'--dump-single-json','--skip-download','--',url],90000);
 const data=JSON.parse(stdout);
 const entries=Array.isArray(data.entries)?data.entries:[data];
 const seen=new Set<string>();
 const items=entries.filter((e:any)=>e&&typeof e.id==='string'&&/^[\w-]{11}$/.test(e.id)&&!seen.has(e.id)&&seen.add(e.id)).map((e:any)=>({id:e.id,title:String(e.title||'Titre sans nom').slice(0,250),artist:String(e.artist||e.uploader||e.channel||'').slice(0,150)}));
 if(!items.length)throw Error('Aucun titre disponible.');
 return {title:String(data.title||'Playlist YouTube').slice(0,180),items,truncated:entries.length>=limit,limit,isMix};
}
export async function downloadTrack(id:string,format:AudioFormat){
 if(!/^[\w-]{11}$/.test(id)||!['mp3','wav'].includes(format))throw Error('Titre ou format invalide.');
 if(busy)throw Error('Un téléchargement est déjà en cours.');
 busy=true;let dir:string|undefined;
 try{
  await mkdir(temp,{recursive:true});dir=await mkdtemp(path.join(temp,'tm-audio-'));
  await run(['--no-playlist','--max-filesize','60M','--match-filters','duration <= 900','-f','bestaudio','-x','--audio-format',format,'--audio-quality','0','--embed-metadata','--ffmpeg-location',ffmpeg,'-o',path.join(dir,'audio.%(ext)s'),'--','https://www.youtube.com/watch?v='+id],180000);
  const file=path.join(dir,'audio.'+format);
  const info=await stat(file);
  if(info.size>180*1024*1024||info.size===0)throw Error('Fichier trop volumineux ou vide.');
  return await readFile(file);
 }finally{busy=false;if(dir)await rm(dir,{recursive:true,force:true}).catch(()=>undefined);}
}
