import {previewPlaylist} from '../lib/services/local-download';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {stat} from 'node:fs/promises';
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
 }else if(kind==='download'){
 if(body?.authorized!==true||typeof body.id!=='string'||! /^[\w-]{11}$/.test(body.id)||!['mp3','wav'].includes(body.format))result=fail(400,'Autorisation, titre ou format invalide.');
 else{
 const folder=process.argv[2];if(!folder||!path.isAbsolute(folder))throw Error('Missing staging folder');
 const file=path.join(folder,'audio.'+body.format);
 await exec(tool,['--ignore-config','--no-warnings','--no-progress','--socket-timeout','20','--retries','2','--no-cache-dir','--js-runtimes','node','--no-playlist','--max-filesize','60M','--match-filters','duration <= 900','-f','bestaudio','-x','--audio-format',body.format,'--audio-quality','0','--embed-metadata','--ffmpeg-location',ffmpeg,'-o',path.join(folder,'audio.%(ext)s'),'--','https://www.youtube.com/watch?v='+body.id],{windowsHide:true,timeout:180000,maxBuffer:8*1024*1024,encoding:'utf8'});
 const info=await stat(file);if(!info.isFile()||info.size<1||info.size>180*1024*1024)throw Error('Audio invalide');
 result={status:200,data:{size:info.size,format:body.format}};
 }
 }else result=fail(404,'Service indisponible.');
 process.stdout.write(JSON.stringify(result));
 }catch{process.stdout.write(JSON.stringify(fail(503,'Import indisponible. Vérifiez le lien, la connexion et les outils locaux.')));}
}
void main();
