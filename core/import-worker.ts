import {previewPlaylist} from '../lib/services/local-download';
import {rankAnimeVideos,videoSearchText,type AnimeVideoQuery,type AnimeVideoCandidate} from '../lib/services/anime-video-search';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {stat,unlink} from 'node:fs/promises';
import path from 'node:path';
const exec=promisify(execFile);
const tool=process.env.TELEMUSIC_YTDLP||'E:\\TeleMusic-cache\\tools\\yt-dlp.exe';
const ffmpeg=process.env.TELEMUSIC_FFMPEG||'D:\\manhwa studio\\Kaydop Recap Studio\\bin';
const fail=(status:number,error:string)=>({status,data:{error}});
async function main(){
 try{
 let raw='';for await(const c of process.stdin){raw+=c;if(raw.length>16000)throw Error('Request too large');}
 const {kind,method,body}=JSON.parse(raw);
 let result;
 if(method!=='POST')result=fail(400,'Méthode invalide.');
 else if(kind==='playlist'){
 if(typeof body?.url!=='string'||body.url.length>2048)result=fail(400,'Lien invalide.');
 else result={status:200,data:await previewPlaylist(body.url)};
 }else if(kind==='animevideo'){
 const q=body as AnimeVideoQuery;
 if(!q||typeof q.anime!=='string'||typeof q.theme!=='string'||typeof q.title!=='string'||typeof q.artist!=='string'||[q.anime,q.theme,q.title,q.artist].some(x=>x.length>250)||!Number.isFinite(q.duration)||q.duration<35||q.duration>900)result=fail(400,'Identite du generique invalide.');
 else{
 const query=videoSearchText(q);
 const {stdout}=await exec(tool,['--ignore-config','--no-warnings','--no-progress','--socket-timeout','12','--retries','1','--no-cache-dir','--js-runtimes','node','--flat-playlist','--dump-single-json','--skip-download','--','ytsearch12:'+query],{windowsHide:true,timeout:65000,maxBuffer:4*1024*1024,encoding:'utf8'});
 const data=JSON.parse(stdout);
 const rows:AnimeVideoCandidate[]=(Array.isArray(data.entries)?data.entries:[]).map((x:any)=>({id:String(x.id||''),title:String(x.title||'').slice(0,250),channel:String(x.channel||x.uploader||'').slice(0,120),duration:Number.isFinite(x.duration)?x.duration:null}));
 result={status:200,data:{items:rankAnimeVideos(q,rows),query}};
 }
 }else if(kind==='download'){
 if(body?.authorized!==true||typeof body.id!=='string'||! /^[\w-]{11}$/.test(body.id)||!['mp3','wav','mp4'].includes(body.format))result=fail(400,'Autorisation, titre ou format invalide.');
 else{
 const folder=process.argv[2];if(!folder||!path.isAbsolute(folder))throw Error('Missing staging folder');
 const file=path.join(folder,'audio.'+body.format);
 await exec(tool,['--ignore-config','--no-warnings','--no-progress','--socket-timeout','20','--retries','2','--no-cache-dir','--js-runtimes','node','--no-playlist','--max-filesize','60M','--match-filters','duration <= 900',...(body.format==='mp4'?['-f','bestvideo[height<=480][ext=mp4][vcodec^=avc1]/best[height<=480][ext=mp4][vcodec^=avc1]/bestvideo[height<=480][ext=mp4]/best[height<=480][ext=mp4]','--remux-video','mp4']:['-f','bestaudio','-x','--audio-format',body.format,'--audio-quality','0','--embed-metadata']),'--ffmpeg-location',ffmpeg,'-o',path.join(folder,body.format==='mp4'?'video-input.%(ext)s':'audio.%(ext)s'),'--','https://www.youtube.com/watch?v='+body.id],{windowsHide:true,timeout:180000,maxBuffer:8*1024*1024,encoding:'utf8'});
 if(body.format==="mp4"){
  const input=path.join(folder,"video-input.mp4");
  await exec(path.join(ffmpeg,"ffmpeg.exe"),["-hide_banner","-loglevel","error","-y","-i",input,"-map","0:v:0","-c:v","copy","-an","-sn","-dn","-movflags","+faststart",file],{windowsHide:true,timeout:20000,maxBuffer:1024*1024});
  await unlink(input).catch(()=>undefined);
 }
 const info=await stat(file);if(!info.isFile()||info.size<1||info.size>180*1024*1024)throw Error('Audio invalide');
 result={status:200,data:{size:info.size,format:body.format}};
 }
 }else result=fail(404,'Service indisponible.');
 process.stdout.write(JSON.stringify(result));
 }catch{process.stdout.write(JSON.stringify(fail(503,'Import indisponible. Vérifiez le lien, la connexion et les outils locaux.')));}
}
void main();
